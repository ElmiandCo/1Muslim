// Adapted from #2199's successful disposable local HTTP test.
// Never targets a hosted project or uses production credentials.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {describeApprovedHudHudSnapshot,describeApprovedHudHudManifest,resolveApprovedHudHudScenes} from '../lib/server/hudhud-presentation-snapshot.mjs';
import {newHudHudPresentationJob} from '../lib/server/hudhud-presentation-job.mjs';
import {hudHudPresentationStore} from '../lib/server/hudhud-presentation-store.mjs';
import {renderAndStageHudHudPresentation} from '../lib/server/hudhud-presentation-private-stage.mjs';
import {runHudHudPresentationAttempt} from '../lib/server/hudhud-presentation-worker.mjs';
import {hudHudPresentationTransport} from '../lib/server/hudhud-presentation-transport.mjs';
import {readHudHudPresentationStatus,cancelHudHudPresentation,listHudHudPresentationStatuses} from '../lib/server/hudhud-presentation-status.mjs';
import {tickHudHudPresentationQueue} from '../lib/server/hudhud-presentation-queue.mjs';
import {issuePrivateMediaLink,listPrivateMedia} from '../lib/server/hudhud-private-media-sign.mjs';
const cfg=JSON.parse(readFileSync(process.argv[2],'utf8'));
const api=cfg.API_URL;
assert.match(api,/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const anon=cfg.ANON_KEY, service=cfg.SERVICE_ROLE_KEY;
assert.ok(anon&&service);
async function req(path,token,method='GET',body,extra={}){
 const headers={apikey:token===service?service:anon,Authorization:'Bearer '+token,...extra};
 if(body!==undefined&&!Buffer.isBuffer(body)){headers['Content-Type']='application/json';body=JSON.stringify(body);}
 const response=await fetch(api+path,{method,headers,body,redirect:'error',signal:AbortSignal.timeout(20000)});
 const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
 return {ok:response.ok,status:response.status,data};
}
function pass(r,label){assert.ok(r.ok,label+' HTTP '+r.status);return r.data;}
function denied(r,label){assert.ok(!r.ok&&r.status>=400&&r.status<500,label+' expected client denial, HTTP '+r.status);}
async function user(label){
 const email=label+'@example.test',password=randomUUID()+'Aa1!';
 const created=pass(await req('/auth/v1/admin/users',service,'POST',{email,password,email_confirm:true}),'create local user');
 const signed=pass(await req('/auth/v1/token?grant_type=password',anon,'POST',{email,password}),'sign in local user');
 assert.equal(signed.user.id,created.id);
 return {id:created.id,token:signed.access_token};
}
const a=await user('collection-a'), b=await user('collection-b');
const bucket='hudhud-private-collections', table='/rest/v1/hudhud_private_collection_items';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN9sAAAAASUVORK5CYII=','base64');
const key=u=>{const id=randomUUID();return {id,owner_id:u.id,media_type:'image/png',object_path:u.id+'/'+id+'.png',byte_count:png.length};};
const upload=(token,row)=>req('/storage/v1/object/'+bucket+'/'+row.object_path,token,'POST',png,{'Content-Type':'image/png','x-upsert':'false'});
const sign=(token,row,expiresIn=60)=>req('/storage/v1/object/sign/'+bucket+'/'+row.object_path,token,'POST',{expiresIn});
const deps={
 verifyUser:async token=>{const res=await req('/auth/v1/user',token);return res.ok?res.data:null;},
 findActiveItem:async (owner,id)=>{const rows=pass(await req(table+'?select=id,owner_id,media_type,object_path,deleted_at&id=eq.'+id+'&owner_id=eq.'+owner+'&deleted_at=is.null',service),'trusted owner lookup');return rows.length===1?rows[0]:null;},
 signObject:async (b,path,ttl)=>{assert.equal(b,bucket);assert.equal(ttl,60);const signed=pass(await sign(service,{object_path:path},ttl),'server-only signing');return signed.signedURL??signed.signedUrl;}
};
const issue=(token,row)=>issuePrivateMediaLink({accessToken:token,itemId:row.id,expiresIn:31536000},deps);
let expiringUrl;
const download=(token,row)=>req('/storage/v1/object/authenticated/'+bucket+'/'+row.object_path,token);
const seed=async row=>{pass(await upload(service,row),'service private upload');pass(await req(table,service,'POST',row,{Prefer:'return=minimal'}),'service metadata');};
const one=key(a),two=key(b),orphan=key(a),spoof=key(b),direct=key(a);
await seed(one);await seed(two);pass(await upload(service,orphan),'unlinked private artifact');
for(const [owner,row,other,otherRow] of [[a,one,b,two],[b,two,a,one]]){
 assert.deepEqual(pass(await req(table+'?select=id',owner.token),'owner rows'),[{id:row.id}]);
 denied(await download(owner.token,row),'owner direct download denied');
 denied(await sign(owner.token,row,31536000),'owner arbitrary expiry denied');
 denied(await sign(owner.token,row),'owner direct signing denied');
 assert.equal(await issue(other.token,row),null,'cross-account server signing denied');
 assert.equal(await issue(anon,row),null,'anonymous server signing denied');
 const signed=await issue(owner.token,row);
 assert.equal(signed.expiresIn,60);
 const rawUrl=signed.signedUrl;
 assert.equal(typeof rawUrl,'string');
 const signedUrl=new URL(rawUrl.startsWith('/object/')?'/storage/v1'+rawUrl:rawUrl,api);
 assert.equal(signedUrl.origin,api);
 assert.equal(signedUrl.pathname,'/storage/v1/object/sign/'+bucket+'/'+row.object_path);
 const bearerRead=await fetch(signedUrl,{redirect:'error',signal:AbortSignal.timeout(20000)});
 assert.ok(bearerRead.ok,'signed URL bytes are accessible before expiry');
 assert.deepEqual(Buffer.from(await bearerRead.arrayBuffer()),png);
 expiringUrl=signedUrl;
 const jwt= signedUrl.searchParams.get('token');assert.ok(jwt);
 const claims=JSON.parse(Buffer.from(jwt.split('.')[1],'base64url').toString('utf8'));
 assert.ok(claims.exp>=Math.floor(Date.now()/1000)&&claims.exp<=Math.floor(Date.now()/1000)+65,'actual signed token has short expiry');
 denied(await download(other.token,row),'cross-account download');
 denied(await sign(other.token,row),'cross-account sign');
 denied(await download(anon,row),'anonymous download');
 denied(await sign(anon,row),'anonymous sign');
 denied(await req('/storage/v1/object/public/'+bucket+'/'+row.object_path,anon),'public URL');
 const listed=pass(await req('/storage/v1/object/list/'+bucket,owner.token,'POST',{prefix:other.id,limit:100}),'cross-account list');
 assert.deepEqual(listed,[]);
 denied(await req(table,owner.token,'POST',key(other)),'client inserts other owner metadata');
 denied(await req(table,owner.token,'POST',key(owner)),'client inserts own metadata');
 const ownList=pass(await req('/storage/v1/object/list/'+bucket,owner.token,'POST',{prefix:owner.id,limit:100}),'owner list');
 assert.deepEqual(ownList,[],'direct owner storage listing denied');
 const deletion=await req('/storage/v1/object/'+bucket,other.token,'DELETE',{prefixes:[row.object_path]});
 assert.ok(deletion.status<500,'delete endpoint did not fail server-side');
 pass(await download(service,row),'cross-account deletion did not remove object');
 denied(await req(table+'?id=eq.'+row.id,owner.token,'PATCH',{deleted_at:new Date().toISOString()}),'client metadata mutation');
}
const anonymousRows=await req(table+'?select=id',anon);assert.ok((!anonymousRows.ok&&anonymousRows.status>=400&&anonymousRows.status<500)||Array.isArray(anonymousRows.data)&&anonymousRows.data.length===0);
denied(await upload(a.token,spoof),'spoofed owner path');
denied(await upload(a.token,direct),'direct owner upload');
denied(await upload(anon,key(a)),'anonymous upload');
denied(await sign(a.token,orphan),'unlinked artifact sign');
denied(await download(a.token,orphan),'unlinked artifact download');
assert.equal(await issue(a.token,orphan),null,'unlinked item cannot be signed by server');
pass(await req(table+'?id=eq.'+one.id,service,'PATCH',{deleted_at:new Date().toISOString()}),'service soft delete');
denied(await sign(a.token,one),'deleted artifact sign');
denied(await download(a.token,one),'deleted artifact download');
assert.equal(await issue(a.token,one),null,'deleted item cannot receive new server URL');
assert.ok(await issue(b.token,two),'other account unaffected');
// Execute the actual compositor and private staging adapter against local
// Storage and the review-only durable DB job store, through actual local HTTP.
const ffmpeg='/usr/bin/ffmpeg',ffprobe='/usr/bin/ffprobe';
const pcm=Buffer.alloc(48000);for(let i=0;i<24000;i++)pcm.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*440*i/24000)),i*2);
const scenes=[{pcm,narrationEvidenceId:'fixture_voice',slides:[{png,frames:24,visualEvidenceId:'fixture_visual'}]}];
const jobId=randomUUID(),attemptId=randomUUID();
const q=newHudHudPresentationJob({id:jobId,ownerId:a.id,format:'story',...describeApprovedHudHudSnapshot('story',scenes)});
const rpc=(token,name,args)=>req('/rest/v1/rpc/'+name,token,'POST',args);
const jobsTable='/rest/v1/hudhud_presentation_jobs';
// Disposable synthetic fixtures only. Real admission must establish rights for
// every immutable source before authorizing the exact snapshot.
const fixtureRightsPath=j=>jobsTable+'?id=eq.'+j.id+'&owner_id=eq.'+j.ownerId+'&snapshot_sha256=eq.'+j.snapshotSha256;
const authorizeFixture=async j=>{
 const rows=pass(await req(fixtureRightsPath(j)+'&source_authorized_at=is.null&source_revoked_at=is.null',service,'PATCH',{source_authorized_at:new Date().toISOString()},{Prefer:'return=representation'}),'authorize synthetic fixture');
 assert.equal(rows.length,1);
};
const revokeFixture=async j=>{
 const rows=pass(await req(fixtureRightsPath(j)+'&source_revoked_at=is.null',service,'PATCH',{source_revoked_at:new Date().toISOString()},{Prefer:'return=representation'}),'revoke synthetic fixture');
 assert.equal(rows.length,1);
};
const transport=hudHudPresentationTransport({supabaseUrl:api,serviceRoleKey:service,verifiedOwnerId:a.id,allowLocal:true});
const otherTransport=hudHudPresentationTransport({supabaseUrl:api,serviceRoleKey:service,verifiedOwnerId:b.id,allowLocal:true});
const store=hudHudPresentationStore({db:transport.db,verifiedOwnerId:a.id});
const otherStore=hudHudPresentationStore({db:otherTransport.db,verifiedOwnerId:b.id});
const jobArgs={p_owner:a.id,p_job:jobId,p_snapshot:q.snapshotSha256,p_format:q.format,p_frames:q.frames};
const readArgs={p_owner:a.id,p_job:jobId,p_active:false};
const transitionArgs={p_owner:a.id,p_job:jobId,p_revision:0,p_kind:'claim',p_attempt:attemptId};
for(const token of [a.token,b.token,anon]){
 denied(await rpc(token,'hudhud_presentation_create',jobArgs),'client direct job creation');
 denied(await rpc(token,'hudhud_presentation_read',readArgs),'client direct private job read');
 denied(await rpc(token,'hudhud_presentation_transition',transitionArgs),'client direct worker transition');
 denied(await req('/rest/v1/hudhud_presentation_jobs?select=id',token),'client direct private job table');
}
const statusFor=(token,id)=>readHudHudPresentationStatus({accessToken:token,jobId:id},{
 verifyUser:deps.verifyUser,
 readJob:async(owner,job)=>pass(await rpc(service,'hudhud_presentation_read',{p_owner:owner,p_job:job,p_active:false}),'trusted status read'),
 findActiveItem:async(owner,id)=>{const rows=pass(await req(table+'?select=id,owner_id,media_type,object_path,byte_count,deleted_at&id=eq.'+id+'&owner_id=eq.'+owner+'&deleted_at=is.null',service),'trusted active status item');return rows.length===1?rows[0]:null;}
});
assert.equal((await store.create(q)).stage,'queued');
assert.deepEqual(await statusFor(a.token,jobId),{kind:'status',status:{id:jobId,stage:'queued',format:'story',revision:0,percent:null}});
assert.equal((await statusFor(b.token,jobId)).kind,'not-found');
assert.equal((await statusFor(anon,jobId)).kind,'unauthorized');
assert.equal((await store.create(q)).revision,0,'exact idempotent creation');
assert.equal(await store.create({...q,snapshotSha256:'0'.repeat(64)}),null,'changed snapshot cannot replace job');
assert.equal(await otherStore.read(jobId),null,'another owner cannot read job even through service adapter');
assert.equal(await store.create({...q,id:randomUUID()}),null,'one active job per owner');
const claim={jobId,ownerId:a.id,attemptId,expectedRevision:0,kind:'claim'};
assert.deepEqual(await store.transition(claim),{ok:false,reason:'source-not-authorized'},'unapproved job cannot claim');
assert.equal(pass(await rpc(service,'hudhud_presentation_next_candidate',{}),'unapproved queue'),null);
await authorizeFixture(q);
const claims=await Promise.all([store.transition(claim),store.transition(claim)]);
assert.equal(claims.filter(x=>x.ok).length,1,'exactly one claimant');
let job=await store.read(jobId,true);
assert.equal(job.stage,'rendering');assert.equal(job.revision,1);
const renewed=await store.transition({...claim,kind:'renew',expectedRevision:job.revision});
assert.equal(renewed.ok,true);job=renewed.job;
assert.equal(job.leaseExpiresAtMs-job.leaseIssuedAtMs,90000);
const localStorage=transport.storage;
const staged=await renderAndStageHudHudPresentation({job,scenes,ffmpeg,ffprobe,storage:localStorage,
 readCurrent:async binding=>store.read(binding.id,true),
 markRendered:async event=>{const next=await store.transition(event);if(next.ok)job=next.job;return next;}
});
assert.equal(staged.kind,'verified-unlinked');assert.equal(job.stage,'verifying');
assert.equal(await issue(a.token,staged.item),null,'unlinked staged MP4 cannot be signed');
denied(await download(a.token,staged.item),'unlinked MP4 owner direct read');
denied(await download(b.token,staged.item),'unlinked MP4 other direct read');
denied(await download(anon,staged.item),'unlinked MP4 anonymous direct read');
// Actual atomic publisher. No direct service metadata insertion.
const readyEvent={jobId,ownerId:a.id,attemptId,expectedRevision:staged.revision,kind:'verified-storage',receipt:staged.receipt};
// Simulate loss of approval with a trusted disposable fixture write after rendering.
pass(await req(fixtureRightsPath(q),service,'PATCH',{source_authorized_at:null}),'remove synthetic approval');
assert.deepEqual(await store.transition(readyEvent),{ok:false,reason:'source-not-authorized'},'valid receipt alone does not authorize publication');
for(const token of [a.token,b.token,anon])denied(await req(fixtureRightsPath(q),token,'PATCH',{source_authorized_at:new Date().toISOString()}),'client cannot self-authorize source rights');
assert.equal(await issue(a.token,staged.item),null,'missing rights cannot publish');
await authorizeFixture(q);
assert.equal((await store.transition({...readyEvent,expectedRevision:staged.revision-1})).ok,false,'stale revision cannot attach');
assert.equal((await store.transition({...readyEvent,receipt:{...staged.receipt,sha256:'0'.repeat(64)}})).ok,false,'forged hash cannot attach');
assert.equal((await store.transition({...readyEvent,receipt:{...staged.receipt,ownerId:b.id}})).ok,false,'other owner receipt cannot attach');
assert.equal(await issue(a.token,staged.item),null,'rejected transactions do not publish item');
const published=await Promise.all([store.transition(readyEvent),store.transition(readyEvent)]);
assert.equal(published.filter(x=>x.ok).length,1,'atomic attach can win only once');
const durable=await store.read(jobId);
assert.deepEqual(await statusFor(a.token,jobId),{kind:'status',status:{id:jobId,stage:'ready',format:'story',revision:durable.revision,percent:100,itemId:staged.item.id}});
assert.equal((await statusFor(b.token,jobId)).kind,'not-found');
assert.equal(durable.stage,'ready');assert.equal(durable.itemId,staged.item.id);assert.equal(durable.artifact.sha256,staged.receipt.sha256);
assert.equal(await store.read(jobId,true),null,'terminal job has no active lease');
assert.equal(await otherStore.read(jobId),null);
const attached=pass(await req(table+'?id=eq.'+staged.item.id+'&select=id,owner_id,byte_count',service),'atomic metadata');
assert.deepEqual(attached,[{id:staged.item.id,owner_id:a.id,byte_count:staged.item.byte_count}]);
console.log('PASS durable DB claim, renewal, stale/forged receipt denial, concurrent atomic job + item attach and owner isolation.');
assert.ok(await issue(a.token,staged.item),'owner can sign attached MP4');
assert.equal(await issue(b.token,staged.item),null,'other owner cannot sign attached MP4');
assert.equal(await issue(anon,staged.item),null,'anon cannot sign attached MP4');
denied(await sign(a.token,staged.item,31536000),'MP4 arbitrary owner TTL');
denied(await req('/storage/v1/object/public/'+bucket+'/'+staged.item.object_path,anon),'MP4 public URL');
pass(await req(table+'?id=eq.'+staged.item.id,service,'PATCH',{deleted_at:new Date().toISOString()}),'soft delete MP4');
assert.equal(await issue(a.token,staged.item),null,'deleted MP4 cannot be signed');
assert.deepEqual(await statusFor(a.token,jobId),{kind:'status',status:{id:jobId,stage:'unavailable',format:'story',revision:durable.revision,percent:null}});
console.log('PASS owner-scoped durable job status, no fabricated percentage, verified ready item only, deleted item unavailable, cross-account/anon denial.');
const cancelQ={...q,id:randomUUID()};
assert.equal((await store.create(cancelQ)).stage,'queued');
await authorizeFixture(cancelQ);
const cancelClaim={jobId:cancelQ.id,ownerId:a.id,attemptId:randomUUID(),expectedRevision:0,kind:'claim'};
assert.equal((await store.transition(cancelClaim)).ok,true);
const cancelFor=(token,id)=>cancelHudHudPresentation({accessToken:token,jobId:id},{
 verifyUser:deps.verifyUser,
 readJob:async(owner,job)=>pass(await rpc(service,'hudhud_presentation_read',{p_owner:owner,p_job:job,p_active:false}),'trusted cancel read'),
 cancelJob:async(owner,job,revision)=>pass(await rpc(service,'hudhud_presentation_transition',{p_owner:owner,p_job:job,p_revision:revision,p_kind:'cancel'}),'trusted cancel transition')
});
assert.equal((await cancelFor(b.token,cancelQ.id)).kind,'not-found');
assert.equal((await cancelFor(anon,cancelQ.id)).kind,'unauthorized');
assert.equal((await store.read(cancelQ.id)).stage,'rendering');
assert.deepEqual(await cancelFor(a.token,cancelQ.id),{kind:'status',status:{id:cancelQ.id,stage:'cancelled',format:'story',revision:2,percent:null}});
assert.deepEqual(await cancelFor(a.token,cancelQ.id),{kind:'status',status:{id:cancelQ.id,stage:'cancelled',format:'story',revision:2,percent:null}});
assert.equal((await cancelFor(a.token,jobId)).kind,'conflict','ready publication cannot be cancelled or deleted');
console.log('PASS authenticated cancellation, owner isolation, repeat idempotence and completed job protection.');
assert.equal((await store.transition({...cancelClaim,kind:'rendered',expectedRevision:2,snapshotSha256:q.snapshotSha256,outputSha256:staged.receipt.sha256})).ok,false);
assert.equal((await store.read(cancelQ.id)).stage,'cancelled');
// Execute one complete bounded worker attempt against the same real SQL and Storage.
const workerQ={...q,id:randomUUID()};
assert.equal((await store.create(workerQ)).stage,'queued');
// Disposable-only source fixture: real private local Storage, not a hosted
// source schema or production rights/admission adapter. Seed once, then create
// fresh resolver adapters that never return the original in-memory scene array.
const sourceBucket='hudhud-test-approved-sources';
pass(await req('/storage/v1/bucket',service,'POST',{id:sourceBucket,name:sourceBucket,public:false}),'create disposable source bucket');
const sourcePath=(scope,name)=>[scope.ownerId,scope.jobId??scope.id,scope.snapshotSha256,name].join('/');
const sourceUrl=(scope,name)=>'/storage/v1/object/authenticated/'+sourceBucket+'/'+sourcePath(scope,name);
const putSource=async(scope,name,bytes)=>pass(await req('/storage/v1/object/'+sourceBucket+'/'+sourcePath(scope,name),service,'POST',bytes,{'Content-Type':'application/octet-stream','x-upsert':'false'}),'seed disposable source');
const seedApprovedFixture=async job=>{
 const approved=describeApprovedHudHudManifest(job.format,scenes);
 assert.equal(approved.snapshotSha256,job.snapshotSha256);
 assert.equal(approved.frames,job.frames);
 await putSource(job,'manifest.json',Buffer.from(JSON.stringify(approved.manifest)));
 await putSource(job,'fixture_voice.pcm',pcm);
 await putSource(job,'fixture_visual.png',png);
 await authorizeFixture(job);
};
await seedApprovedFixture(workerQ);
for(const token of [a.token,b.token,anon]){
 denied(await req(sourceUrl(workerQ,'manifest.json'),token),'direct source manifest read');
 denied(await req(sourceUrl(workerQ,'fixture_voice.pcm'),token),'direct source narration read');
 denied(await req(sourceUrl(workerQ,'fixture_visual.png'),token),'direct source visual read');
 denied(await req('/storage/v1/object/sign/'+sourceBucket+'/'+sourcePath(workerQ,'fixture_visual.png'),token,'POST',{expiresIn:60}),'direct source signing');
 const objectRoute='/storage/v1/object/'+sourceBucket+'/';
 const newPath=sourcePath(workerQ,'client-'+randomUUID()+'.bin');
 const manifestPath=sourcePath(workerQ,'manifest.json');
 const mutationHeaders={'Content-Type':'application/octet-stream','x-upsert':'false'};
 denied(await req(objectRoute+newPath,token,'POST',Buffer.from('unauthorized'),mutationHeaders),'direct source insert');
 denied(await req(objectRoute+manifestPath,token,'PUT',Buffer.from('unauthorized'),mutationHeaders),'direct source update');
 denied(await req(objectRoute+manifestPath,token,'POST',Buffer.from('unauthorized'),{...mutationHeaders,'x-upsert':'true'}),'direct source upsert');
 const deletion=await req('/storage/v1/object/'+sourceBucket,token,'DELETE',{prefixes:[manifestPath]});
 assert.ok(deletion.status<500,'source deletion endpoint did not fail server-side');
 // Storage can return success with zero visible rows. Prove the bytes survive.
 const original=Buffer.from(JSON.stringify(describeApprovedHudHudManifest(workerQ.format,scenes).manifest));
 const remaining=await fetch(api+sourceUrl(workerQ,'manifest.json'),{headers:{apikey:service,Authorization:'Bearer '+service},redirect:'error',signal:AbortSignal.timeout(20000)});
 assert.ok(remaining.ok,'client mutation did not remove source');
 assert.deepEqual(Buffer.from(await remaining.arrayBuffer()),original,'client mutation did not alter source');
 const listed=pass(await req('/storage/v1/object/list/'+sourceBucket,token,'POST',{prefix:sourcePath(workerQ,'').slice(0,-1),limit:100}),'client source list');
 assert.deepEqual(listed,[],'client source listing reveals no evidence');
}
denied(await req('/storage/v1/object/public/'+sourceBucket+'/'+sourcePath(workerQ,'fixture_visual.png'),anon),'public source read');
const sourceReads=[];
function freshFixtureResolver(){
 const ownerStores=new Map([[a.id,hudHudPresentationStore({db:hudHudPresentationTransport({supabaseUrl:api,serviceRoleKey:service,verifiedOwnerId:a.id,allowLocal:true}).db,verifiedOwnerId:a.id})],
  [b.id,hudHudPresentationStore({db:hudHudPresentationTransport({supabaseUrl:api,serviceRoleKey:service,verifiedOwnerId:b.id,allowLocal:true}).db,verifiedOwnerId:b.id})]]);
 const check=async scope=>{
  if(scope.signal?.aborted)return false;
  const ownerStore=ownerStores.get(scope.ownerId);
  if(!ownerStore)return false;
  const row=await ownerStore.read(scope.jobId,true);
  return !scope.signal?.aborted&&row?.ownerId===scope.ownerId&&row?.id===scope.jobId&&row?.attemptId===scope.attemptId&&row?.snapshotSha256===scope.snapshotSha256;
 };
 const read=async(scope,name,maxBytes)=>{
  if(!await check(scope))return null;
  sourceReads.push({ownerId:scope.ownerId,jobId:scope.jobId,attemptId:scope.attemptId,name});
  const signal=AbortSignal.any([scope.signal??new AbortController().signal,AbortSignal.timeout(20000)]);
  const response=await fetch(api+sourceUrl(scope,name),{headers:{apikey:service,Authorization:'Bearer '+service},redirect:'error',signal});
  if(!response.ok||!response.body){await response.body?.cancel();return null;}
  const reader=response.body.getReader(),chunks=[];
  let total=0;
  try{
   while(true){
    const {done,value}=await reader.read();
    if(done)break;
    total+=value.byteLength;
    if(total>maxBytes){await reader.cancel();return null;}
    chunks.push(Buffer.from(value));
   }
   return await check(scope)?Buffer.concat(chunks,total):null;
  }finally{reader.releaseLock();}
 };
 return binding=>resolveApprovedHudHudScenes(binding,{
  readManifest:async scope=>{const bytes=await read(scope,'manifest.json',128*1024);return bytes?JSON.parse(bytes.toString('utf8')):null;},
  // These are explicit disposable fixture evidence IDs, NOT a real rights catalog.
  readApprovedEvidence:async scope=>{
   const name=scope.evidenceId==='fixture_voice'&&scope.kind==='pcm'?'fixture_voice.pcm':
    scope.evidenceId==='fixture_visual'&&scope.kind==='png'?'fixture_visual.png':null;
   return name?read(scope,name,scope.maxBytes):null;
  }
 });
}
const fixtureContext={ownerId:a.id,jobId:workerQ.id,attemptId:randomUUID(),snapshotSha256:workerQ.snapshotSha256,format:workerQ.format,frames:workerQ.frames,signal:new AbortController().signal};
await assert.rejects(freshFixtureResolver()({...fixtureContext,ownerId:b.id}),/approved-presentation-source-unavailable/);
assert.equal(sourceReads.length,0,'valid foreign account cannot read manifest or media through scoped adapter');
await assert.rejects(freshFixtureResolver()({...fixtureContext,jobId}),/approved-presentation-source-unavailable/);
assert.equal(sourceReads.length,0,'same digest and owner but different job cannot read manifest or evidence');
await assert.rejects(freshFixtureResolver()(fixtureContext),/approved-presentation-source-unavailable/);
assert.equal(sourceReads.length,0,'queued job cannot read source bytes before an authorized lease');
sourceReads.length=0;
const workerOptions={store,verifiedOwnerId:a.id,jobId:workerQ.id,storage:localStorage,ffmpeg,ffprobe,
 resolveApprovedScenes:async binding=>{
  const before=sourceReads.length;
  await assert.rejects(freshFixtureResolver()({...binding,attemptId:randomUUID()}),/approved-presentation-source-unavailable/);
  assert.equal(sourceReads.length,before,'foreign attempt cannot read any source bytes under a valid active lease');
  return freshFixtureResolver()(binding);
 }};
