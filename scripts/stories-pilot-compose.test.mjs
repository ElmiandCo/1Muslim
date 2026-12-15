import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {composeStoriesPilot} from '../lib/server/stories-pilot-compose.mjs';
const config={ffmpeg:process.env.STORIES_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe:process.env.STORIES_TEST_FFPROBE||'/usr/bin/ffprobe'};
function shot(color,seconds){
 return {seconds,bytes:execFileSync(config.ffmpeg,['-v','error','-f','lavfi','-i',`color=${color}:s=320x240:r=24:d=${seconds}`,'-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1'])};
}
test('real two-shot MP4 export, including targeted replacement; no provider calls',async()=>{
 const first=shot('red',7),second=shot('blue',8),replacement=shot('green',8);
 for(const clip of [second,replacement]){
  const result=await composeStoriesPilot([first,clip],config);
  assert.equal(result.mediaType,'video/mp4');assert.equal(result.seconds,15);assert.equal(result.width,1280);assert.equal(result.height,720);assert.equal(result.audio,false);assert.equal(result.bytes.subarray(4,8).toString(),'ftyp');
  const sample=t=>execFileSync(config.ffmpeg,['-v','error','-i','pipe:0','-ss',String(t),'-frames:v','1','-vf','crop=2:2:640:360,scale=1:1','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{input:result.bytes});
  assert.ok(sample(2)[0]>200);const later=sample(10);assert.ok(clip===second?later[2]>200:later[1]>100);
 }
});
test('fails closed with missing worker, invalid durations or undecodable MP4',async()=>{
 await assert.rejects(composeStoriesPilot([],{}),/worker-unavailable/);
 await assert.rejects(composeStoriesPilot([{seconds:15,bytes:Buffer.alloc(32)}],config),/invalid-pilot-clips/);
 await assert.rejects(composeStoriesPilot([{seconds:7,bytes:Buffer.alloc(32)},{seconds:8,bytes:Buffer.alloc(32)}],config),/pilot-composition-failed/);
});
