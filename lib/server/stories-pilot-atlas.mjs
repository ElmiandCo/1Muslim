import {createHash} from 'node:crypto';
import {atlasPilotReferenceOptions} from './stories-pilot-gateway.mjs';

// Atlas Cloud direct server transport, synthetic pilot only. No public route, no automatic retries.
// https://www.atlascloud.ai/models/alibaba/wan-2.7/reference-to-video
// https://www.atlascloud.ai/docs/upload-files
// https://www.atlascloud.ai/docs/predictions
// https://www.atlascloud.ai/docs/data-retention
// The existing gateway options helper is reused ONLY for local reference/hash/budget validation.
// It does not call Gateway or send its headers. Atlas temporary input URLs are never returned
// to the browser; upstream input retention is not covered by generated-media retention headers.
const MODEL="alibaba/wan-2.7/reference-to-video";
const ORIGIN='https://api.atlascloud.ai';
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
const mediaUrl=s=>typeof s==='string'&&s.length<=8192&&/^https:\/\/[a-z0-9.-]+(?::443)?\/[^\s\\]*$/i.test(s);
export function atlasPolicy(p){return p?.provider==='atlascloud'&&p?.providerApproved===true&&p?.enabled===true&&p?.syntheticOnly===true&&p?.referenceConsent===true&&p?.temporaryProviderMediaConsent===true&&p?.pilotSpendApproved===true&&p?.tariffCentsPerSecond===10&&Number.isSafeInteger(p.maxAuthorizedCents)&&p.maxAuthorizedCents>0&&p.maxAuthorizedCents<=500;}

// Header-only preflight, not a decoder. Reject animated or out-of-contract references.
export function atlasReferenceDimensionsAllowed(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<20||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||bytes.readUInt32LE(4)+8!==bytes.length)return false;
 let canvas=null,image=null;
 for(let offset=12;offset<bytes.length;){
  if(offset+8>bytes.length)return false;
  const tag=bytes.toString('ascii',offset,offset+4),size=bytes.readUInt32LE(offset+4),start=offset+8,end=start+size,next=end+(size%2);
  if(next>bytes.length)return false;
  if(tag==='ANIM'||tag==='ANMF')return false;
  if(tag==='VP8X'){
   if(offset!==12||canvas||size!==10||(bytes[start]&2))return false;
   canvas=[1+bytes.readUIntLE(start+4,3),1+bytes.readUIntLE(start+7,3)];
  }else if(tag==='VP8 '){
   if(image||size<10||(bytes[start]&1)||bytes.readUIntLE(start+3,3)!==0x2a019d)return false;
   image=[bytes.readUInt16LE(start+6)&0x3fff,bytes.readUInt16LE(start+8)&0x3fff];
  }else if(tag==='VP8L'){
   if(image||size<5||bytes[start]!==0x2f)return false;
   const bits=bytes.readUInt32LE(start+1);
   if(bits>>>29)return false;
   image=[1+(bits&0x3fff),1+((bits>>>14)&0x3fff)];
  }
  offset=next;
 }
 if(!image||(canvas&&(canvas[0]!==image[0]||canvas[1]!==image[1])))return false;
 const [w,h]=image;
 return w>=240&&h>=240&&w<=8000&&h<=8000&&w<=8*h&&h<=8*w;
}

export function atlasPromptAllowed(prompt){
 return typeof prompt==='string'&&prompt.length<=4700&&/\bcharacter1\b/.test(prompt)&&!(/\bcharacter(?!1\b)\d+\b/i.test(prompt));
}

// Never continue to paid generation from contradictory upload envelopes or provider failures.
const hasProviderError=d=>Boolean(d.error)||(d.error_code!=null&&d.error_code!==0);
export function atlasUploadedUrl(result){
 if(!result||typeof result!=='object'||Array.isArray(result)||('code' in result&&![0,200].includes(result.code))||hasProviderError(result))return null;
 const data=result.data;
 if(data!=null&&(typeof data!=='object'||Array.isArray(data)||('code' in data&&![0,200].includes(data.code))||hasProviderError(data)))return null;
 // Docs show top-level url; AtlasCloudAI's official upload templates show data.download_url.
 // If both are present they must be individually valid and identical. Never guess which wins.
 const urls=[];
 if(Object.hasOwn(result,'url'))urls.push(result.url);
 if(data!=null&&Object.hasOwn(data,'download_url'))urls.push(data.download_url);
 return urls.length&&urls.every(u=>mediaUrl(u)&&u===urls[0])?urls[0]:null;
}

