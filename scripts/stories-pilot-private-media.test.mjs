import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {storiesPilotPrivateMedia} from '../lib/server/stories-pilot-private-media.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 const ownerId='owner',jobId='job',shot=0,attemptId='attempt',operation='operation',seconds=7;
 const bytes=Buffer.alloc(32,9),sha256=hash(bytes),assetId=hash(JSON.stringify([ownerId,jobId,shot,attemptId,operation]));
 const input={ownerId,jobId,shot,attemptId,operation,seconds,bytes,sha256,assetId,mediaType:'video/mp4'};
 const state={id:jobId,ownerId,cancelled:false,shots:[{seconds,assetId:null,attempt:{id:attemptId,operation,phase:'running'}}]};
 const config={id:'stories-pilot-private',public:false,file_size_limit:32*1024*1024,allowed_mime_types:['video/mp4']};
 const objects=new Map(),calls=[];
 const api={async upload(key,bytes,opts){calls.push(['upload',key,opts]);if(objects.has(key))return {error:'conflict'};objects.set(key,Buffer.from(bytes));return {data:{path:key}};},async download(key){calls.push(['download',key]);return {data:objects.has(key)?new Blob([objects.get(key)],{type:'video/mp4'}):null};}};
 const storage={async getBucket(){return {data:config}},from(id){assert.equal(id,config.id);return api}};
 const store={async get(id,owner){return id===jobId&&owner===ownerId?state:null}};
 return {input,state,config,objects,calls,api,media:storiesPilotPrivateMedia({storage,store,verifiedOwnerId:ownerId})};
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
