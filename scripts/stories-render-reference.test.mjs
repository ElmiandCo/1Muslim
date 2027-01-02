import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {prepareStoriesRenderPilot,PILOT_MODEL,PILOT_MAX_REQUEST_BYTES} from "../lib/server/stories-render-reference.mjs";
const version="00000000-0000-4000-8000-000000002177";
// Valid synthetic 256x256 lossless WebP fixture; no private user media.
const base64="UklGRiQAAABXRUJQVlA4TBgAAAAv/8A/AAdQskKVtv8BAEX6/58i+p/6338=";
const row={user_id:"owner",character_id:"amara",version,webp_base64:base64};
const input={characterId:"amara",version,aspectRatio:"16:9",scenes:[{prompt:"Reading in a library",seconds:7},{prompt:"Walking outside",seconds:8}]};
const policy={enabled:true,providerApproved:true,referenceConsent:true,maxAuthorizedCents:230};
function fakeDB({user={id:"owner"},result=row,error=null}={}){
 const calls=[];
 const q={select(){return q},eq(key,value){calls.push([key,value]);return q},async maybeSingle(){return {data:result,error}}};
 return {calls,auth:{async getUser(){return {data:{user},error:null}}},from(table){calls.push(["table",table]);return q}};
}
test("two distinct shots use identical actual approved reference bytes and version",async()=>{
 const db=fakeDB(),out=await prepareStoriesRenderPilot(db,input,policy);
 assert.equal(out.ok,true);assert.equal(out.reference.version,version);assert.equal(out.reference.sha256,createHash("sha256").update(Buffer.from(base64,"base64")).digest("hex"));
 assert.equal(out.estimatedCents,150);assert.equal(out.reservedCents,230);
 assert.deepEqual(out.shots.map(s=>s.duration),[7,8]);assert.notEqual(out.shots[0].prompt,out.shots[1].prompt);
 for(const shot of out.shots){assert.equal(shot.model,PILOT_MODEL);assert.deepEqual(shot.providerOptions.gateway,{only:["alibaba"],zeroDataRetention:true,disallowPromptTraining:true});assert.deepEqual(shot.inputReferences,[{data:base64,mediaType:"image/webp"}]);assert.match(shot.prompt,/^character1 \(Image 1\)/);assert.equal(shot.n,1);assert.equal(shot.generateAudio,false);assert.deepEqual(shot.providerOptions.alibaba,{ratio:"16:9",promptExtend:false})}
 assert.deepEqual(db.calls,[["table","stories_character_portraits"],["user_id","owner"],["character_id","amara"],["version",version]]);
});
test("fails before reading portraits without provider approval, consent or reserved budget",async()=>{
 for(const patch of [{enabled:false},{providerApproved:false},{referenceConsent:false},{maxAuthorizedCents:229},{maxAuthorizedCents:NaN}]){const db=fakeDB();assert.equal((await prepareStoriesRenderPilot(db,input,{...policy,...patch})).ok,false);assert.deepEqual(db.calls,[])}
});
test("rejects missing or anonymous users before reference lookup",async()=>{
 for(const user of [null,{id:"owner",is_anonymous:true}]){const db=fakeDB({user});assert.deepEqual(await prepareStoriesRenderPilot(db,input,policy),{ok:false,reason:"sign-in"});assert.deepEqual(db.calls,[])}
});
test("never falls back to another owner, character or latest portrait version",async()=>{
 for(const result of [null,{...row,user_id:"other"},{...row,character_id:"other"},{...row,version:"00000000-0000-4000-8000-000000002178"}])assert.deepEqual(await prepareStoriesRenderPilot(fakeDB({result}),input,policy),{ok:false,reason:"reference-changed"});
});
test("rejects malformed or non-WebP references and storage errors",async()=>{
 for(const webp_base64 of ["https://example.com/image.webp","a","eHh4eHh4eHh4eHh4",null])assert.deepEqual(await prepareStoriesRenderPilot(fakeDB({result:{...row,webp_base64}}),input,policy),{ok:false,reason:"invalid-reference"});
 assert.deepEqual(await prepareStoriesRenderPilot(fakeDB({error:{message:"offline"}}),input,policy),{ok:false,reason:"storage-unavailable"});
});
test("rejects unsupported scene lengths, same scene, and invalid identities",async()=>{
 for(const patch of [{characterId:"self"},{version:"latest"},{scenes:[{prompt:"a",seconds:15}]},{scenes:[{prompt:"a",seconds:11},{prompt:"b",seconds:4}]},{scenes:[{prompt:"a",seconds:7},{prompt:"a",seconds:8}]},{aspectRatio:"free"}]){const db=fakeDB();assert.equal((await prepareStoriesRenderPilot(db,{...input,...patch},policy)).ok,false);assert.deepEqual(db.calls,[])}
});
test("oversized async reference fails before a paid start or public URL substitution",async()=>{
 const fixture=Buffer.from(base64,"base64");
 function padded(length){const extra=Buffer.alloc(length);extra.write("JUNK",0);extra.writeUInt32LE(length-8,4);const data=Buffer.concat([fixture,extra]);data.writeUInt32LE(data.length-8,4);return data.toString("base64")}
 const large=padded(230000),small=padded(200000);
 assert.deepEqual(await prepareStoriesRenderPilot(fakeDB({result:{...row,webp_base64:large}}),input,policy),{ok:false,reason:"reference-too-large-for-async"});
 const out=await prepareStoriesRenderPilot(fakeDB({result:{...row,webp_base64:small}}),input,policy);
 assert.equal(out.ok,true);for(const s of out.shots){assert.equal(s.inputReferences[0].data,small);assert.ok(Buffer.byteLength(JSON.stringify(s),"utf8")<=PILOT_MAX_REQUEST_BYTES)}
});
