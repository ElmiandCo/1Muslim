// Worker-only, fixed-origin Supabase transport for the private presentation
// pipeline. Never accept the origin, key, owner, RPC or object path from a
// browser request. Construct after server-side owner and service authorization.
// No automatic retries: an ambiguous write must be reconciled by the DB lease.
const bucket='hudhud-private-collections';
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const rpcNames=new Set(['hudhud_presentation_create','hudhud_presentation_read','hudhud_presentation_transition']);
const JSON_LIMIT=128*1024, MEDIA_LIMIT=64*1024*1024-1;
const denied=()=>({error:true});

function approvedOrigin(value,allowLocal){
 const u=new URL(value);
 if(u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('invalid-presentation-storage-origin');
 const hosted=u.protocol==='https:'&&!u.port&&/^[a-z0-9]{20}\.supabase\.co$/.test(u.hostname);
 const local=allowLocal===true&&u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)&&Boolean(u.port);
 if(!hosted&&!local)throw Error('invalid-presentation-storage-origin');
 return u.origin;
}
async function boundedBody(response,limit){
 const declared=response.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>limit)){
  response.body?.cancel().catch(()=>{});throw Error('response-too-large');
 }
 const reader=response.body?.getReader();if(!reader)throw Error('missing-response');
 let total=0,complete=false;const chunks=[];
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done){complete=true;break;}
   total+=value.byteLength;if(total>limit)throw Error('response-too-large');
   chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks,total);
 }finally{
  if(!complete)reader.cancel().catch(()=>{});
  reader.releaseLock();
 }
}
export function hudHudPresentationTransport({supabaseUrl,serviceRoleKey,verifiedOwnerId,signal,allowLocal=false}={}){
 if(!uuid(verifiedOwnerId)||typeof serviceRoleKey!=='string'||!serviceRoleKey.length||serviceRoleKey.length>8192||/\s/.test(serviceRoleKey))throw Error('presentation-transport-not-authorized');
 const origin=approvedOrigin(supabaseUrl,allowLocal);
 const validPath=p=>typeof p==='string'&&p.startsWith(verifiedOwnerId+'/')&&p.endsWith('.mp4')&&uuid(p.slice(verifiedOwnerId.length+1,-4));
 const request=async(path,{method='GET',body,headers={},binary=false}={})=>{
  if(signal?.aborted)return denied();
  try{
   const timeout=AbortSignal.timeout(20000);
   const requestSignal=signal?AbortSignal.any([signal,timeout]):timeout;
   const response=await fetch(origin+path,{method,body,headers:{apikey:serviceRoleKey,Authorization:'Bearer '+serviceRoleKey,...headers},redirect:'error',signal:requestSignal,cache:'no-store'});
   if(!response.ok){response.body?.cancel().catch(()=>{});return denied();}
   const bytes=await boundedBody(response,binary?MEDIA_LIMIT:JSON_LIMIT);
   if(requestSignal.aborted)return denied();
   return {data:binary?new Blob([bytes],{type:'video/mp4'}):JSON.parse(bytes.toString('utf8'))};
  }catch{return denied();}
 };
 const json=(path,data)=>request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 return {
  db:{rpc:async(name,args)=>{
   if(!rpcNames.has(name)||!args||args.p_owner!==verifiedOwnerId||!uuid(args.p_job))return denied();
   return json('/rest/v1/rpc/'+name,args);
  }},
  storage:{
   getBucket:async name=>name===bucket?request('/storage/v1/bucket/'+bucket):denied(),
   from:name=>({
    upload:async(path,bytes,options)=>{
     if(name!==bucket||!validPath(path)||!Buffer.isBuffer(bytes)||bytes.length<16||bytes.length>MEDIA_LIMIT||options?.contentType!=='video/mp4'||options?.upsert!==false)return denied();
     const result=await request('/storage/v1/object/'+bucket+'/'+path,{method:'POST',body:bytes,headers:{'Content-Type':'video/mp4','x-upsert':'false'}});
     return !result.error&&result.data?.Key===bucket+'/'+path?{data:{path}}:denied();
    },
    download:async path=>name===bucket&&validPath(path)?request('/storage/v1/object/authenticated/'+bucket+'/'+path,{binary:true}):denied()
   })
  }
 };
}