const workerResults=await Promise.all([runHudHudPresentationAttempt(workerOptions),runHudHudPresentationAttempt(workerOptions)]);
assert.equal(workerResults.filter(x=>x.kind==='ready').length,1,'one complete worker wins');
assert.deepEqual(sourceReads.map(x=>x.name),['manifest.json','fixture_voice.pcm','fixture_visual.png'],'one worker recovered persisted manifest and evidence');
assert.ok(sourceReads.every(x=>x.ownerId===a.id&&x.jobId===workerQ.id));
console.log('PASS worker recovers immutable source from disposable private Storage, exact valid owner/job scope, no direct client access or foreign evidence reads.');
const workerReady=await store.read(workerQ.id);
assert.equal(workerReady.stage,'ready');assert.equal(workerReady.artifact.mediaType,'video/mp4');
assert.ok(sourceReads.every(x=>x.attemptId===workerReady.itemId),'every source read bound to the winning attempt');
const readsBeforeTerminal=sourceReads.length;
await assert.rejects(freshFixtureResolver()({...fixtureContext,attemptId:workerReady.itemId}),/approved-presentation-source-unavailable/);
assert.equal(sourceReads.length,readsBeforeTerminal,'terminal attempt cannot read source bytes');
assert.ok(await issue(a.token,{id:workerReady.itemId}));
assert.equal(await issue(b.token,{id:workerReady.itemId}),null);
assert.equal(await issue(anon,{id:workerReady.itemId}),null);
assert.equal((await runHudHudPresentationAttempt(workerOptions)).kind,'unresolved','terminal job not rendered twice');
assert.equal((await runHudHudPresentationAttempt({...workerOptions,store:otherStore,verifiedOwnerId:b.id})).kind,'unresolved','other owner cannot claim');
console.log('PASS actual bounded worker claim, render, verify, atomic private publish, duplicate and cross-owner denial.');
// Revoke after the actual render but before private publication. The worker
// must not be able to publish a verified artifact under its old approval.
const revokedQ={...q,id:randomUUID()};
assert.equal((await store.create(revokedQ)).stage,'queued');
await seedApprovedFixture(revokedQ);
let blockedReceipt;
const revokingStore={...store,transition:async event=>{
 if(event.kind==='verified-storage'){
  await revokeFixture(revokedQ);
  const result=await store.transition(event);
  assert.deepEqual(result,{ok:false,reason:'source-not-authorized'});
  blockedReceipt=event.receipt;
  return result;
 }
 return store.transition(event);
}};
assert.equal((await runHudHudPresentationAttempt({...workerOptions,jobId:revokedQ.id,store:revokingStore})).kind,'unresolved');
assert.ok(blockedReceipt,'actual verified receipt reached revoked publication gate');
const revokedRow=await store.read(revokedQ.id);
assert.equal(revokedRow.stage,'verifying');assert.equal(revokedRow.itemId,null);
assert.equal((await statusFor(a.token,revokedQ.id)).status.percent,null);
const revokedItem={id:blockedReceipt.attemptId,object_path:a.id+'/'+blockedReceipt.attemptId+'.mp4'};
assert.equal(await issue(a.token,revokedItem),null);assert.equal(await issue(b.token,revokedItem),null);assert.equal(await issue(anon,revokedItem),null);
assert.deepEqual(pass(await req(table+'?id=eq.'+revokedItem.id+'&select=id',service),'revoked item metadata'),[]);
denied(await download(a.token,revokedItem),'revoked output direct read');
// A revoked active job cannot renew or read active evidence; its old lease must
// end before terminal settlement, which never invokes the compositor.
assert.equal(await store.read(revokedQ.id,true),null);
assert.deepEqual(await store.transition({jobId:revokedQ.id,ownerId:a.id,expectedRevision:revokedRow.revision,attemptId:revokedRow.attemptId,kind:'renew'}),{ok:false,reason:'source-not-authorized'});
const laterQ={...q,id:randomUUID(),ownerId:b.id};
assert.equal((await otherStore.create(laterQ)).stage,'queued');await authorizeFixture(laterQ);
assert.deepEqual(pass(await rpc(service,'hudhud_presentation_next_candidate',{}),'skip revoked active lease'),{id:laterQ.id,ownerId:b.id,action:'render'});
const revokedPast=Date.now()-120000;
pass(await req(fixtureRightsPath(revokedQ),service,'PATCH',{lease_issued_at_ms:revokedPast,lease_expires_at_ms:revokedPast+90000}),'expire revoked fixture lease');
assert.deepEqual(pass(await rpc(service,'hudhud_presentation_next_candidate',{}),'oldest revoked candidate'),{id:revokedQ.id,ownerId:a.id,action:'settle-revoked'});
assert.deepEqual(await store.transition({jobId:revokedQ.id,ownerId:a.id,expectedRevision:revokedRow.revision,attemptId:randomUUID(),kind:'claim'}),{ok:false,reason:'source-not-authorized'});
assert.deepEqual(await tickHudHudPresentationQueue({selectCandidate:async()=>pass(await rpc(service,'hudhud_presentation_next_candidate',{}),'revoked candidate'),transportForOwner:async owner=>{assert.equal(owner,a.id);return transport;},resolveApprovedScenes:async()=>{assert.fail('revoked job must never read sources');},ffmpeg,ffprobe}),{kind:'revoked',jobId:revokedQ.id});
const settledRevoked=await store.read(revokedQ.id);
assert.equal(settledRevoked.stage,'failed');assert.deepEqual(settledRevoked.attemptHistory,revokedRow.attemptHistory);
assert.deepEqual(pass(await rpc(service,'hudhud_presentation_next_candidate',{}),'later candidate unblocked'),{id:laterQ.id,ownerId:b.id,action:'render'});
assert.equal((await otherStore.transition({jobId:laterQ.id,ownerId:b.id,expectedRevision:0,kind:'cancel'})).ok,true);
// Fixture-only cleanup after definitive terminal settlement and no attached item.
// Production orphan cleanup requires its own reviewed durable reconciliation.
pass(await req('/storage/v1/object/'+bucket,service,'DELETE',{prefixes:[revokedItem.object_path]}),'remove revoked disposable orphan');
denied(await download(service,revokedItem),'revoked disposable orphan removed');
console.log('PASS missing/revoked snapshot authorization blocks verified publication, no ready item or client URL, disposable orphan removed after terminal settlement; no retries consumed or later jobs starved.');
const activeQ={...q,id:randomUUID()};assert.equal((await store.create(activeQ)).stage,'queued');
await seedApprovedFixture(activeQ);
const otherQ={...q,id:randomUUID(),ownerId:b.id};assert.equal((await otherStore.create(otherQ)).stage,'queued');await authorizeFixture(otherQ);
for(const token of [a.token,b.token,anon])denied(await rpc(token,'hudhud_presentation_list_ids',{p_owner:a.id}),'direct job list RPC');
const listFor=token=>listHudHudPresentationStatuses({accessToken:token},{verifyUser:deps.verifyUser,
 listJobIds:async owner=>pass(await rpc(service,'hudhud_presentation_list_ids',{p_owner:owner}),'trusted job list'),
 readJob:async(owner,id)=>pass(await rpc(service,'hudhud_presentation_read',{p_owner:owner,p_job:id,p_active:false}),'trusted list status'),
 findActiveItem:async(owner,id)=>{const rows=pass(await req(table+'?select=id,owner_id,media_type,object_path,byte_count,deleted_at&id=eq.'+id+'&owner_id=eq.'+owner+'&deleted_at=is.null',service),'trusted list item');return rows.length===1?rows[0]:null;}
});
const discovered=await listFor(a.token);assert.equal(discovered.kind,'list');assert.equal(discovered.jobs[0].id,activeQ.id);
assert.equal(discovered.jobs.find(j=>j.id===workerQ.id).percent,100);assert.equal(discovered.jobs.find(j=>j.id===jobId).stage,'unavailable');
assert.ok(!discovered.jobs.some(j=>j.id===otherQ.id));
assert.deepEqual((await listFor(b.token)).jobs.map(j=>j.id),[otherQ.id,laterQ.id]);assert.equal((await listFor(anon)).kind,'unauthorized');
console.log('PASS owner-scoped discovery, active-first ordering, verified readiness, deleted media and direct RPC denial.');


