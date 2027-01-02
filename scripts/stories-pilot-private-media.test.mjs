import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {storiesPilotPrivateMedia,readApprovedStoriesPresentationShot} from '../lib/server/stories-pilot-private-media.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 const ownerId='owner',jobId='job',shot=0,attemptId='attempt',operation='operation',seconds=7;
 const bytes=Buffer.alloc(32,9),sha256=hash(bytes),assetId=hash(JSON.stringify([ownerId,jobId,shot,attemptId,operation]));
 const input={ownerId,jobId,shot,attemptId,operation,seconds,bytes,sha256,assetId,mediaType:'video/mp4'};
 const state={id:jobId,ownerId,revision:0,reference:{characterId:'hero'},cancelled:false,shots:[{seconds,assetId:null,attempt:{id:attemptId,operation,phase:'running'}}]};
 const config={id:'stories-pilot-private',public:false,file_size_limit:32*1024*1024,allowed_mime_types:['video/mp4']};
 const objects=new Map(),calls=[];
 const api={async upload(key,bytes,opts){calls.push(['upload',key,opts]);if(objects.has(key))return {error:'conflict'};objects.set(key,Buffer.from(bytes));return {data:{path:key}};},async download(key){calls.push(['download',key]);return {data:objects.has(key)?new Blob([objects.get(key)],{type:'video/mp4'}):null};}};
 const storage={async getBucket(){return {data:config}},from(id){assert.equal(id,config.id);return api}};
 const store={async get(id,owner){return id===jobId&&owner===ownerId?state:null}};
 return {input,state,config,objects,calls,api,media:storiesPilotPrivateMedia({storage,store,verifiedOwnerId:ownerId,writeMedia:async ({active,upload})=>{if(!await active())return false;try{await upload()}catch{}return true;}})};
}
test('immutable upload is owner-bound and read-back attested; replay is safe',async()=>{
 const f=fixture(),r=await f.media.putPrivate(f.input);
 assert.deepEqual(r,{kind:'stored',private:true,ownerId:'owner',assetId:f.input.assetId,sha256:f.input.sha256});
 assert.equal(f.calls[0][1],`owner/job/${f.input.assetId}.mp4`);assert.equal(f.calls[0][2].upsert,false);
 assert.deepEqual(await f.media.putPrivate(f.input),r);assert.equal(f.objects.size,1);
});
test('conflicting bytes and ambiguous upload cannot yield a false receipt',async()=>{
 const f=fixture();f.objects.set(`owner/job/${f.input.assetId}.mp4`,Buffer.alloc(32,8));
 assert.equal((await f.media.putPrivate(f.input)).kind,'unresolved');
 const g=fixture();const upload=g.api.upload;g.api.upload=async(...args)=>{await upload(...args);throw Error('timeout')};
 assert.equal((await g.media.putPrivate(g.input)).kind,'stored');
 const h=fixture();h.api.upload=async()=>{throw Error('timeout')};assert.equal((await h.media.putPrivate(h.input)).kind,'unresolved');
});
test('invalid owner, path, hash, or attempt never writes',async()=>{
 const f=fixture();for(const patch of [{ownerId:'other'},{jobId:'../job'},{sha256:'0'.repeat(64)},{assetId:'0'.repeat(64)},{operation:'other'},{seconds:8}])assert.equal((await f.media.putPrivate({...f.input,...patch})).kind,'unresolved');
 assert.equal(f.calls.length,0);
});
test('missing private bucket safeguards fail closed',async()=>{
 for(const patch of [{public:true},{file_size_limit:null},{file_size_limit:33*1024*1024},{allowed_mime_types:['video/*']}]){const f=fixture();Object.assign(f.config,patch);assert.equal((await f.media.putPrivate(f.input)).kind,'unresolved');assert.equal(f.calls.length,0);}
});
test('cancellation during upload does not return a receipt',async()=>{
 const f=fixture();const upload=f.api.upload;f.api.upload=async(...args)=>{await upload(...args);f.state.cancelled=true};
 assert.equal((await f.media.putPrivate(f.input)).kind,'unresolved');assert.equal(f.objects.size,1);assert.equal(f.calls.length,1);
});
test('read requires current attached owner asset, no active rerender or cancellation',async()=>{
 const f=fixture();await f.media.putPrivate(f.input);const query={ownerId:'owner',jobId:'job',shot:0,assetId:f.input.assetId};
 assert.equal((await f.media.readShot(query)).kind,'unresolved');f.state.shots[0].assetId=f.input.assetId;f.state.shots[0].assetSha256=f.input.sha256;f.state.shots[0].attempt.phase='completed';
 const r=await f.media.readShot(query);assert.equal(r.kind,'read');assert.deepEqual(r.bytes,f.input.bytes);assert.equal(r.sha256,f.input.sha256);
 assert.equal((await f.media.readShot({...query,ownerId:'other'})).kind,'unresolved');
 f.state.shots[0].attempt.phase='running';assert.equal((await f.media.readShot(query)).kind,'unresolved');
 f.state.shots[0].attempt.phase='failed';assert.equal((await f.media.readShot(query)).kind,'read');
 f.state.cancelled=true;assert.equal((await f.media.readShot(query)).kind,'unresolved');
});

