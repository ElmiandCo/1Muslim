import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {advancePilotJob,newPilotJob} from '../lib/server/stories-pilot-job.mjs';
import {createStoriesPilotSubmitter} from '../lib/server/stories-pilot-submitter.mjs';
const owner='12345678-1234-1234-1234-123456789abc',id='87654321-4321-4321-4321-cba987654321';
const bytes=Buffer.from('UklGRiQAAABXRUJQVlA4TBcAAAAv/8A/AAcQ/Y/+BwAU6f9/iuh/6n//AQA=','base64'),reference={characterId:'fictional-1',version:id,sha256:createHash('sha256').update(bytes).digest('hex')};
const policy={provider:'atlascloud',providerApproved:true,enabled:true,syntheticOnly:true,referenceConsent:true,temporaryProviderMediaConsent:true,pilotSpendApproved:true,tariffCentsPerSecond:10,maxAuthorizedCents:500};
const event={kind:'claim',jobId:id,ownerId:owner,shot:0,attemptId:'a1',expectedRevision:0};
const firstShot={model:'alibaba/wan-v2.7-r2v',duration:7,resolution:'1280x720',aspectRatio:'16:9',n:1,generateAudio:false,prompt:'character1 walks',inputReferences:[{data:bytes.toString('base64'),mediaType:'image/webp'}]};
const prepared={ok:true,reference,shots:[firstShot,{...firstShot,duration:8,prompt:'character1 reads'}]};
function fixture({denyAt=Infinity,grant=true,reference:jobReference=reference,balance='10',prepaid=balance,remainingOverdraft='0',overdrawn='0'}={}){
 let state=newPilotJob({id,ownerId:owner,reference:jobReference,seconds:[7,8],capCents:500}),checks=0;
 const calls=[],entries=new Map(),uploadEntries=new Map(),uploaded=[],paid=[];
 const db={from(table){assert.equal(table,'stories_pilot_jobs');const filters={};const q={select(){return q},eq(k,v){filters[k]=v;return q},async maybeSingle(){return {data:filters.id===id&&filters.owner_id===owner?{state:structuredClone(state)}:null}}};return q;},
  async rpc(name,p){calls.push(name);assert.equal(p.p_owner,owner);
   if(name==='stories_pilot_cas'){if(p.p_revision!==state.revision)return {data:false};state=structuredClone(p.p_next);return {data:true}}
   if(name==='stories_pilot_journal_begin'){if(entries.has(p.p_attempt))return {data:false};entries.set(p.p_attempt,null);return {data:true}}
   if(name==='stories_pilot_journal_record'){entries.set(p.p_attempt,p.p_operation);return {data:true}}
   if(name==='stories_pilot_upload_begin'){if(uploadEntries.has(p.p_attempt))return {data:false};uploadEntries.set(p.p_attempt,{phase:'begun'});return {data:true}}
   if(name==='stories_pilot_upload_record'){if(uploadEntries.get(p.p_attempt)?.phase!=='begun')return {data:false};uploadEntries.set(p.p_attempt,{phase:p.p_digest?'uploaded':'uncertain',digest:p.p_digest});return {data:true}}
   if(name==='stories_pilot_authorize_submission'){assert.equal(p.p_id,id);assert.equal(p.p_attempt,state.shots[p.p_shot].attempt.id);assert.deepEqual(p.p_reference,jobReference);assert.equal(p.p_committed,state.committedCents);return {data:grant&&++checks<denyAt}}
   throw Error('unexpected RPC');
  }};
 const fetchImpl=async(url,init)=>{const path=new URL(url).pathname;calls.push(path);assert.equal(init.headers.Authorization,'Bearer apikey-test-only');
  if(path==='/public/v1/balance'){
   const money=value=>({currency:'usd',value}),zero=money('0');
   return {ok:true,json:async()=>({object:'balance',scope:'account',account:{id:'test'},available:money(balance),cash:money(prepaid),bonus:zero,subscription_bonus:zero,frozen:zero,credit_grant:{remaining_overdraft:money(remainingOverdraft),overdrawn:money(overdrawn)}})};
  }
  if(path.endsWith('/uploadMedia')){const file=init.body.get('file');assert.equal(file.type,'image/webp');uploaded.push(Buffer.from(await file.arrayBuffer()));return {ok:true,json:async()=>({url:'https://example.invalid/ref.webp'})};}
  if(path.endsWith('/calculate')){const body=JSON.parse(init.body);return {ok:true,json:async()=>({code:0,data:{price:(body.duration/10).toFixed(2)}})};}
  if(path.endsWith('/generateVideo')){const body=JSON.parse(init.body);assert.deepEqual(body.images,['https://example.invalid/ref.webp']);paid.push(body);const operation='pred'+paid.length;return {ok:true,json:async()=>({code:0,data:{id:operation,status:'queued'}})};}
  throw Error('unexpected fetch');
 };
 return {db,fetchImpl,calls,entries,uploadEntries,uploaded,paid,get state(){return state},complete(shot,assetId,sha256){const {attempt}=state.shots[shot];const next=advancePilotJob(state,{kind:'stored',ownerId:owner,expectedRevision:state.revision,shot,attemptId:attempt.id,operation:attempt.operation,assetId,sha256});assert.equal(next.ok,true);state=next.job;}};
}
async function withFakeKey(fn){
 const previous=process.env.ATLASCLOUD_API_KEY;process.env.ATLASCLOUD_API_KEY='apikey-test-only';
 try{return await fn()}finally{if(previous===undefined)delete process.env.ATLASCLOUD_API_KEY;else process.env.ATLASCLOUD_API_KEY=previous;}
}
test('owner and disabled policy block before DB or network; policy cannot be enabled by mutation',async()=>{
 const f=fixture(),p={...policy,enabled:false};const disabled=createStoriesPilotSubmitter({...f,verifiedOwnerId:owner,policy:p});p.enabled=true;
 assert.deepEqual(await disabled(event,prepared),{kind:'blocked'});
 const submit=createStoriesPilotSubmitter({...f,verifiedOwnerId:owner,policy});
 assert.deepEqual(await submit({...event,ownerId:id},prepared),{kind:'blocked'});assert.deepEqual(f.calls,[]);
});
test('real adapters connect claim, journal, durable authorization, quote and receipt; replay blocked',()=>withFakeKey(async()=>{
 const f=fixture(),submit=createStoriesPilotSubmitter({...f,verifiedOwnerId:owner,policy});
 const result=await submit(event,prepared);assert.deepEqual(result,{kind:'recorded'});
 assert.equal(f.state.shots[0].attempt.operation,'pred1');assert.equal(f.entries.get('a1'),'pred1');
 assert.equal(f.calls.filter(x=>x==='stories_pilot_authorize_submission').length,10);
 assert.ok(f.calls.indexOf('stories_pilot_journal_begin')<f.calls.indexOf('stories_pilot_upload_begin'));
 assert.ok(f.calls.indexOf('stories_pilot_upload_begin')<f.calls.indexOf('/api/v1/model/uploadMedia'));
 assert.ok(f.calls.indexOf('stories_pilot_upload_record')<f.calls.indexOf('/api/v1/model/calculate'));
 assert.deepEqual(f.uploadEntries.get('a1'),{phase:'uploaded',digest:createHash('sha256').update('https://example.invalid/ref.webp').digest('hex')});
 assert.deepEqual(await submit(event,prepared),{kind:'blocked'});
 assert.equal(f.calls.filter(x=>x.endsWith('/generateVideo')).length,1);
}));
test('missing grant or revoked grant after upload never invokes paid generation',()=>withFakeKey(async()=>{
 for(const options of [{grant:false},...Array.from({length:10},(_,i)=>({denyAt:i+1}))]){
  const f=fixture(options),submit=createStoriesPilotSubmitter({...f,verifiedOwnerId:owner,policy});
  assert.deepEqual(await submit(event,prepared),{kind:'recorded-uncertain'});
  assert.equal(f.paid.length,0);
  assert.equal(f.uploaded.length,options.grant===false||options.denyAt<=6?0:1);
  assert.equal(f.calls.filter(x=>x.endsWith('/calculate')).length,options.grant===false||options.denyAt<=8?0:1);
  assert.equal(f.state.committedCents,70);assert.equal(f.state.shots[0].attempt.phase,'unknown');
  if(f.uploaded.length)assert.equal(f.uploadEntries.get('a1')?.phase,'uploaded');
  else if(options.grant!==false&&options.denyAt>=5&&options.denyAt<=6)assert.deepEqual(f.uploadEntries.get('a1'),{phase:'begun'});
  else assert.equal(f.uploadEntries.size,0);
 }
}));

