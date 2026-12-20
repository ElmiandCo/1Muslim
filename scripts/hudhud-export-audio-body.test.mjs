import test from 'node:test';
import assert from 'node:assert/strict';
import {readHudHudNarrationBody} from '../app/search/hudhud-export-audio-body.ts';
function response(chunks,headers={}){
 let reads=0,cancelled=false;
 const stream=new ReadableStream({pull(controller){
  if(reads===chunks.length){controller.close();return}
  controller.enqueue(Uint8Array.from(chunks[reads++]));
 },cancel(){cancelled=true}},{highWaterMark:0});
 return {body:new Response(stream,{headers}),reads:()=>reads,cancelled:()=>cancelled};
}
test('streamed narration preserves bytes exactly at the limit',async()=>{
 const r=response([[1,2],[3],[4]]);
 assert.deepEqual([...new Uint8Array(await readHudHudNarrationBody(r.body,4))],[1,2,3,4]);
 assert.equal(r.cancelled(),false);
 assert.equal(r.body.body.locked,false);
});
test('oversized declared narration is rejected before consuming bytes',async()=>{
 const r=response([[1],[2]],{'content-length':'20'});
 await assert.rejects(readHudHudNarrationBody(r.body,4),/Invalid narration audio/);
 assert.equal(r.reads(),0);assert.equal(r.cancelled(),true);assert.equal(r.body.body.locked,false);
});
test('chunked or falsely declared narration is bounded and cancelled midstream',async()=>{
 for(const headers of [{},{'content-length':'1'}]){
  const r=response([[1,2,3],[4,5],[6,7]],headers);
  await assert.rejects(readHudHudNarrationBody(r.body,4),/Invalid narration audio/);
  assert.equal(r.reads(),2);assert.equal(r.cancelled(),true);assert.equal(r.body.body.locked,false);
 }
});
test('empty or missing audio and invalid byte limits fail closed',async()=>{
 await assert.rejects(readHudHudNarrationBody(response([]).body,4),/Invalid narration audio/);
 await assert.rejects(readHudHudNarrationBody(new Response(null),4),/Invalid narration audio/);
 await assert.rejects(readHudHudNarrationBody(response([[1]]).body,Infinity),/Invalid narration audio/);
});