const nextCandidate=()=>rpc(service,'hudhud_presentation_next_candidate',{});
const queueDeps={selectCandidate:async()=>pass(await nextCandidate(),'trusted candidate'),
 transportForOwner:async owner=>{assert.ok([a.id,b.id].includes(owner));return owner===a.id?transport:otherTransport;},
 ffmpeg,ffprobe,resolveApprovedScenes:freshFixtureResolver()};
for(const token of [a.token,b.token,anon])denied(await rpc(token,'hudhud_presentation_next_candidate',{}),'direct scheduler RPC');
assert.deepEqual(pass(await nextCandidate(),'first candidate'),{id:activeQ.id,ownerId:a.id,action:'render'});
assert.equal((await tickHudHudPresentationQueue(queueDeps)).kind,'ready');
assert.equal((await store.read(activeQ.id)).stage,'ready');
assert.deepEqual(pass(await nextCandidate(),'other queued candidate'),{id:otherQ.id,ownerId:b.id,action:'render'});
for(let attempt=0;attempt<3;attempt++){
 const before=await otherStore.read(otherQ.id);
 assert.equal((await otherStore.transition({jobId:otherQ.id,ownerId:b.id,expectedRevision:before.revision,attemptId:randomUUID(),kind:'claim'})).ok,true);
 assert.equal(pass(await nextCandidate(),'active lease excluded'),null);
 // Disposable fixture only; preserve the lease duration constraint.
 const past=Date.now()-120000;
 pass(await req('/rest/v1/hudhud_presentation_jobs?id=eq.'+otherQ.id,service,'PATCH',{lease_issued_at_ms:past,lease_expires_at_ms:past+90000}),'expire local fixture');
 assert.deepEqual(pass(await nextCandidate(),'expired candidate'),{id:otherQ.id,ownerId:b.id,action:attempt===2?'expire':'render'});
}
assert.deepEqual(await tickHudHudPresentationQueue(queueDeps),{kind:'expired',jobId:otherQ.id});
assert.equal((await otherStore.read(otherQ.id)).stage,'failed');
assert.deepEqual(await tickHudHudPresentationQueue(queueDeps),{kind:'idle'});
console.log('PASS trusted one-candidate scheduler tick, actual worker dispatch, active lease exclusion, retry exhaustion and direct RPC denial.');

