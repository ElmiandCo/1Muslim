import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {composeHudHudStillPresentation} from '../lib/server/hudhud-presentation-compose.mjs';
const ffmpeg=process.env.HUDHUD_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe=process.env.HUDHUD_TEST_FFPROBE||'/usr/bin/ffprobe';
const png=color=>execFileSync(ffmpeg,['-v','error','-f','lavfi','-i',`color=${color}:s=320x240`,'-frames:v','1','-threads','1','-c:v','png','-f','image2pipe','pipe:1']);
const pcm=f=>{const b=Buffer.alloc(48000);for(let i=0;i<24000;i++)b.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*f*i/24000)),i*2);return b;};
function strength(b,start,f){let x=0,y=0;for(let i=start;i<start+3000;i++){const v=b.readInt16LE(i*2),phase=2*Math.PI*f*i/24000;x+=v*Math.sin(phase);y+=v*Math.cos(phase);}return Math.hypot(x,y);}
test('multiple timed slides preserve order and continuous narration across scene boundaries',async()=>{
 const red=png('red'),blue=png('blue'),green=png('lime'),voice=pcm(440),scenes=[{slides:[{png:red,frames:6},{png:blue,frames:18}],pcm:voice},{png:green,pcm:pcm(880)}],dir=mkdtempSync(join(tmpdir(),'hudhud-multi-test-'));
 try{for(const format of ['landscape','story','square']){
  const result=await composeHudHudStillPresentation(scenes,{ffmpeg,ffprobe,format});assert.deepEqual([result.frames,result.seconds],[48,2]);
  const path=join(dir,format+'.mp4');writeFileSync(path,result.bytes,{mode:0o600});
  for(const [t,channel] of [['0.125',0],['0.5',2],['1.5',1]]){const rgb=execFileSync(ffmpeg,['-v','error','-ss',t,'-i',path,'-frames:v','1','-vf','crop=2:2:iw/2:ih/2,scale=1:1','-pix_fmt','rgb24','-f','rawvideo','pipe:1']);assert(rgb[channel]>200&&rgb[(channel+1)%3]<50&&rgb[(channel+2)%3]<50);}
  const decoded=execFileSync(ffmpeg,['-v','error','-i',path,'-map','0:a:0','-ac','1','-ar','24000','-f','s16le','pipe:1']);
  for(const start of [1500,12000])assert(strength(decoded,start,440)>10*strength(decoded,start,880));
  assert(strength(decoded,30000,880)>10*strength(decoded,30000,440));
 }}finally{rmSync(dir,{recursive:true,force:true});}
});
test('rejects ambiguous, unbounded and mismatched visual schedules before encoding',async()=>{
 const image=png('red'),voice=pcm(440),v={png:image,frames:24};
 for(const s of [{png:image,slides:[v],pcm:voice},{slides:[],pcm:voice},{slides:[{...v,frames:23}],pcm:voice},{slides:[{...v,frames:24.5}],pcm:voice},{slides:[{...v,frames:0},v],pcm:voice},{slides:Array(46).fill(v),pcm:voice}])await assert.rejects(composeHudHudStillPresentation([s],{ffmpeg,ffprobe}),/invalid-presentation-input/);
});