test('read rejects missing or mismatched durable digest and substituted bytes',async()=>{const f=fixture();await f.media.putPrivate(f.input);const q={ownerId:'owner',jobId:'job',shot:0,assetId:f.input.assetId};const shot=f.state.shots[0];shot.assetId=f.input.assetId;shot.attempt.phase='completed';assert.equal((await f.media.readShot(q)).kind,'unresolved');shot.assetSha256='0'.repeat(64);assert.equal((await f.media.readShot(q)).kind,'unresolved');shot.assetSha256=f.input.sha256;assert.equal((await f.media.readShot(q)).kind,'read');f.objects.set(`owner/job/${f.input.assetId}.mp4`,Buffer.alloc(32,8));assert.equal((await f.media.readShot(q)).kind,'unresolved');});

test('reject bucket policy changes during shot read-back and before upload',async()=>{
 for(const patch of [{public:true},{file_size_limit:16},{allowed_mime_types:['video/*']}]){
  const f=fixture(),download=f.api.download;f.api.download=async(...args)=>{const r=await download(...args);Object.assign(f.config,patch);return r;};
  assert.equal((await f.media.putPrivate(f.input)).kind,'unresolved');
  const g=fixture();assert.equal((await g.media.putPrivate(g.input)).kind,'stored');
  const s=g.state.shots[0];s.assetId=g.input.assetId;s.assetSha256=g.input.sha256;s.attempt.phase='completed';
  const read=g.api.download;g.api.download=async(...args)=>{const r=await read(...args);Object.assign(g.config,patch);return r;};
  assert.equal((await g.media.readShot({ownerId:'owner',jobId:'job',shot:0,assetId:g.input.assetId})).kind,'unresolved');
 }
 const h=fixture();h.config.file_size_limit=16;assert.equal((await h.media.putPrivate(h.input)).kind,'unresolved');assert.equal(h.calls.length,0);
});