test('matching digest with invalid reference is rejected before probe, debit, or journal',()=>withFakeKey(async()=>{
 const bad=Buffer.from('not WebP');
 const badReference={...reference,sha256:createHash('sha256').update(bad).digest('hex')};
 const f=fixture({reference:badReference}),submit=createStoriesPilotSubmitter({...f,verifiedOwnerId:owner,policy});
 const badPrepared={...prepared,reference:badReference,shots:[{...prepared.shots[0],inputReferences:[{data:bad.toString('base64'),mediaType:'image/webp'}]}]};
 assert.deepEqual(await submit(event,badPrepared),{kind:'blocked'});
 assert.deepEqual(f.calls,[]);
 assert.equal(f.state.committedCents,0);
 assert.equal(f.entries.size,0);
}));

test('insufficient Atlas funds block before claim, journal and upload',()=>withFakeKey(async()=>{
 for(const balance of ['0','-1.000000','0.699999']){
  const f=fixture({balance}),submit=createStoriesPilotSubmitter({...f,verifiedOwnerId:owner,policy});
  assert.deepEqual(await submit(event,prepared),{kind:'blocked'});
  assert.deepEqual(f.calls,['/public/v1/balance']);
  assert.equal(f.state.committedCents,0);assert.equal(f.state.revision,0);assert.equal(f.entries.size,0);
 }
}));

