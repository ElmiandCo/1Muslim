import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {composeHudHudStillPresentation} from '../lib/server/hudhud-presentation-compose.mjs';
const ffmpeg=process.env.HUDHUD_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe=process.env.HUDHUD_TEST_FFPROBE||'/usr/bin/ffprobe';
const image=()=>execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','color=red:s=320x240','-frames:v','1','-threads','1','-c:v','png','-f','image2pipe','pipe:1']);
const pcm=()=>{const b=Buffer.alloc(48000);for(let i=0;i<24000;i++)b.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*440*i/24000)),i*2);return b;};
test('pre-cancelled offline job rejects before starting composition',async()=>{
 const controller=new AbortController();controller.abort();
 await assert.rejects(composeHudHudStillPresentation([],{ffmpeg,ffprobe,signal:controller.signal}),/presentation-composition-cancelled/);
});
test('cancellation kills the active subprocess and removes its private working directory',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'hudhud-cancel-test-')),runner=join(dir,'ffmpeg'),marker=join(dir,'started');
 const controller=new AbortController();let pending;
 try{
  // Local controlled subprocess stands in for a long encoder; no external media or provider.
  writeFileSync(runner,`#!${process.execPath}\nconst fs=require('node:fs');fs.writeFileSync(${JSON.stringify(marker+'.tmp')},JSON.stringify({pid:process.pid,output:process.argv.at(-1)}));fs.renameSync(${JSON.stringify(marker+'.tmp')},${JSON.stringify(marker)});setInterval(()=>{},1000);\n`,{mode:0o700});
  pending=composeHudHudStillPresentation([{png:image(),pcm:pcm()}],{ffmpeg:runner,ffprobe,signal:controller.signal});
  const observed=pending.then(()=>null,e=>e);
  for(let i=0;i<300&&!existsSync(marker);i++)await delay(10);
  assert(existsSync(marker));const {pid,output}=JSON.parse(readFileSync(marker,'utf8'));
  assert(existsSync(join(output,'..')));controller.abort();
  assert.match((await observed)?.message??'',/presentation-composition-cancelled/);
  assert.throws(()=>process.kill(pid,0),{code:'ESRCH'});assert(!existsSync(join(output,'..')));
 }finally{controller.abort();await pending?.catch(()=>{});rmSync(dir,{recursive:true,force:true});}
});
test('non-cancelled real FFmpeg composition still returns a verified MP4',async()=>{
 const result=await composeHudHudStillPresentation([{png:image(),pcm:pcm()}],{ffmpeg,ffprobe,signal:new AbortController().signal});
 assert.equal(result.mediaType,'video/mp4');assert.equal(result.frames,24);assert(result.bytes.length>1000);
});
