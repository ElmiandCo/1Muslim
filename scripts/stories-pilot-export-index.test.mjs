import test from 'node:test';
import assert from 'node:assert/strict';
import {storiesPilotExportIndex} from '../lib/server/stories-pilot-export-index.mjs';
const ownerId='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222';
const ctx={ownerId,jobId,revision:5},receipt={kind:'stored-export',private:true,...ctx,sha256:'a'.repeat(64),mediaType:'video/mp4',seconds:15,sourceAssets:['b'.repeat(64),'c'.repeat(64)]};
test('owner-bound receipt records and reads exact canonical metadata only',async()=>{
 const calls=[];const index=storiesPilotExportIndex({rpc:async(name,p)=>{calls.push([name,p]);return {data:name.endsWith('record')?true:{...receipt,url:'private-leak'}}}},ownerId);
 assert.equal(await index.record({...receipt,url:'private-leak'}),true);
 assert.deepEqual(calls[0],['stories_pilot_export_record',{p_owner:ownerId,p_job:jobId,p_revision:5,p_receipt:receipt}]);
 assert.deepEqual(await index.read({...ctx,sha256:'d'.repeat(64)}),receipt);
 assert.deepEqual(calls[1],['stories_pilot_export_read',{p_owner:ownerId,p_job:jobId,p_revision:5}]);
 for(const bad of [{ownerId:jobId},{revision:-1},{revision:2147483648},{jobId:'bad'},{sourceAssets:[receipt.sha256,receipt.sha256]},{seconds:14},{private:false},{sha256:'bad'}])assert.equal(await index.record({...receipt,...bad}),false);
 assert.equal(await index.read({...ctx,ownerId:jobId}),undefined);assert.equal(calls.length,2);
});
test('RPC failures and mismatched receipts fail closed',async()=>{
 for(const response of [{data:null},{data:true,error:{message:'bad'}},{data:{...receipt,revision:6}},{data:{...receipt,ownerId:jobId}},{data:{...receipt,sourceAssets:[]}}]){
  const index=storiesPilotExportIndex({rpc:async()=>response},ownerId);assert.equal(await index.read(ctx),response.data===null&&!response.error?null:undefined);assert.equal(await index.record(receipt),false);
 }
 const index=storiesPilotExportIndex({rpc:async()=>{throw Error('unavailable')}},ownerId);assert.equal(await index.read(ctx),undefined);assert.equal(await index.record(receipt),false);
 assert.throws(()=>storiesPilotExportIndex({},ownerId));
});

test('missing and unavailable receipt results are distinct',async()=>{
 for(const [response,expected] of [[{data:null},null],[{data:null,error:{message:'timeout'}},undefined],[{},undefined],[{data:false},undefined]]){
  const index=storiesPilotExportIndex({rpc:async()=>response},ownerId);assert.equal(await index.read(ctx),expected);
 }
});
test('a pending read fails closed if its caller changes the job or revision',async()=>{
 for(const [patch,response] of [[{revision:6},{data:null}],[{revision:6},{data:{...receipt,revision:6}}],[{jobId:ownerId},{data:null}],[{ownerId:jobId},{data:null}]]){
  const c={...ctx};let settle;
  const index=storiesPilotExportIndex({rpc:()=>new Promise(resolve=>{settle=resolve;})},ownerId);
  const pending=index.read(c);Object.assign(c,patch);settle(response);
  assert.equal(await pending,undefined);
 }
});
test('a pending record cannot acknowledge a changed receipt',async()=>{
 for(const mutate of [r=>{r.revision++},r=>{r.ownerId=jobId},r=>{r.jobId=ownerId},r=>{r.sha256='d'.repeat(64)},r=>{r.sourceAssets[0]='d'.repeat(64)},r=>{r.seconds=15.05}]){
  const r={...receipt,sourceAssets:[...receipt.sourceAssets]};let settle,payload;
  const index=storiesPilotExportIndex({rpc:(_name,p)=>{payload=p;return new Promise(resolve=>{settle=resolve;});}},ownerId);
  const pending=index.record(r);mutate(r);assert.deepEqual(payload.p_receipt,receipt);settle({data:true});
  assert.equal(await pending,false);
 }
});
