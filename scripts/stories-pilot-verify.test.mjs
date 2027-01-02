import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createStoriesPilotVideoVerifier} from '../lib/server/stories-pilot-verify.mjs';
const ffmpeg=process.env.STORIES_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe=process.env.STORIES_TEST_FFPROBE||'/usr/bin/ffprobe';
const verify=createStoriesPilotVideoVerifier({ffprobe});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function clip(seconds=7,rate=24,size='320x240'){
 return execFileSync(ffmpeg,['-v','error','-f','lavfi','-i',`color=red:s=${size}:r=${rate}:d=${seconds}`,'-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1']);
}
test('real decoded shot returns exact digest for the ingest contract',async()=>{
 for(const seconds of [7,8]){const bytes=clip(seconds),sha256=hash(bytes);assert.deepEqual(await verify({bytes,seconds,sha256}),{kind:'verified',sha256});}
});
test('rejects sparse, oversized, wrong-duration, corrupt and misbound media',async()=>{
 for(const [bytes,seconds] of [[clip(7,1),7],[clip(7,24,'2048x240'),7],[clip(7),8]])assert.deepEqual(await verify({bytes,seconds,sha256:hash(bytes)}),{kind:'invalid',sha256:hash(bytes)});
 const corrupt=Buffer.alloc(64);assert.deepEqual(await verify({bytes:corrupt,seconds:7,sha256:hash(corrupt)}),{kind:'rejected'});
 const bytes=clip();assert.deepEqual(await verify({bytes,seconds:7,sha256:'a'.repeat(64)}),{kind:'rejected'});
 const truncated=bytes.subarray(0,Math.floor(bytes.length/2));assert.notEqual((await verify({bytes:truncated,seconds:7,sha256:hash(truncated)})).kind,'verified');
});
test('requires trusted absolute decoder configuration and fails closed on unavailable executable',async()=>{
 assert.throws(()=>createStoriesPilotVideoVerifier({ffprobe:'ffprobe'}),/unavailable/);
 const bytes=clip();assert.deepEqual(await createStoriesPilotVideoVerifier({ffprobe:'/nonexistent/ffprobe'})({bytes,seconds:7,sha256:hash(bytes)}),{kind:'rejected'});
});

// Simulate ambiguous successful decoder output without invoking any provider.
test('malformed frame counts remain unresolved instead of authorizing a paid replacement',async()=>{
 const {mkdtemp,writeFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const dir=await mkdtemp(join(tmpdir(),'stories-count-test-'));
 try{
  const decoder=join(dir,'probe');const bytes=clip(),sha256=hash(bytes);
  for(const count of [null,'',' ','0x54','1e2',true,[],{},-1,1.5]){
   const output=JSON.stringify({streams:[{codec_type:'video',codec_name:'h264',width:320,height:240,duration:'7',nb_read_frames:count}],format:{duration:'7'}});
   await writeFile(decoder,`#!/bin/sh\nprintf '%s\\n' '${output}'\n`,{mode:0o700});
   assert.deepEqual(await createStoriesPilotVideoVerifier({ffprobe:decoder})({bytes,seconds:7,sha256}),{kind:'rejected'},JSON.stringify(count));
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});