export function atlasSubmitBody(options,uploadedUrl){
 if(!options||!mediaUrl(uploadedUrl)||options.model!=='alibaba/wan-v2.7-r2v'||!Number.isInteger(options.duration)||options.duration<2||options.duration>10||!atlasPromptAllowed(options.prompt))return null;
 return {model:MODEL,prompt:options.prompt,images:[uploadedUrl],resolution:'720P',ratio:'16:9',duration:options.duration,prompt_extend:false};
}

// Exact request-body price quote is free; reject estimated/token-billed or over-cap results.
// https://www.atlascloud.ai/docs/billing/model-billing
export function atlasQuoteAllowed(result,seconds,policy){
 const d=result?.data;
 if(result?.code!==0||hasProviderError(result)||!d||typeof d!=='object'||Array.isArray(d)||hasProviderError(d)||('estimated' in d&&d.estimated!==false)||('estimated_tokens' in d)||!Number.isSafeInteger(seconds)||seconds<2||seconds>10||policy?.tariffCentsPerSecond!==10||!Number.isSafeInteger(policy.maxAuthorizedCents)||policy.maxAuthorizedCents<=0||policy.maxAuthorizedCents>500)return false;
 const raw=d.price;
 if(typeof raw!=='number'&&(typeof raw!=='string'||!/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(raw)))return false;
 const price=Number(raw);
 return Number.isFinite(price)&&price>=0&&price<=Math.min(seconds*policy.tariffCentsPerSecond,policy.maxAuthorizedCents)/100;
}

// Atlas documents both code 0 and 200 submission envelopes, and poll responses without code/model.
// The fixed request and exact durable operation bind omitted model metadata; explicit mismatches still fail closed.
// A provider error_code (documented for terminal prediction payloads) must not coexist with success.

export function atlasAccepted(result){
 const d=result?.data;
 return [0,200].includes(result?.code)&&!hasProviderError(result)&&d&&typeof d==='object'&&!Array.isArray(d)&&!hasProviderError(d)&&(d.model===undefined||d.model===MODEL)&&token(d.id)&&['created','queued','processing','completed','succeeded'].includes(d.status)?d.id:null;
}

export function atlasStatus(job,context,result){
 const unknown={kind:'unknown'};
 if(!job||job.cancelled||!context||job.ownerId!==context.ownerId||job.id!==context.jobId||job.revision!==context.revision||!Number.isInteger(context.shot)||context.shot<0||context.shot>1)return unknown;
 const a=job.shots?.[context.shot]?.attempt,d=result?.data;
 if(a?.phase!=='running'||a.id!==context.attemptId||!token(a.operation)||a.operation!==context.operation||!result||typeof result!=='object'||Array.isArray(result)||('code' in result&&![0,200].includes(result.code))||hasProviderError(result)||d?.id!==a.operation||(d.model!==undefined&&d.model!==MODEL))return unknown;
 // A failed prediction must not also contain output descriptors. Retain exposure
 // on contradictory or malformed receipts rather than permitting a paid retry.
 if(['failed','timeout'].includes(d.status))return d.outputs===undefined||(Array.isArray(d.outputs)&&d.outputs.length===0)?{kind:'failed'}:unknown;
 if(hasProviderError(d))return unknown;
 if(['created','queued','processing'].includes(d.status))return d.outputs===undefined||(Array.isArray(d.outputs)&&d.outputs.length===0)?{kind:'pending'}:unknown;
 if(['completed','succeeded'].includes(d.status)&&Array.isArray(d.outputs)&&d.outputs.length===1&&mediaUrl(d.outputs[0]))return {kind:'ingest',video:{type:'url',url:d.outputs[0]}};
 return unknown;
}

function credential(key){return typeof key==='string'&&/^apikey-[A-Za-z0-9_-]+$/.test(key);}
async function request(path,key,init,fetchImpl){
 return fetchImpl(ORIGIN+path,{...init,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{...init.headers,Authorization:'Bearer '+key}});
}