// JPEG is the third allowed type; exercise the same owner isolation with actual bytes.
const jpeg=execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','color=green:s=64x64','-frames:v','1','-threads','1','-c:v','mjpeg','-f','image2pipe','pipe:1']);
const jpegId=randomUUID(),jpg={id:jpegId,owner_id:b.id,media_type:'image/jpeg',object_path:b.id+'/'+jpegId+'.jpg',byte_count:jpeg.length};
pass(await req('/storage/v1/object/'+bucket+'/'+jpg.object_path,service,'POST',jpeg,{'Content-Type':'image/jpeg','x-upsert':'false'}),'service JPEG upload');
pass(await req(table,service,'POST',jpg,{Prefer:'return=minimal'}),'service JPEG metadata');
assert.ok(await issue(b.token,jpg));assert.equal(await issue(a.token,jpg),null);assert.equal(await issue(anon,jpg),null);
denied(await download(b.token,jpg),'JPEG direct owner read');denied(await download(a.token,jpg),'JPEG direct other read');denied(await download(anon,jpg),'JPEG direct anon read');denied(await sign(b.token,jpg,31536000),'JPEG arbitrary TTL');
denied(await req('/storage/v1/object/public/'+bucket+'/'+jpg.object_path,anon),'JPEG public URL');
console.log('PASS actual rendered MP4 private upload/readback, unlinked and deleted protection; JPEG isolation; all three currently supported media types.');


 // Actual JWT-scoped recent private media projection; no service key for this read.
