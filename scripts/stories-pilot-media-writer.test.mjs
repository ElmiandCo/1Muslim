import test from 'node:test';
import assert from 'node:assert/strict';
import {storiesPilotMediaWriter} from '../lib/server/stories-pilot-media-writer.mjs';
const ownerId='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222';
const key=ownerId+'/'+jobId+'/'+'b'.repeat(64)+'.mp4';
function fixture(mode){
 const calls=[],tickets=new Map();
 const db={async rpc(name,args){calls.push(name);assert.equal(args.p_owner,ownerId);assert.equal(args.p_job,jobId);assert.equal(args.p_revision,3);
 if(name.endsWith('_begin')){if(mode==='deny')return {data:false};assert.equal(args.p_reference.characterId,'hero');tickets.set(args.p_write,false);return {data:true}}
 assert.equal(name,'stories_pilot_media_write_settle');assert.ok(tickets.has(args.p_write));if(mode==='settle-fail')return {data:false};tickets.set(args.p_write,true);return {data:true}}};
 const context={ownerId,jobId,revision:3,reference:{characterId:'hero',version:'33333333-3333-3333-3333-333333333333',sha256:'a'.repeat(64)},key,active:async()=>mode!=='revoked',upload:async()=>{calls.push('upload');assert.equal(tickets.size,1);if(mode==='timeout')throw Error('timeout');if(mode==='conflict')return {error:{message:'conflict'}};if(mode==='wrong-path')return {data:{path:'wrong'}};return {data:{path:key},error:null}}};
 return {context,calls,tickets,run:storiesPilotMediaWriter(db,ownerId)};
}
test('exact owner-bound writer registration precedes upload; definitive success settles',async()=>{
 const f=fixture();assert.equal(await f.run(f.context),true);assert.deepEqual(f.calls,['stories_pilot_media_write_begin','upload','stories_pilot_media_write_settle']);assert.deepEqual([...f.tickets.values()],[true]);
});
test('denial, foreign owner, stale consent, and failed settlement',async()=>{
 const denied=fixture('deny');assert.equal(await denied.run(denied.context),false);assert.equal(denied.calls.includes('upload'),false);
 const other=fixture();assert.equal(await other.run({...other.context,ownerId:jobId}),false);assert.deepEqual(other.calls,[]);
 const revoked=fixture('revoked');assert.equal(await revoked.run(revoked.context),false);assert.equal(revoked.calls.includes('upload'),false);assert.deepEqual([...revoked.tickets.values()],[true]);
 const unsettled=fixture('settle-fail');assert.equal(await unsettled.run(unsettled.context),false);assert.deepEqual([...unsettled.tickets.values()],[false]);
});
test('ambiguous uploads remain registered and open, even if later read-back is possible',async()=>{
 for(const mode of ['timeout','conflict','wrong-path']){const f=fixture(mode);assert.equal(await f.run(f.context),true);assert.deepEqual(f.calls,['stories_pilot_media_write_begin','upload']);assert.deepEqual([...f.tickets.values()],[false]);}
});

test('only erasure-inventory-compatible paths can register a transport',async()=>{
 const f=fixture();
 const prefix=ownerId+'/'+jobId+'/';
 for(const bad of ['asset.mp4','../'+jobId+'/'+'b'.repeat(64)+'.mp4','nested/'+'b'.repeat(64)+'.mp4','exports/2/'+'b'.repeat(64)+'.mp4','exports/03/'+'b'.repeat(64)+'.mp4','exports/3/'+'B'.repeat(64)+'.mp4','exports/3/'+'b'.repeat(64)+'.mp4/','b'.repeat(64)+'\n.mp4','b'.repeat(64)+'.mp4\n'])assert.equal(await f.run({...f.context,key:prefix+bad}),false);
 assert.deepEqual(f.calls,[]);
 const exportKey=prefix+'exports/3/'+'c'.repeat(64)+'.mp4';
 assert.equal(await f.run({...f.context,key:exportKey,upload:async()=>({data:{path:exportKey}})}),true);
 assert.deepEqual(f.calls,['stories_pilot_media_write_begin','stories_pilot_media_write_settle']);
 assert.deepEqual([...f.tickets.values()],[true]);
});