export function atlasBalanceVerified(body){
 return body?.object==='balance'&&!hasProviderError(body)&&(!('code' in body)||[0,200].includes(body.code))&&body?.scope==='account'&&typeof body?.account?.id==='string'&&body.account.id.length>0&&body?.available?.currency==='usd'&&typeof body?.available?.value==='string'&&/^-?\d+(?:\.\d+)?$/.test(body.available.value);
}

// Read-only credential check; validate response privately but never return balance or secret.
export async function probeAtlas({key=process.env.ATLASCLOUD_API_KEY,fetchImpl=fetch,minimumCents}={}){
 // Optional pre-claim funding check. This is a snapshot, not a provider-side reservation
 // or proof of the API key's spending limit. Never rely on overdraft availability.
 if(minimumCents!==undefined&&(!Number.isSafeInteger(minimumCents)||minimumCents<1||minimumCents>500))return {kind:'unavailable'};
 if(!credential(key))return {kind:'missing-or-invalid-format'};
 try{
  const r=await request('/public/v1/balance',key,{method:'GET'},fetchImpl);
  if(!r.ok)return {kind:r.status===401?'unauthorized':r.status===403?'balance-permission-required':'unavailable'};
  const body=await r.json();
  if(!atlasBalanceVerified(body))return {kind:'unavailable'};
  if(minimumCents!==undefined){
   // Available may include enterprise credit. Require documented prepaid
   // components independently and no overdraft exposure before any paid claim.
   const amount=money=>{
    if(money?.currency!=='usd'||typeof money.value!=='string'||!/^-?\d{1,18}(?:\.\d{1,6})?$/.test(money.value))return null;
    const negative=money.value.startsWith('-');
    const [whole,fraction='']=money.value.replace(/^-/, '').split('.');
    return (negative?-1n:1n)*(BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0')));
   };
   const required=BigInt(minimumCents)*10000n,available=amount(body.available);
   if(available===null)return {kind:'unavailable'};
   if(available<required)return {kind:'insufficient-balance'};
   const cash=amount(body.cash),bonus=amount(body.bonus),subscription=amount(body.subscription_bonus),frozen=amount(body.frozen);
   const remainingOverdraft=amount(body.credit_grant?.remaining_overdraft),overdrawn=amount(body.credit_grant?.overdrawn);
   if([cash,bonus,subscription,frozen,remainingOverdraft,overdrawn].some(v=>v===null||v<0n))return {kind:'unavailable'};
   // A credit-line account is outside this restricted prepaid pilot, even
   // when the provider's combined available figure exceeds the shot cost.
   if(remainingOverdraft!==0n||overdrawn!==0n)return {kind:'insufficient-balance'};
   if(cash+bonus+subscription-frozen<required)return {kind:'insufficient-balance'};
  }
  return {kind:'authenticated'};
 }catch{return {kind:'unavailable'};}
}

// Only invoke after a trusted durable CAS claim. A network failure after submission is
// uncertain; do not replay automatically. Atlas has no documented generation cancel endpoint.
// The caller must reconcile and store the opaque operation before polling or another claim.
// Fresh durable consent and spend authorization must be supplied by the trusted worker.
// Never treat the earlier policy snapshot or CAS claim as continuing permission.
async function liveAtlasAuthorization(authorize,context){
 if(typeof authorize!=='function')return false;
 try{return (await authorize(context))===true;}catch{return false;}
}
export async function startAtlasPilot(job,shotIndex,prepared,policy,{key=process.env.ATLASCLOUD_API_KEY,fetchImpl=fetch,authorize,uploadJournal}={}){
 if(!atlasPolicy(policy)||!credential(key)||typeof uploadJournal?.begin!=='function'||typeof uploadJournal?.record!=='function')return {kind:'blocked'};
 const validated=atlasPilotReferenceOptions(job,shotIndex,prepared,policy);
 if(!validated||!atlasPromptAllowed(validated.prompt))return {kind:'blocked'};
 const referenceBytes=Buffer.from(validated.inputReferences[0].data,'base64');
 if(!atlasReferenceDimensionsAllowed(referenceBytes))return {kind:'blocked'};
 const context=Object.freeze({ownerId:job.ownerId,jobId:job.id,shot:shotIndex,attemptId:job.shots[shotIndex].attempt.id,reference:Object.freeze({...job.reference}),committedCents:job.committedCents});
 if(!await liveAtlasAuthorization(authorize,context))return {kind:'blocked'};
 let uploadAdmitted=false,uploadRecorded=false;
 try{
  const form=new FormData();
  form.append('file',new Blob([referenceBytes],{type:'image/webp'}),'reference.webp');
  // A separate durable upload ticket must precede the first external exposure.
  // A lost acknowledgement is not permission to retry. Never persist the
  // temporary URL itself in the ordinary journal or return it to the browser.
  if(await uploadJournal.begin(context)!==true)return {kind:'blocked'};
  uploadAdmitted=true;
  // The ticket RPC is asynchronous. Recheck the live request/consent binding
  // after its acknowledgement, immediately before exposing reference bytes.
  // Leave the durable ticket conservative if denied; do not attest deletion.
  if(!await liveAtlasAuthorization(authorize,context))return {kind:'blocked'};
  const upload=await request('/api/v1/model/uploadMedia',key,{method:'POST',body:form},fetchImpl);
  const uploaded=upload.ok?atlasUploadedUrl(await upload.json()):null;
  if(!uploaded){
   await uploadJournal.record(context,{kind:'uncertain'});
   return {kind:'uncertain'};
  }
  // Retain evidence even if the grant is revoked during upload or quote fails.
  const digest=createHash('sha256').update(uploaded,'utf8').digest('hex');
  if(await uploadJournal.record(context,{kind:'uploaded',digest})!==true)return {kind:'uncertain'};
  uploadRecorded=true;
  const body=atlasSubmitBody(validated,uploaded);
  if(!body)return {kind:'uncertain'};
  if(!await liveAtlasAuthorization(authorize,context))return {kind:'blocked'};
  // Price cards are not a guarantee of the effective tariff. Quote the exact body before billing.
  const quote=await request('/api/v1/model/calculate',key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},fetchImpl);
  if(!quote.ok||!atlasQuoteAllowed(await quote.json(),validated.duration,policy))return {kind:'blocked'};
  if(!await liveAtlasAuthorization(authorize,context))return {kind:'blocked'};
  const r=await request('/api/v1/model/generateVideo',key,{method:'POST',headers:{'Content-Type':'application/json','X-AtlasCloud-Object-Expiration-Hours':'1','X-AtlasCloud-Request-Retention-Hours':'24'},body:JSON.stringify(body)},fetchImpl);
  if(!r.ok)return {kind:'uncertain'};
  const operation=atlasAccepted(await r.json());
  return operation?{kind:'accepted',operation}:{kind:'uncertain'};
 }catch{
  if(uploadAdmitted&&!uploadRecorded){
   try{await uploadJournal.record(context,{kind:'uncertain'});}catch{}
  }
  return {kind:'uncertain'};
 }
}