function presentationFixture(){
 const ownerId='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222',assetId='a'.repeat(64),sha256=hash(new Uint8Array(32));
 const request={ownerId,jobId,revision:4,shot:0,assetId,sha256,sessionKey:'session',intentKey:'red-chilies',sceneKey:'beat1',role:'base'};
 const job={id:jobId,ownerId,revision:4,cancelled:false,reference:{characterId:'synthetic',version:'33333333-3333-3333-3333-333333333333',sha256:'c'.repeat(64)},shots:[{assetId,assetSha256:sha256,seconds:5,attempt:{phase:'completed'}}]};
 const f={request,job,reads:0,current:true,consented:true,approved:true};
 f.read={kind:'read',private:true,ownerId,jobId,assetId,sha256,seconds:5,mediaType:'video/mp4',bytes:new Uint8Array(32)};
 f.deps={verifiedOwnerId:ownerId,store:{get:async()=>job},media:{readShot:async()=>{f.reads++;return f.read}},authorize:async()=>f.consented,approve:async()=>f.approved,isCurrent:async()=>f.current};
 return f;
}
test("AVB1 admission: exact approved asset",async()=>{assert.equal(await (async f=>{const r=await readApprovedStoriesPresentationShot(f.deps,f.request);return r.kind==='approved-presentation-shot'&&r.intentKey===f.request.intentKey&&r.bytes!==f.read.bytes&&hash(r.bytes)===f.request.sha256&&f.reads===1})(presentationFixture()),true);});
test("AVB1 admission: wrong owner",async()=>{assert.equal(await (async f=>{f.request.ownerId='other';return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'&&f.reads===0})(presentationFixture()),true);});
test("AVB1 admission: unapproved semantic asset",async()=>{assert.equal(await (async f=>{f.approved=false;return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'&&f.reads===0})(presentationFixture()),true);});
test("AVB1 admission: stale intent",async()=>{assert.equal(await (async f=>{f.current=false;return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'&&f.reads===0})(presentationFixture()),true);});
test("AVB1 admission: old failed rerender",async()=>{assert.equal(await (async f=>{f.job.shots[0].attempt.phase='failed';return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'&&f.reads===0})(presentationFixture()),true);});
test("AVB1 admission: revoked consent during read",async()=>{assert.equal(await (async f=>{f.deps.media.readShot=async()=>{f.consented=false;return f.read};return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'})(presentationFixture()),true);});
test("AVB1 admission: red to red chilies during read",async()=>{assert.equal(await (async f=>{f.deps.media.readShot=async()=>{f.current=false;return f.read};return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'})(presentationFixture()),true);});
test("AVB1 admission: changed revision during read",async()=>{assert.equal(await (async f=>{f.deps.media.readShot=async()=>{f.job.revision++;return f.read};return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'})(presentationFixture()),true);});
test("AVB1 admission: withdrawn approval during read",async()=>{assert.equal(await (async f=>{f.deps.media.readShot=async()=>{f.approved=false;return f.read};return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'})(presentationFixture()),true);});
test("AVB1 admission: substituted digest",async()=>{assert.equal(await (async f=>{f.read.sha256='d'.repeat(64);return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'})(presentationFixture()),true);});
test("AVB1 admission: public receipt rejected",async()=>{assert.equal(await (async f=>{f.read.private=false;return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'})(presentationFixture()),true);});
test("AVB1 admission: no approval authority",async()=>{assert.equal(await (async f=>{delete f.deps.approve;return (await readApprovedStoriesPresentationShot(f.deps,f.request)).kind==='unavailable'&&f.reads===0})(presentationFixture()),true);});

test('AVB1 admission hashes actual bytes, not only the receipt metadata',async()=>{
 const f=presentationFixture();f.read.bytes[0]=99;
 assert.equal((await readApprovedStoriesPresentationShot(f.deps,f.request)).kind,'unavailable');
 assert.equal(f.reads,1);
});
test('AVB1 admission snapshots verified bytes before asynchronous reapproval',async()=>{
 const f=presentationFixture(),original=f.read.bytes;
 f.deps.approve=async()=>{if(f.reads)original.fill(99);return true};
 const r=await readApprovedStoriesPresentationShot(f.deps,f.request);
 assert.equal(r.kind,'approved-presentation-shot');
 assert.equal(hash(r.bytes),f.request.sha256);
 assert.notEqual(hash(original),f.request.sha256);
 assert.notEqual(r.bytes,original);
 original.fill(17);
 assert.equal(hash(r.bytes),f.request.sha256);
});
