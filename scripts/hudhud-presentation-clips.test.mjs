import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {composeHudHudStillPresentation} from '../lib/server/hudhud-presentation-compose.mjs';
const ffmpeg=process.env.HUDHUD_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe=process.env.HUDHUD_TEST_FFPROBE||'/usr/bin/ffprobe';
const pcm=f=>{const b=Buffer.alloc(48000);for(let i=0;i<24000;i++)b.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*f*i/24000)),i*2);return b;};
const png=()=>execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','color=lime:s=320x240','-frames:v','1','-threads','1','-c:v','png','-f','image2pipe','pipe:1']);
function makeClip(dir,withAudio=false){
 const path=join(dir,withAudio?'audio.mp4':'motion.mp4');
 execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','color=red:s=320x240:r=24:d=0.25','-f','lavfi','-i','color=blue:s=320x240:r=24:d=0.5',...(withAudio?['-f','lavfi','-i','sine=frequency=300:duration=0.75']:[]),'-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0[v]','-map','[v]',...(withAudio?['-map','2:a','-c:a','aac']:['-an']),'-c:v','libx264','-pix_fmt','yuv420p','-threads','1','-r','24','-t','0.75',path]);return readFileSync(path);
}
function strength(b,start,f){let x=0,y=0;for(let i=start;i<start+3000;i++){const v=b.readInt16LE(i*2),phase=2*Math.PI*f*i/24000;x+=v*Math.sin(phase);y+=v*Math.cos(phase);}return Math.hypot(x,y);}
test('normalized motion clip keeps changing frames with continuous narration and following still',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'hudhud-clip-test-'));
 try{const mp4=makeClip(dir),image=png();for(const format of ['landscape','story','square']){
  const result=await composeHudHudStillPresentation([{slides:[{mp4,frames:18},{png:image,frames:6}],pcm:pcm(440)},{png:image,pcm:pcm(880)}],{ffmpeg,ffprobe,format});assert.deepEqual([result.frames,result.seconds],[48,2]);
  const path=join(dir,format+'.mp4');writeFileSync(path,result.bytes,{mode:0o600});
  for(const [t,channel] of [['0.125',0],['0.5',2],['0.875',1],['1.5',1]]){const rgb=execFileSync(ffmpeg,['-v','error','-ss',t,'-i',path,'-frames:v','1','-vf','crop=2:2:iw/2:ih/2,scale=1:1','-pix_fmt','rgb24','-f','rawvideo','pipe:1']);assert(rgb[channel]>200&&rgb[(channel+1)%3]<50&&rgb[(channel+2)%3]<50,`${format} ${t}: ${rgb.toString('hex')}`);}
  const decoded=execFileSync(ffmpeg,['-v','error','-i',path,'-map','0:a:0','-ac','1','-ar','24000','-f','s16le','pipe:1']);
  for(const start of [1500,12000,20000])assert(strength(decoded,start,440)>10*strength(decoded,start,880));assert(strength(decoded,30000,880)>10*strength(decoded,30000,440));
 }}finally{rmSync(dir,{recursive:true,force:true});}
});
test('rejects malformed, ambiguous, wrong-length and non-normalized audio-bearing clips',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'hudhud-clip-reject-'));
 try{const mp4=makeClip(dir),withAudio=makeClip(dir,true),image=png(),voice=pcm(440);
  for(const slide of [{mp4:Buffer.from('invalid'),frames:18},{mp4,png:image,frames:18}])await assert.rejects(composeHudHudStillPresentation([{slides:[slide,{png:image,frames:6}],pcm:voice}],{ffmpeg,ffprobe}),/invalid-presentation-input/);
  for(const slides of [[{mp4,frames:17},{png:image,frames:7}],[{mp4:withAudio,frames:18},{png:image,frames:6}]])await assert.rejects(composeHudHudStillPresentation([{slides,pcm:voice}],{ffmpeg,ffprobe}),/presentation-composition-failed/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
