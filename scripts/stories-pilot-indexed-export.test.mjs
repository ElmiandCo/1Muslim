import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeIndexedExportService} from '../lib/server/stories-pilot-indexed-export.mjs';
async function exercise(make,ok){
 const ownerId='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222',ctx={ownerId,jobId,revision:5};
 const bytes=new Uint8Array(20).fill(4);
 const receipt={kind:'stored-export',private:true,...ctx,sha256:createHash('sha256').update(bytes).digest('hex'),mediaType:'video/mp4',seconds:15,sourceAssets:['b'.repeat(64),'c'.repeat(64)]};
 function fixture(mode){
  let saved=['existing','existing-broken','corrupt-download','stale-download','rebound-download'].includes(mode)?receipt:null,writes=0,composes=0,reads=0;
  const index={async read(c){ok(c.ownerId===ownerId&&c.jobId===jobId&&c.revision===5&&!('receipt'in c));if(mode==='index-unavailable')return undefined;if(mode==='index-throws')throw Error('rpc unavailable');return saved;},async record(r){writes++;ok(!('bytes'in r)&&!('url'in r));if(mode==='record-failed')return false;if(mode==='lost-index')return true;saved=mode==='conflict'?{...r,sha256:'d'.repeat(64)}:r;return true;}};
  const storeExport=async c=>{composes++;ok(!('receipt'in c));if(mode==='compose-failed')return {kind:'unresolved'};return {...receipt,bytes,url:'not-public'};};
  const readExport=async c=>{reads++;ok(!('receipt'in c));if(!saved||mode==='existing-broken'||mode==='revoked')return {kind:'unresolved'};const r={kind:'read-export',private:true,...ctx,sha256:mode==='wrong-digest'?'f'.repeat(64):saved.sha256,mediaType:'video/mp4',seconds:15,bytes:mode==='corrupt-download'||mode==='corrupt-export'?new Uint8Array(20).fill(9):bytes,url:'not-public'};if(mode==='stale-after-read'||mode==='stale-download')saved=null;if(mode==='rebound-download')saved={...saved,sourceAssets:['e'.repeat(64),'c'.repeat(64)]};return r;};
  return {svc:make({storeExport,index,readExport,verifiedOwnerId:ownerId}),counts:()=>[composes,writes,reads]};
 }
 for(const mode of ['success','existing']){
  const f=fixture(mode),r=await f.svc.export({...ctx,receipt:{bad:true}});ok(r.kind==='stored-export'&&r.sha256===receipt.sha256&&!('bytes'in r)&&!('url'in r));
  ok(f.counts().join(',')===(mode==='success'?'1,1,1':'0,0,1'));
  const v=await f.svc.download(ctx);ok(v.kind==='read-export'&&v.bytes!==bytes&&v.bytes.every((b,i)=>b===bytes[i])&&!('url'in v));
  const before=f.counts().join(',');ok((await f.svc.export({...ctx,ownerId:jobId})).kind==='unresolved');ok((await f.svc.download({...ctx,revision:-1})).kind==='unresolved');ok(f.counts().join(',')===before);
 }
 for(const mode of ['compose-failed','record-failed','lost-index','conflict','revoked','wrong-digest','stale-after-read','existing-broken','index-unavailable','index-throws','corrupt-export']){
  const f=fixture(mode);ok((await f.svc.export(ctx)).kind==='unresolved');
  if(mode==='existing-broken')ok(f.counts().join(',')==='0,0,1');
  if(mode==='index-unavailable'||mode==='index-throws')ok(f.counts().join(',')==='0,0,0');
  if(mode==='compose-failed')ok(f.counts().join(',')==='1,0,0');
  if(mode==='record-failed')ok(f.counts().join(',')==='1,1,0');
 }
 for(const mode of ['corrupt-download','stale-download','rebound-download']){
  const f=fixture(mode);ok((await f.svc.download(ctx)).kind==='unresolved');ok(f.counts().join(',')==='0,0,1');
 }
}
test('indexed private export reuse, receipt read-back, stale/failed receipts and owner-scoped download',async()=>exercise(makeIndexedExportService,assert.ok));