const recentFor=token=>listPrivateMedia({accessToken:token},{verifyUser:deps.verifyUser,
 listActiveItems:async(owner,limit)=>pass(await req(table+'?select=id,owner_id,media_type,object_path,byte_count,created_at,deleted_at&owner_id=eq.'+owner+'&deleted_at=is.null&order=created_at.desc,id.desc&limit='+limit,token),'JWT recent media list')
});
const recentA=await recentFor(a.token),recentB=await recentFor(b.token);
assert.equal(recentA.kind,'list');assert.equal(recentB.kind,'list');
assert.ok(recentA.items.some(i=>i.id===workerReady.itemId&&i.mediaType==='video/mp4'));
assert.ok(recentB.items.some(i=>i.id===jpg.id&&i.mediaType==='image/jpeg'));
assert.ok(!recentA.items.some(i=>i.id===jpg.id||i.id===orphan.id||i.id===staged.item.id));
assert.ok(!recentB.items.some(i=>i.id===workerReady.itemId));
assert.ok([...recentA.items,...recentB.items].every(i=>Object.keys(i).sort().join(',')==='bytes,createdAt,id,mediaType'));
assert.equal((await recentFor(anon)).kind,'unauthorized');
console.log('PASS JWT-scoped private recent media listing, deleted/unlinked exclusion, minimal metadata and anonymous/cross-account denial.');

