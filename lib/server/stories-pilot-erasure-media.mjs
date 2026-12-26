// Server-only erasure storage stage for the existing Stories pilot.
// The trusted caller MUST prove a durable quarantine, drained writers and provider
// reconciliation before authorizing this stage. No HTTP route, scheduler or DB writes.
// Supabase Storage API listing/removal: never delete storage.objects rows directly.
export async function cleanQuarantinedStoriesMedia({storage,authorize,makeListSignal=()=>AbortSignal.timeout(10000)},request){
 const fail=()=>({kind:'unresolved'});
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
 const file=s=>typeof s==='string'&&/^[a-f0-9]{64}\.mp4$/.test(s);
 const revision=s=>typeof s==='string'&&/^(0|[1-9]\d{0,9})$/.test(s)&&Number(s)<=2147483647;
 const {ownerId,drainId}=request??{};
 if(!uuid(ownerId)||!uuid(drainId)||![storage?.getBucket,storage?.from,authorize,makeListSignal].every(f=>typeof f==='function'))return fail();
 const context=Object.freeze({ownerId,drainId});
 const bucket='stories-pilot-private',limit=100,maxLists=32,maxFiles=100;
 const allowed=async()=>await authorize(context)===true;
 const privateBucket=async()=>{
  const {data,error}=await storage.getBucket(bucket);
  return !error&&data?.id===bucket&&data.public===false&&Number.isSafeInteger(data.file_size_limit)&&data.file_size_limit>=16&&data.file_size_limit<=32*1024*1024&&JSON.stringify(data.allowed_mime_types)==='["video/mp4"]';
 };
 try{
  if(!await allowed()||!await privateBucket()||!await allowed())return fail();
  const api=storage.from(bucket);
  if(![api?.list,api?.remove].every(f=>typeof f==='function'))return fail();
  let lists=0;
  const scan=async()=>{
   const paths=[],folders=[{path:ownerId,level:0}];
   while(folders.length){
    const {path,level}=folders.shift();
    if(++lists>maxLists||!await allowed())return null;
    const {data,error}=await api.list(path,{limit,offset:0,sortBy:{column:'name',order:'asc'}},{signal:makeListSignal()});
    // A full page is not proof of a complete listing. Stop, do not delete a partial inventory.
    if(error||!Array.isArray(data)||data.length>=limit)return null;
    const names=new Set();
    for(const entry of data){
     const name=entry?.name;
     if(typeof name!=='string'||names.has(name))return null;
     names.add(name);
     const folder=entry.id===null,object=typeof entry.id==='string'&&entry.id.length>0;
     if(folder&&((level===0&&uuid(name))||(level===1&&name==='exports')||(level===2&&revision(name)))){
      folders.push({path:path+'/'+name,level:level+1});
      if(folders.length+lists>maxLists)return null;
     }else if(object&&(level===1||level===3)&&file(name)){
      paths.push(path+'/'+name);
      if(paths.length>maxFiles)return null;
     }else return null;
    }
   }
   return paths;
  };
  const paths=await scan();
  if(paths===null||!await allowed()||!await privateBucket()||!await allowed())return fail();
  if(paths.length){
   const {data,error}=await api.remove(paths);
   if(error||!Array.isArray(data))return fail();
  }
  if(!await allowed()||!await privateBucket()||!await allowed())return fail();
  const remaining=await scan();
  if(remaining===null||remaining.length||!await allowed()||!await privateBucket()||!await allowed())return fail();
  // Only the currently visible owner namespace was verified empty. This is NOT
  // provider erasure, proof of physical deletion/backup expiry, or authorization
  // to drop accounting and journal rows. The caller owns a durable writer drain.
  return {kind:'visible-private-media-empty'};
 }catch{return fail();}
}


// Concrete server-only composition for the zero-submission subset. No route,
// schedule, provider call or row deletion. Retry the same durable lease only.
export async function cleanNeverSubmittedStoriesMedia({db,makeListSignal}={},request){
 const unresolved=()=>({kind:'unresolved'});
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
 const {ownerId,drainId}=request??{};
 if(!uuid(ownerId)||!uuid(drainId)||typeof db?.rpc!=='function')return unresolved();
 const args=Object.freeze({p_owner:ownerId,p_drain:drainId});
 try{
  const claim=await db.rpc('stories_pilot_erasure_claim_unsubmitted_drain',args);
  if(claim?.error||claim?.data!==true)return unresolved();
  return await cleanQuarantinedStoriesMedia({storage:db.storage,makeListSignal,
   authorize:async c=>{
    if(c.ownerId!==ownerId||c.drainId!==drainId)return false;
    const check=await db.rpc('stories_pilot_erasure_authorize_unsubmitted_drain',args);
    return !check?.error&&check?.data===true;
   }},{ownerId,drainId});
 }catch{return unresolved();}
}