export async function pollAtlasPilot(job,context,{key=process.env.ATLASCLOUD_API_KEY,fetchImpl=fetch}={}){
 if(!credential(key)||!context||!token(context.operation)||!job||job.cancelled||job.ownerId!==context.ownerId||job.id!==context.jobId||job.revision!==context.revision||!Number.isInteger(context.shot)||context.shot<0||context.shot>1)return {kind:'unknown'};
 const a=job.shots?.[context.shot]?.attempt;
 if(a?.phase!=='running'||a.id!==context.attemptId||a.operation!==context.operation)return {kind:'unknown'};
 try{
  const r=await request('/api/v1/model/prediction/'+context.operation,key,{method:'GET'},fetchImpl);
  return r.ok?atlasStatus(job,context,await r.json()):{kind:'unknown'};
 }catch{return {kind:'unknown'};}
}

// Restricted read-only reconciliation for a deleted/quarantined owner's historical
// accepted attempts. Normal polling deliberately rejects cancelled jobs. This path
// reads both service-role erasure inventories before and after contacting Atlas, never
// returns output URLs or prompts, and cannot certify deletion or issue a refund.
// An expired/404 prediction, ambiguous upload, or terminal response is NOT proof
// that uploaded inputs, outputs or upstream copies have been removed.
export async function inspectAtlasErasureAttempt({db,verifiedOwnerId,attempt,key=process.env.ATLASCLOUD_API_KEY,fetchImpl=fetch}={}){
 const unresolved={kind:'unresolved'};
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
 if(!uuid(verifiedOwnerId)||typeof db?.rpc!=='function'||!credential(key)||typeof fetchImpl!=='function'||!attempt||!uuid(attempt.jobId)||![0,1].includes(attempt.shot)||!token(attempt.attemptId)||attempt.phase!=='accepted'||!token(attempt.operation))return unresolved;
 const bound=Object.freeze({jobId:attempt.jobId,shot:attempt.shot,attemptId:attempt.attemptId,phase:attempt.phase,operation:attempt.operation});
 // Bind the entire bounded journal snapshot, not just the selected operation.
 // A late receipt for a different shot must invalidate this observation as well.
 const snapshot=async()=>{
  const {data,error}=await db.rpc('stories_pilot_erasure_provider_inventory',{p_owner:verifiedOwnerId});
  const {data:uploads,error:uploadError}=await db.rpc('stories_pilot_erasure_upload_inventory',{p_owner:verifiedOwnerId});
  if(error||uploadError||!Array.isArray(data)||!Array.isArray(uploads)||data.length>64||uploads.length!==data.length)return null;
  const attempts=new Set(),operations=new Set(),rows=[];
  for(const row of data){
   if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==5||!uuid(row.jobId)||![0,1].includes(row.shot)||!token(row.attemptId)||!['begun','accepted','uncertain'].includes(row.phase))return null;
   const identity=row.jobId+'/'+row.attemptId;
   if(attempts.has(identity))return null;
   attempts.add(identity);
   if(row.phase==='accepted'){
    if(!token(row.operation)||operations.has(row.operation))return null;
    operations.add(row.operation);
   }else if(row.operation!==null)return null;
   rows.push([row.jobId,row.shot,row.attemptId,row.phase,row.operation]);
  }
  const selected=JSON.stringify([bound.jobId,bound.shot,bound.attemptId,bound.phase,bound.operation]);
  const encoded=rows.map(row=>JSON.stringify(row)).sort();
  if(!encoded.includes(selected))return null;
  // The prediction journal can be unchanged while a late reference-upload
  // receipt arrives. Bind the independent input inventory as well, with a
  // one-to-one owner/job/shot/attempt join. Untracked is not proof of absence.
  const identities=new Set(rows.map(([jobId,shot,attemptId])=>JSON.stringify([jobId,shot,attemptId]))),inputRows=[];
  for(const row of uploads){
   if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==5||!uuid(row.jobId)||![0,1].includes(row.shot)||!token(row.attemptId)||!['begun','uploaded','uncertain','untracked'].includes(row.phase))return null;
   if(row.phase==='uploaded'?(typeof row.digest!=='string'||!/^[a-f0-9]{64}$/.test(row.digest)):row.digest!==null)return null;
   const identity=JSON.stringify([row.jobId,row.shot,row.attemptId]);
   if(!identities.delete(identity))return null;
   inputRows.push(JSON.stringify([row.jobId,row.shot,row.attemptId,row.phase,row.digest]));
  }
  return identities.size===0?JSON.stringify([encoded,inputRows.sort()]):null;
 };
 try{
  const before=await snapshot();
  if(before===null)return unresolved;
  const r=await request('/api/v1/model/prediction/'+bound.operation,key,{method:'GET'},fetchImpl);
  if(!r.ok)return unresolved;
  const body=await r.json(),d=body?.data;
  if(!body||typeof body!=='object'||Array.isArray(body)||('code' in body&&![0,200].includes(body.code))||hasProviderError(body)||!d||typeof d!=='object'||Array.isArray(d)||d.id!==bound.operation||(d.model!==undefined&&d.model!==MODEL))return unresolved;
  let kind='unresolved';
  if(['failed','timeout'].includes(d.status)&&(d.outputs===undefined||(Array.isArray(d.outputs)&&d.outputs.length===0)))kind='provider-terminal-failure';
  else if(!hasProviderError(d)){
   if(['created','queued','processing'].includes(d.status)&&(d.outputs===undefined||(Array.isArray(d.outputs)&&d.outputs.length===0)))kind='provider-pending';
   if(['completed','succeeded'].includes(d.status)&&Array.isArray(d.outputs)&&d.outputs.length===1&&mediaUrl(d.outputs[0]))kind='provider-terminal-success';
  }
  if(kind==='unresolved'||before!==await snapshot())return unresolved;
  return {kind};
 }catch{return unresolved;}
}