// Post-ready withdrawal: hide the item atomically, never return a link if
// the signing request observes withdrawal, and disallow ordinary restoration.
// A link actually issued before withdrawal remains a bounded bearer capability.
const publishedItem={id:workerReady.itemId,object_path:a.id+'/'+workerReady.itemId+'.mp4'};
const beforeWithdrawal=await issue(a.token,publishedItem);
assert.equal(beforeWithdrawal.expiresIn,60);
expiringUrl=new URL(beforeWithdrawal.signedUrl.startsWith('/object/')?'/storage/v1'+beforeWithdrawal.signedUrl:beforeWithdrawal.signedUrl,api);
assert.equal(expiringUrl.origin,api);
assert.ok((await fetch(expiringUrl,{redirect:'error',signal:AbortSignal.timeout(20000)})).ok);
const racingLink=await issuePrivateMediaLink({accessToken:a.token,itemId:publishedItem.id},{
 ...deps,signObject:async(...args)=>{
  const link=await deps.signObject(...args);
  await revokeFixture(workerQ);
  return link;
 }
});
assert.equal(racingLink,null,'withdrawal observed during signing discards capability');
assert.equal(await issue(a.token,publishedItem),null,'no new owner link after withdrawal');
assert.equal(await issue(b.token,publishedItem),null);assert.equal(await issue(anon,publishedItem),null);
const afterWithdrawal=await statusFor(a.token,workerQ.id);
assert.equal(afterWithdrawal.status.stage,'unavailable');
assert.equal(afterWithdrawal.status.percent,null);
assert.equal(afterWithdrawal.status.revision,workerReady.revision+1);
assert.ok(!Object.hasOwn(afterWithdrawal.status,'itemId'));
assert.ok(!(await recentFor(a.token)).items.some(i=>i.id===publishedItem.id));
const withdrawn=pass(await req(table+'?id=eq.'+publishedItem.id+'&select=deleted_at,rights_revoked_at',service),'withdrawn metadata');
assert.equal(withdrawn.length,1);assert.ok(withdrawn[0].deleted_at&&withdrawn[0].rights_revoked_at);
denied(await req(table+'?id=eq.'+publishedItem.id,service,'PATCH',{deleted_at:null}),'withdrawn item cannot be restored like ordinary deletion');
denied(await req(fixtureRightsPath(workerQ),service,'PATCH',{source_revoked_at:null}),'revocation cannot be cleared');
denied(await req(fixtureRightsPath(workerQ),a.token,'PATCH',{source_revoked_at:null}),'owner cannot reset rights');
denied(await download(a.token,publishedItem),'withdrawn direct owner read');
console.log('PASS post-ready rights withdrawal hides collection and verified readiness atomically, blocks new signing and observed signing race; pre-existing bearer link expires normally.');

// Check the actual last signed URL after expiration, without retaining or logging it.
await new Promise(resolve=>setTimeout(resolve,66000));
const expired=await fetch(expiringUrl,{redirect:'error',signal:AbortSignal.timeout(20000)});
assert.ok(!expired.ok&&expired.status>=400&&expired.status<500,'expired bearer URL must be denied');
console.log('PASS actual disposable Auth, REST and Storage HTTP: owner-only fixed 60s server signing, direct owner arbitrary TTL denied, expired bearer URL denied, unlinked/deleted objects, cross-account and anonymous isolation.');
