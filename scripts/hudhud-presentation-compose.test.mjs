import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {composeHudHudStillPresentation} from '../lib/server/hudhud-presentation-compose.mjs';
// Explicit offline test: node --test scripts/hudhud-presentation-compose.test.mjs
const ffmpeg=process.env.HUDHUD_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe=process.env.HUDHUD_TEST_FFPROBE||'/usr/bin/ffprobe';
const png=color=>execFileSync(ffmpeg,['-v','error','-f','lavfi','-i',`color=${color}:s=320x240`,'-frames:v','1','-threads','1','-c:v','png','-f','image2pipe','pipe:1']);
const pcm=f=>{const b=Buffer.alloc(48000);for(let i=0;i<24000;i++)b.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*f*i/24000)),i*2);return b;};
function strength(b,start,f){let x=0,y=0;for(let i=start;i<start+6000;i++){const v=b.readInt16LE(i*2),phase=2*Math.PI*f*i/24000;x+=v*Math.sin(phase);y+=v*Math.cos(phase);}return Math.hypot(x,y);}
test('offline MP4 contains both ordered slides and distinct synchronized audio in all formats',async()=>{
 const scenes=[{png:png('red'),pcm:pcm(440)},{png:png('blue'),pcm:pcm(880)}],dir=mkdtempSync(join(tmpdir(),'hudhud-test-'));
 try{for(const [format,w,h] of [['landscape',1280,720],['story',720,1280],['square',720,720]]){
  const result=await composeHudHudStillPresentation(scenes,{ffmpeg,ffprobe,format});assert.deepEqual([result.width,result.height,result.frames,result.seconds],[w,h,48,2]);
  const path=join(dir,format+'.mp4');writeFileSync(path,result.bytes,{mode:0o600});
  for(const [t,channel] of [['0.5',0],['1.5',2]]){const rgb=execFileSync(ffmpeg,['-v','error','-ss',t,'-i',path,'-frames:v','1','-vf','crop=2:2:iw/2:ih/2,scale=1:1','-pix_fmt','rgb24','-f','rawvideo','pipe:1']);assert(rgb[channel]>200&&rgb[(channel+1)%3]<50&&rgb[(channel+2)%3]<50);}
  const decoded=execFileSync(ffmpeg,['-v','error','-i',path,'-map','0:a:0','-ac','1','-ar','24000','-f','s16le','pipe:1']);
  assert(strength(decoded,6000,440)>10*strength(decoded,6000,880));assert(strength(decoded,30000,880)>10*strength(decoded,30000,440));
 }}finally{rmSync(dir,{recursive:true,force:true});}
});
test('rejects silent, invalid image, and unapproved format without composing',async()=>{
 const image=png('red');
 await assert.rejects(composeHudHudStillPresentation([{png:image,pcm:Buffer.alloc(48000)}],{ffmpeg,ffprobe}),/invalid-presentation-input/);
 await assert.rejects(composeHudHudStillPresentation([{png:Buffer.from('not PNG'),pcm:pcm(440)}],{ffmpeg,ffprobe}),/invalid-presentation-input/);
 await assert.rejects(composeHudHudStillPresentation([{png:image,pcm:pcm(440)}],{ffmpeg,ffprobe,format:'custom'}),/presentation-worker-unavailable/);
});
