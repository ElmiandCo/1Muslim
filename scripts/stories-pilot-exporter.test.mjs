import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createStoriesPilotExporter} from '../lib/server/stories-pilot-export.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const ownerId='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222',version='33333333-3333-3333-3333-333333333333';
const context={ownerId,jobId,revision:5};
function fixture(){
 const clips=[Buffer.alloc(20,1),Buffer.alloc(20,2)],output=Buffer.alloc(20,3),calls=[];
 const reference={characterId:'synthetic-hero',version,sha256:'a'.repeat(64)};
 const job={id:jobId,ownerId,revision:5,reference,cancelled:false,shots:clips.map((b,i)=>({assetId:String(i+1).repeat(64),assetSha256:hash(b),seconds:7+i,attempt:{phase:'completed'}}))};
 const flags={consent:true,public:false,tamper:false,revokeOnRead:false,revokeOnCompose:false};
 const db={from(table){assert.equal(table,'stories_pilot_jobs');const filters={};return {select(c){assert.equal(c,'state');return this},eq(k,v){filters[k]=v;return this},async maybeSingle(){assert.deepEqual(filters,{id:jobId,owner_id:ownerId});return {data:{state:structuredClone(job)}}}}},
  async rpc(name,args){calls.push('authorize');assert.equal(name,'stories_pilot_authorize_media');assert.deepEqual(args,{p_owner:ownerId,p_id:jobId,p_revision:5,p_reference:reference});return {data:flags.consent}},
  storage:{async getBucket(id){assert.equal(id,'stories-pilot-private');return {data:{id,public:flags.public,file_size_limit:32*1024*1024,allowed_mime_types:['video/mp4']}}},from(id){assert.equal(id,'stories-pilot-private');return {async download(key){const index=job.shots.findIndex(s=>key===`${ownerId}/${jobId}/${s.assetId}.mp4`);assert.ok(index>=0);calls.push(`read${index}`);if(flags.revokeOnRead)flags.consent=false;return {data:new Blob([flags.tamper?Buffer.alloc(20,9):clips[index]],{type:'video/mp4'})}}}}}};
 const compose=async input=>{calls.push('compose');assert.deepEqual(input,clips.map((bytes,i)=>({bytes,seconds:7+i})));if(flags.revokeOnCompose)flags.consent=false;return {bytes:output,mediaType:'video/mp4',width:1280,height:720,seconds:15,audio:false}};
 return {db,job,flags,calls,output,compose,async run(ctx=context){const fn=await createStoriesPilotExporter({db,verifiedOwnerId:ownerId,compose});return fn(ctx)}};
}
test('owner-bound exporter wires actual store, media and consent adapters',async()=>{const f=fixture(),r=await f.run();assert.equal(r.kind,'composed');assert.equal(r.sha256,hash(f.output));assert.deepEqual(f.calls,['authorize','read0','authorize','read1','authorize','compose','authorize']);});
test('wrong owner, stale revision and initial denial perform no private read',async()=>{for(const mode of ['owner','revision','denial']){const f=fixture(),ctx={...context};if(mode==='owner')ctx.ownerId=jobId;if(mode==='revision')ctx.revision++;if(mode==='denial')f.flags.consent=false;assert.deepEqual(await f.run(ctx),{kind:'unresolved'});assert.ok(f.calls.every(x=>x==='authorize'));}});
test('public bucket, substitution or revoked consent cannot release media',async()=>{for(const flag of ['public','tamper','revokeOnRead','revokeOnCompose']){const f=fixture();f.flags[flag]=true;assert.deepEqual(await f.run(),{kind:'unresolved'});if(flag!=='revokeOnCompose')assert.ok(!f.calls.includes('compose'));if(flag==='revokeOnRead')assert.ok(!f.calls.includes('read1'));}});
test('factory rejects absent trusted dependencies',async()=>{const f=fixture();await assert.rejects(createStoriesPilotExporter({db:f.db,verifiedOwnerId:ownerId}),/exporter-not-authorized/);await assert.rejects(createStoriesPilotExporter({db:f.db,verifiedOwnerId:'anonymous',compose:f.compose}),/exporter-not-authorized/);});