test('credit line or prepaid shortage blocks before claim, journal and upload',()=>withFakeKey(async()=>{
 for(const options of [{prepaid:'0',remainingOverdraft:'10'},{prepaid:'0.69'},{overdrawn:'0.01'}]){
  const f=fixture(options),submit=createStoriesPilotSubmitter({...f,verifiedOwnerId:owner,policy});
  assert.deepEqual(await submit(event,prepared),{kind:'blocked'});
  assert.deepEqual(f.calls,['/public/v1/balance']);
  assert.equal(f.state.committedCents,0);assert.equal(f.state.revision,0);assert.equal(f.entries.size,0);
  assert.equal(f.uploaded.length,0);assert.equal(f.paid.length,0);
 }
}));

// Simulated provider and database only: verify real adapter request bytes across
// two distinct shots and a targeted replacement, not actual generated footage.
test('two shot submissions and one replacement keep the exact approved portrait bytes',()=>withFakeKey(async()=>{
 const f=fixture(),submit=createStoriesPilotSubmitter({...f,verifiedOwnerId:owner,policy});
 const second={...prepared.shots[0],duration:8,prompt:'character1 reads in a library'};
 const pair={...prepared,shots:[prepared.shots[0],second]};
 assert.deepEqual(await submit(event,pair),{kind:'recorded'});
 f.complete(0,'asset-first','a'.repeat(64));
 const first=structuredClone(f.state.shots[0]);
 const next={...event,shot:1,attemptId:'a2',expectedRevision:f.state.revision};
 assert.deepEqual(await submit(next,pair),{kind:'recorded'});
 f.complete(1,'asset-second','b'.repeat(64));
 const replacement={...pair,shots:[pair.shots[0],{...second,prompt:'character1 reads by a different window'}]};
 const retry={...next,attemptId:'a3',expectedRevision:f.state.revision};
 assert.deepEqual(await submit(retry,replacement),{kind:'recorded'});
 f.complete(1,'asset-replacement','c'.repeat(64));
 assert.deepEqual(f.state.shots[0],first);
 assert.deepEqual(f.paid.map(x=>[x.duration,x.prompt]),[[7,pair.shots[0].prompt],[8,second.prompt],[8,replacement.shots[1].prompt]]);
 assert.equal(f.uploaded.length,3);
 for(const actual of f.uploaded)assert.deepEqual(actual,bytes);
 assert.equal(f.state.committedCents,230);
 assert.equal(f.state.replacementUsed,true);
 assert.deepEqual(await submit({...retry,attemptId:'a4',expectedRevision:f.state.revision},replacement),{kind:'blocked'});
 assert.equal(f.paid.length,3);assert.equal(f.uploaded.length,3);
}));

test('invalid or missing other original prevents any balance probe, debit, upload or paid call',()=>withFakeKey(async()=>{
 for(const second of [undefined,{...prepared.shots[1],duration:7},{...prepared.shots[1],prompt:'unbound subject'},{...prepared.shots[1],inputReferences:[{data:'YQ==',mediaType:'image/webp'}]}]){
  const f=fixture(),submit=createStoriesPilotSubmitter({...f,verifiedOwnerId:owner,policy});
  const pair={...prepared,shots:second?[prepared.shots[0],second]:[prepared.shots[0]]};
  assert.deepEqual(await submit(event,pair),{kind:'blocked'});
  assert.deepEqual(f.calls,[]);assert.equal(f.state.revision,0);assert.equal(f.state.committedCents,0);
  assert.equal(f.paid.length,0);assert.equal(f.uploaded.length,0);
 }
}));
