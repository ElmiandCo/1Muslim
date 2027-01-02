import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareStoriesRenderPilot,PILOT_MAX_REQUEST_BYTES} from '../lib/server/stories-render-reference.mjs';
import {atlasPilotReferenceOptions,gatewayPilotStartOptions} from '../lib/server/stories-pilot-gateway.mjs';
import {atlasReferenceDimensionsAllowed} from '../lib/server/stories-pilot-atlas.mjs';
const version='00000000-0000-4000-8000-000000002177';
const policy={provider:'atlascloud',providerApproved:true,enabled:true,syntheticOnly:true,referenceConsent:true,temporaryProviderMediaConsent:true,pilotSpendApproved:true,tariffCentsPerSecond:10,maxAuthorizedCents:500};
const input={characterId:'amara',version,aspectRatio:'16:9',scenes:[{prompt:'Reading in a library',seconds:7},{prompt:'Walking outside',seconds:8}]};
function fixture(size){
 const original=Buffer.from('UklGRiQAAABXRUJQVlA4TBgAAAAv/8A/AAdQskKVtv8BAEX6/58i+p/6338=','base64');
 const extra=Buffer.alloc(size-original.length);extra.write('JUNK',0);extra.writeUInt32LE(extra.length-8,4);
 const data=Buffer.concat([original,extra]);data.writeUInt32LE(data.length-8,4);return data;
}
function db(bytes){const row={user_id:'owner',character_id:'amara',version,webp_base64:bytes.toString('base64')};const q={select(){return q},eq(){return q},async maybeSingle(){return {data:row,error:null}}};return {auth:{async getUser(){return {data:{user:{id:'owner'}},error:null}}},from(){return q}}}
function job(prepared){return {id:'job1',ownerId:'owner',reference:prepared.reference,reservedCents:230,committedCents:150,cancelled:false,shots:[{seconds:7,attempt:{id:'a1',phase:'submitting'}},{seconds:8,attempt:{id:'a2',phase:'submitting'}}]}}
test('direct Atlas preserves the entire maximum saved private portrait across both shots, while Gateway limit stays intact',async()=>{
 const bytes=fixture(262500),prepared=await prepareStoriesRenderPilot(db(bytes),input,policy);
 assert.equal(prepared.ok,true);assert.equal(atlasReferenceDimensionsAllowed(bytes),true);
 assert.ok(Buffer.byteLength(JSON.stringify(prepared.shots[0]),'utf8')>PILOT_MAX_REQUEST_BYTES);
 const a=atlasPilotReferenceOptions(job(prepared),0,prepared,policy),b=atlasPilotReferenceOptions(job(prepared),1,prepared,policy);
 assert.equal(a.inputReferences[0].data,bytes.toString('base64'));assert.deepEqual(a.inputReferences,b.inputReferences);
 assert.equal(gatewayPilotStartOptions(job(prepared),0,prepared,policy),null);
});
test('large reference cannot bypass saved-byte cap, consent, provider selection, or exact hash',async()=>{
 assert.equal((await prepareStoriesRenderPilot(db(fixture(262502)),input,policy)).ok,false);
 const bytes=fixture(262500);
 for(const patch of [{provider:'gateway'},{temporaryProviderMediaConsent:false},{pilotSpendApproved:false},{syntheticOnly:false}])assert.equal((await prepareStoriesRenderPilot(db(bytes),input,{...policy,...patch})).ok,false);
 const prepared=await prepareStoriesRenderPilot(db(bytes),input,policy),j=job(prepared);
 assert.equal(atlasPilotReferenceOptions(j,0,prepared,{...policy,provider:'gateway'}),null);
 prepared.shots[0].inputReferences[0].data=fixture(262498).toString('base64');
 assert.equal(atlasPilotReferenceOptions(j,0,prepared,policy),null);
});
