import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {composeHudHudStillPresentation} from '../lib/server/hudhud-presentation-compose.mjs';
import {hudHudNarrationMatches} from '../lib/server/hudhud-narration-verification.mjs';
const ffmpeg=process.env.HUDHUD_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe=process.env.HUDHUD_TEST_FFPROBE||'/usr/bin/ffprobe',espeak=process.env.HUDHUD_TEST_ESPEAK||'/usr/bin/espeak';
const png=color=>execFileSync(ffmpeg,['-v','error','-f','lavfi','-i',`color=${color}:s=320x240`,'-frames:v','1','-threads','1','-c:v','png','-f','image2pipe','pipe:1']);
function speech(text){
 const wav=execFileSync(espeak,['--stdout','-s','155',text]);
 return execFileSync(ffmpeg,['-v','error','-f','wav','-i','pipe:0','-ac','1','-ar','24000','-f','s16le','pipe:1'],{input:wav});
}
test('offline export preserves distinct synthetic spoken sentences with non-frame-aligned durations',async()=>{
 const a=speech('The first scene has a red illustration.'),b=speech('The next scene is blue, with a different sentence.');
 const frames=[a,b].map(p=>Math.ceil(p.length/2000));assert(a.length%2000||b.length%2000);
 const dir=mkdtempSync(join(tmpdir(),'hudhud-speech-test-'));
 try{for(const format of ['landscape','story','square']){
  const result=await composeHudHudStillPresentation([{png:png('red'),pcm:a},{png:png('blue'),pcm:b}],{ffmpeg,ffprobe,format});
  assert.equal(result.frames,frames[0]+frames[1]);
  const path=join(dir,format+'.mp4');writeFileSync(path,result.bytes,{mode:0o600});
  const decoded=execFileSync(ffmpeg,['-v','error','-i',path,'-map','0:a:0','-ac','1','-ar','24000','-f','s16le','pipe:1']);
  assert(hudHudNarrationMatches(a,decoded,0));assert(hudHudNarrationMatches(b,decoded,frames[0]*1000));assert(!hudHudNarrationMatches(b,decoded,0));
  for(const [frame,channel] of [[Math.floor(frames[0]/2),0],[frames[0]+Math.floor(frames[1]/2),2]]){
   const rgb=execFileSync(ffmpeg,['-v','error','-ss',String(frame/24),'-i',path,'-frames:v','1','-vf','crop=2:2:iw/2:ih/2,scale=1:1','-pix_fmt','rgb24','-f','rawvideo','pipe:1']);assert(rgb[channel]>200&&rgb[(channel+1)%3]<50&&rgb[(channel+2)%3]<50);
  }
 }}finally{rmSync(dir,{recursive:true,force:true});}
});
test('composition snapshots approved bytes and frame schedule before yielding to asynchronous work',async()=>{
 const pcm=speech('This is the approved narration.'),image=png('red'),frames=Math.ceil(pcm.length/2000),slide={png:image,frames};
 const pending=composeHudHudStillPresentation([{slides:[slide],pcm}],{ffmpeg,ffprobe});
 image.fill(0);pcm.fill(0);slide.frames=0;
 const result=await pending;assert.equal(result.frames,frames);assert(result.bytes.length>1000);
});
