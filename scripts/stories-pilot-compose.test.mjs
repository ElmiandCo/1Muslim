import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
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
test('rejects a nominal 15-second export with only 15 decoded frames',async()=>{
 const first=shot('red',7),second=shot('blue',8);
 const dir=await mkdtemp(join(tmpdir(),'stories-short-export-'));
 try{
  const fake=join(dir,'encode.mjs');
  await writeFile(fake,`#!${process.execPath}\nimport {execFileSync} from 'node:child_process';\nexecFileSync(${JSON.stringify(config.ffmpeg)},['-nostdin','-v','error','-f','lavfi','-i','color=red:s=1280x720:r=1:d=15','-c:v','libx264','-threads','1','-pix_fmt','yuv420p',process.argv.at(-1)]);\n`,{mode:0o700});
  await assert.rejects(composeStoriesPilot([first,second],{...config,ffmpeg:fake}),/pilot-composition-failed/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('rejects sparse source footage rather than manufacturing frames during normalization',async()=>{
 const first=shot('red',7),second={seconds:8,bytes:execFileSync(config.ffmpeg,['-v','error','-f','lavfi','-i','color=blue:s=320x240:r=1:d=8','-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1'])};
 await assert.rejects(composeStoriesPilot([first,second],config),/pilot-composition-failed/);
});
test('rejects oversized source dimensions before requesting decoded frame counting',async()=>{
 const first={seconds:7,bytes:execFileSync(config.ffmpeg,['-v','error','-f','lavfi','-i','color=red:s=2048x240:r=24:d=7','-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1'])};
 const dir=await mkdtemp(join(tmpdir(),'stories-probe-limit-'));
 try{
  const fake=join(dir,'probe.mjs'),marker=join(dir,'count-called');
  await writeFile(fake,`#!${process.execPath}\nimport {execFileSync} from 'node:child_process';\nimport {writeFileSync} from 'node:fs';\nconst args=process.argv.slice(2);if(args.includes('-count_frames'))writeFileSync(${JSON.stringify(marker)},'called');\nprocess.stdout.write(execFileSync(${JSON.stringify(config.ffprobe)},args));\n`,{mode:0o700});
  await assert.rejects(composeStoriesPilot([first,shot('blue',8)],{...config,ffprobe:fake}),/pilot-composition-failed/);
  await assert.rejects(import('node:fs/promises').then(fs=>fs.stat(marker)),{code:'ENOENT'});
 }finally{await rm(dir,{recursive:true,force:true});}
});
