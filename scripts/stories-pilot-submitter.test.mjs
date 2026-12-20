import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {newPilotJob} from '../lib/server/stories-pilot-job.mjs';
import {createStoriesPilotSubmitter} from '../lib/server/stories-pilot-submitter.mjs';
const owner='12345678-1234-1234-1234-123456789abc',id='87654321-4321-4321-4321-cba987654321';
const bytes=Buffer.from('UklGRiQAAABXRUJQVlA4TBcAAAAv/8A/AAcQ/Y/+BwAU6f9/iuh/6n//AQA=','base64'),reference={characterId:'fictional-1',version:id,sha256:createHash('sha256').update(bytes).digest('hex')};
const policy={provider:'atlascloud',providerApproved:true,enabled:true,syntheticOnly:true,referenceConsent:true,temporaryProviderMediaConsent:true,pilotSpendApproved:true,tariffCentsPerSecond:10,maxAuthorizedCents:500};
const event={kind:'claim',jobId:id,ownerId:owner,shot:0,attemptId:'a1',expectedRevision:0};
const prepared={ok:true,reference,shots:[{model:'alibaba/wan-v2.7-r2v',duration:7,resolution:'1280x720',aspectRatio:'16:9',n:1,generateAudio:false,prompt:'character1 walks',inputReferences:[{data:bytes.toString('base64'),mediaType:'image/webp'}]}]};
function fixture({denyAt=Infinity,grant=true,reference:jobReference=reference,balance='10'}={}){
 let state=newPilotJob({id,ownerId:owner,reference:jobReference,seconds:[7,8],capCents:500}),checks=0;
 const calls=[],entries=new Map();
 const db={from(table){assert.equal(table,'stories_pilot_jobs');const filters={};const q={select(){return q},eq(k,v){filters[k]=v;return q},async maybeSingle(){return {data:filters.id===id&&filters.owner_id===owner?{state:structuredClone(state)}:null}}};return q;},
  async rpc(name,p){calls.push(name);assert.equal(p.p_owner,owner);
   if(name==='stories_pilot_cas'){if(p.p_revision!==state.revision)return {data:false};state=structuredClone(p.p_next);return {data:true}}
   if(name==='stories_pilot_journal_begin'){if(entries.has(p.p_attempt))return {data:false};entries.set(p.p_attempt,null);return {data:true}}
   if(name==='stories_pilot_journal_record'){entries.set(p.p_attempt,p.p_operation);return {data:true}}
   if(name==='stories_pilot_authorize_submission'){assert.equal(p.p_id,id);assert.equal(p.p_attempt,'a1');assert.deepEqual(p.p_reference,jobReference);assert.equal(p.p_committed,70);return {data:grant&&++checks<denyAt}}
   throw Error('unexpected RPC');
  }};
 const fetchImpl=async(url,init)=>{const path=new URL(url).pathname;calls.push(path);assert.equal(init.headers.Authorization,'Bearer apikey-test-only');
  if(path==='/public/v1/balance')return {ok:true,json:async()=>({object:'balance',scope:'account',account:{id:'test'},available:{currency:'usd',value:balance}})};
  if(path.endsWith('/uploadMedia'))return {ok:true,json:async()=>({url:'https://example.invalid/ref.webp'})};
  if(path.endsWith('/calculate'))return {ok:true,json:async()=>({code:0,data:{price:'0.70'}})};
  if(path.endsWith('/generateVideo')){assert.deepEqual(JSON.parse(init.body).images,['https://example.invalid/ref.webp']);return {ok:true,json:async()=>({code:0,data:{id:'pred1',status:'queued'}})};}
  throw Error('unexpected fetch');
 };
 return {db,fetchImpl,calls,entries,get state(){return state}};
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
 assert.equal(f.calls.filter(x=>x==='stories_pilot_authorize_submission').length,8);
 assert.ok(f.calls.indexOf('stories_pilot_journal_begin')<f.calls.indexOf('/api/v1/model/uploadMedia'));
 assert.deepEqual(await submit(event,prepared),{kind:'blocked'});
 assert.equal(f.calls.filter(x=>x.endsWith('/generateVideo')).length,1);
}));
test('missing grant or revoked grant after upload never invokes paid generation',()=>withFakeKey(async()=>{
 for(const options of [{grant:false},{denyAt:3},{denyAt:4},{denyAt:5},{denyAt:6},{denyAt:7},{denyAt:8}]){
  const f=fixture(options),submit=createStoriesPilotSubmitter({...f,verifiedOwnerId:owner,policy});
  assert.deepEqual(await submit(event,prepared),{kind:'recorded-uncertain'});
  assert.equal(f.calls.filter(x=>x.endsWith('/generateVideo')).length,0);
  assert.equal(f.state.committedCents,70);assert.equal(f.state.shots[0].attempt.phase,'unknown');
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
