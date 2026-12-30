import {createHash} from 'node:crypto';
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const valid=b=>Buffer.isBuffer(b)&&b.length>=16&&b.length<=32*1024*1024;
const digest=b=>createHash('sha256').update(b).digest('hex');

// Private worker boundary only. authorize must check current owner/consent; compose must
// be the isolated compositor. No public URLs, paid calls or persistent export claim here.
export async function exportStoriesPilot({store,readShot,compose,authorize,verifiedOwnerId},context){
 const {ownerId,jobId,revision}=context??{};
 const fail=()=>({kind:'unresolved'});
 if(ownerId!==verifiedOwnerId||![ownerId,jobId].every(token)||!Number.isSafeInteger(revision)||revision<0||![readShot,compose,authorize].every(f=>typeof f==='function'))return fail();
 const snapshot=async()=>{
  const j=await store.get(jobId,ownerId),r=j?.reference;
  if(j?.id!==jobId||j.ownerId!==ownerId||j.revision!==revision||j.cancelled||!token(r?.characterId)||!token(r?.version)||!hex(r?.sha256)||!Array.isArray(j.shots)||j.shots.length!==2)return null;
  if(j.shots.some(s=>!s||!hex(s.assetId)||!hex(s.assetSha256)||!['completed','failed'].includes(s.attempt?.phase)||!Number.isInteger(s.seconds)||s.seconds<2||s.seconds>10)||j.shots[0].seconds+j.shots[1].seconds!==15||j.shots[0].assetId===j.shots[1].assetId||j.shots[0].assetSha256===j.shots[1].assetSha256||(j.shots[0].attempt?.operation&&j.shots[0].attempt.operation===j.shots[1].attempt?.operation))return null;
  return {reference:{characterId:r.characterId,version:r.version,sha256:r.sha256},shots:j.shots.map(s=>({assetId:s.assetId,sha256:s.assetSha256,seconds:s.seconds,operation:s.attempt?.operation??null}))};
 };
 try{
  const initial=await snapshot();if(!initial)return fail();
  const binding=JSON.stringify(initial);
  // Check the snapshot first, then let the revision-bound consent RPC be the last asynchronous gate.
  const active=async()=>JSON.stringify(await snapshot())===binding&&await authorize({ownerId,jobId,revision,reference:JSON.parse(binding).reference})===true;
  if(!await active())return fail();
  const clips=[];
  for(let shot=0;shot<2;shot++){
   const s=initial.shots[shot],v=await readShot({ownerId,jobId,shot,assetId:s.assetId});
   if(v?.kind!=='read'||v.private!==true||v.ownerId!==ownerId||v.jobId!==jobId||v.assetId!==s.assetId||v.sha256!==s.sha256||v.seconds!==s.seconds||v.mediaType!=='video/mp4'||!valid(v.bytes))return fail();
   const bytes=Buffer.from(v.bytes);
   if(digest(bytes)!==s.sha256||!await active())return fail();
   clips.push({bytes,seconds:s.seconds});
  }
  const result=await compose(clips);
  if(result?.mediaType!=='video/mp4'||!Number.isFinite(result.seconds)||Math.abs(result.seconds-15)>0.12||result.width!==1280||result.height!==720||result.audio!==false||!valid(result.bytes))return fail();
  const bytes=Buffer.from(result.bytes);
  if(!await active())return fail();
  return {kind:'composed',private:true,ownerId,jobId,revision,sourceAssets:initial.shots.map(s=>s.assetId),sha256:digest(bytes),mediaType:'video/mp4',seconds:result.seconds,bytes};
 }catch{return fail();}
}

// Concrete owner-bound, non-spending composition. The trusted caller must provide
// an isolated compositor; no route, public URL, or durable export is enabled here.
export async function createStoriesPilotExporter({db,verifiedOwnerId,compose}={}){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(verifiedOwnerId??'')||
  ![db?.rpc,db?.from,db?.storage?.getBucket,db?.storage?.from,compose].every(f=>typeof f==='function'))throw Error('exporter-not-authorized');
 const [{storiesPilotStore},{storiesPilotPrivateMedia},{storiesPilotMediaAuthorizer}]=await Promise.all([
  import('./stories-pilot-store.mjs'),import('./stories-pilot-private-media.mjs'),import('./stories-pilot-media-authorizer.mjs')
 ]);
 const store=storiesPilotStore(db,verifiedOwnerId),media=storiesPilotPrivateMedia({storage:db.storage,store,verifiedOwnerId});
 const authorize=storiesPilotMediaAuthorizer(db,verifiedOwnerId);
 return context=>exportStoriesPilot({store,readShot:media.readShot,compose,authorize,verifiedOwnerId},context);
}
