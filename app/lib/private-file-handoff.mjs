/** One-use owner/destination-bound selection. No binary, signed URL or
 * private filename in local/session storage or the navigation URL. */
import {validPrivateItemId,privateMediaName} from "./private-collection-media.mjs";
export const PRIVATE_FILE_HANDOFF_TTL=120000;
const types=new Set(["image/png","image/jpeg","image/webp","image/gif","image/avif","video/mp4","video/webm","video/quicktime","video/x-m4v"]);
export function visualFileAllowed(type,bytes){return typeof type==="string"&&types.has(type)&&Number.isSafeInteger(bytes)&&bytes>0&&bytes<=(type.startsWith("image/")?10:45)*1024*1024}
export function validFileSource(s){
 if(!s||typeof s!=="object")return false;
 if(s.kind==="device")return !!s.file&&typeof s.file.arrayBuffer==="function"&&typeof s.file.name==="string"&&visualFileAllowed(s.file.type,s.file.size);
 const i=s.item;
 return s.kind==="cloud"&&!!i&&validPrivateItemId(i.id)&&["image/png","image/jpeg","video/mp4"].includes(i.mediaType)&&visualFileAllowed(i.mediaType,i.bytes)&&typeof i.createdAt==="string"&&Number.isFinite(Date.parse(i.createdAt));
}
export function createPrivateFileHandoff({now=Date.now,schedule=(fn,ms)=>setTimeout(fn,ms),unschedule=id=>clearTimeout(id)}={}){
 let pending=null,timer=null;
 const clear=()=>{pending=null;if(timer!==null){unschedule(timer);timer=null}};
 function stage(owner,destination,nonce,source){
  clear();
  if(!validPrivateItemId(owner)||!validPrivateItemId(nonce)||!["hudhud","stories"].includes(destination)||!validFileSource(source))return false;
  const value=source.kind==="cloud"?{kind:"cloud",item:{id:source.item.id,mediaType:source.item.mediaType,bytes:source.item.bytes,createdAt:source.item.createdAt,position:null,displayName:privateMediaName(source.item.displayName||"Private file",source.item.mediaType)}}:{kind:"device",file:source.file};
  pending={owner,destination,nonce,source:value,expiresAt:now()+PRIVATE_FILE_HANDOFF_TTL};timer=schedule(clear,PRIVATE_FILE_HANDOFF_TTL);return true;
 }
 function take(owner,destination,nonce){
  if(!pending)return null;
  if(pending.owner!==owner||now()>=pending.expiresAt){clear();return null}
  if(pending.destination!==destination||pending.nonce!==nonce)return null;
  const source=pending.source;clear();return source;
 }
 return {stage,take,clear};
}
export const privateFileHandoff=createPrivateFileHandoff();
if(typeof window!=="undefined"){
 window.addEventListener("pagehide",privateFileHandoff.clear);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)privateFileHandoff.clear()});
}
/** Consume the frames exactly once, and never retain them for replay. */
export function createPrivateVisualRequest(owner,media,{now=Date.now,schedule=(fn,ms)=>setTimeout(fn,ms),unschedule=id=>clearTimeout(id)}={}){
 let current=validPrivateItemId(owner)&&media?{owner,media}:null;
 const expiry=now()+30000;let timer=null;
 const cancel=()=>{current=null;if(timer!==null){unschedule(timer);timer=null}};
 if(current)timer=schedule(cancel,30000);
 return {take(){if(now()>=expiry){cancel();return null}const out=current;cancel();return out},cancel};
}
export function privateVisualPayload(owner,message,media,responseLanguage="en"){
 return {message,query:"",history:[],chat:true,media,mediaOwner:owner,mediaConsent:true,responseLanguage};
}

/** Keep the intake's cancellation lease alive until the actual Home turn settles. */
export function createPrivateVisualSubmission(signal,onAbort){
 let resolveResult,finished=false;
 const result=new Promise(resolve=>{resolveResult=resolve});
 function settle(ok){
  if(finished)return;finished=true;
  signal.removeEventListener("abort",abort);
  resolveResult(ok===true&&!signal.aborted);
 }
 function abort(){
  if(finished)return;
  try{onAbort()}finally{settle(false)}
 }
 if(signal.aborted)abort();else signal.addEventListener("abort",abort,{once:true});
 return {signal,result,settle};
}
