import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanQuarantinedStoriesMedia,cleanNeverSubmittedStoriesMedia} from '../lib/server/stories-pilot-erasure-media.mjs';
function fixture(){
 const ownerId='11111111-1111-1111-1111-111111111111',drainId='22222222-2222-2222-2222-222222222222',job='33333333-3333-3333-3333-333333333333',other='44444444-4444-4444-4444-444444444444';
 const shot='a'.repeat(64)+'.mp4',exp='b'.repeat(64)+'.mp4';
 const source=[ownerId+'/'+job+'/'+shot,ownerId+'/'+job+'/exports/4/'+exp,other+'/'+job+'/'+shot];
 const f={ownerId,drainId,job,other,shot,exp,objects:new Set(source),removed:[],listed:[],enabled:true,public:false,afterList:null,afterRemove:null,malformed:false,overflow:false};
 f.storage={async getBucket(){return {data:{id:'stories-pilot-private',public:f.public,file_size_limit:33554432,allowed_mime_types:['video/mp4']},error:null}},from(bucket){
  if(bucket!=='stories-pilot-private')throw Error('wrong bucket');
  return {async list(path,options){
   f.listed.push(path);if(options.limit!==100||options.offset!==0)throw Error('bad bound');
   if(f.overflow)return {data:Array.from({length:100},(_,i)=>({name:String(i),id:null})),error:null};
   if(f.malformed)return {data:[{name:'../'+other,id:null}],error:null};
   const entries=new Map();
   for(const key of f.objects){
    if(!key.startsWith(path+'/'))continue;
    const parts=key.slice(path.length+1).split('/');
    entries.set(parts[0],{name:parts[0],id:parts.length>1?null:'file-id'});
   }
   if(f.afterList)f.afterList();
   return {data:[...entries.values()],error:null};
  },async remove(paths){f.removed.push(...paths);for(const p of paths)f.objects.delete(p);if(f.afterRemove)f.afterRemove();return {data:[],error:null}}};
 }};
 f.run=(request={ownerId,drainId})=>cleanQuarantinedStoriesMedia({storage:f.storage,makeListSignal:()=>undefined,authorize:async c=>f.enabled&&c.ownerId===ownerId&&c.drainId===drainId},request);
 return f;
}
test("only current owner shots and exports removed, neighbor preserved",()=>(async a=>{const f=fixture();a.equal((await f.run()).kind,'visible-private-media-empty');a.equal(f.removed.length,2);a.equal(f.objects.size,1);a.equal([...f.objects][0],f.other+'/'+f.job+'/'+f.shot);a.equal(f.listed.every(x=>x===f.ownerId||x.startsWith(f.ownerId+'/')),true);})(assert));
test("empty namespace is idempotent",()=>(async a=>{const f=fixture();await f.run();f.removed=[];a.equal((await f.run()).kind,'visible-private-media-empty');a.equal(f.removed.length,0);})(assert));
test("missing drain authorization blocks all storage work",()=>(async a=>{const f=fixture();f.enabled=false;a.equal((await f.run()).kind,'unresolved');a.equal(f.listed.length,0);a.equal(f.removed.length,0);})(assert));
test("foreign and malformed owner requests never list or remove",()=>(async a=>{const f=fixture();a.equal((await f.run({ownerId:f.other,drainId:f.drainId})).kind,'unresolved');a.equal((await f.run({ownerId:'../'+f.ownerId,drainId:f.drainId})).kind,'unresolved');a.equal(f.listed.length,0);a.equal(f.removed.length,0);})(assert));
test("public bucket fails closed",()=>(async a=>{const f=fixture();f.public=true;a.equal((await f.run()).kind,'unresolved');a.equal(f.listed.length,0);a.equal(f.removed.length,0);})(assert));
test("unrecognized storage layout or incomplete page blocks all deletion",()=>(async a=>{const f=fixture();f.malformed=true;a.equal((await f.run()).kind,'unresolved');f.malformed=false;f.overflow=true;a.equal((await f.run()).kind,'unresolved');a.equal(f.removed.length,0);})(assert));
test("revocation during inventory prevents deletion",()=>(async a=>{const f=fixture();f.afterList=()=>{f.enabled=false};a.equal((await f.run()).kind,'unresolved');a.equal(f.removed.length,0);})(assert));
test("late upload detected in verification sweep",()=>(async a=>{const f=fixture();f.afterRemove=()=>f.objects.add(f.ownerId+'/'+f.job+'/'+f.shot);a.equal((await f.run()).kind,'unresolved');a.equal(f.objects.has(f.ownerId+'/'+f.job+'/'+f.shot),true);})(assert));
test("revocation during deletion never returns empty receipt",()=>(async a=>{const f=fixture();f.afterRemove=()=>{f.enabled=false};a.equal((await f.run()).kind,'unresolved');})(assert));
test("storage transport failures remain unresolved",()=>(async a=>{const f=fixture();const original=f.storage.from;f.storage.from=b=>({...original(b),remove:async()=>({data:null,error:{message:'failure'}})});a.equal((await f.run()).kind,'unresolved');a.equal(f.objects.size,3);})(assert));


test("never-submitted cleanup uses durable exact RPC lease before storage and every recheck",async()=>{
 const f=fixture(),calls=[];
 const db={storage:f.storage,rpc:async(name,args)=>{
  calls.push({name,args});
  return {data:args.p_owner===f.ownerId&&args.p_drain===f.drainId&&f.enabled,error:null};
 }};
 const run=()=>cleanNeverSubmittedStoriesMedia({db,makeListSignal:()=>undefined},{ownerId:f.ownerId,drainId:f.drainId});
 assert.equal((await run()).kind,'visible-private-media-empty');
 assert.equal(calls[0].name,'stories_pilot_erasure_claim_unsubmitted_drain');
 assert.ok(calls.length>5);
 assert.ok(calls.slice(1).every(c=>c.name==='stories_pilot_erasure_authorize_unsubmitted_drain'));
 assert.ok(calls.every(c=>c.args.p_owner===f.ownerId&&c.args.p_drain===f.drainId));
 assert.equal(f.objects.size,1);
});
test("never-submitted lease denial, ambiguous RPC and late revocation do not claim success",async()=>{
 const f=fixture(),req={ownerId:f.ownerId,drainId:f.drainId};
 const run=rpc=>cleanNeverSubmittedStoriesMedia({db:{storage:f.storage,rpc},makeListSignal:()=>undefined},req);
 assert.equal((await run(async()=>({data:false,error:null}))).kind,'unresolved');
 assert.equal((await run(async()=>({data:true,error:{message:'ambiguous'}}))).kind,'unresolved');
 assert.equal(f.listed.length,0);
 f.afterList=()=>{f.enabled=false};
 assert.equal((await run(async()=>({data:f.enabled,error:null}))).kind,'unresolved');
 assert.equal(f.removed.length,0);
});
