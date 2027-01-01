import {PRIVATE_UPLOAD_MAX_BYTES,privateMediaType,privateMediaName,privateObjectPath,validPrivateItemId} from "../../app/lib/private-collection-media.mjs";
const ascii=(b,start,n)=>Array.from(b.subarray(start,start+n)).map(v=>String.fromCharCode(v)).join("");
const starts=(b,a)=>b.length>=a.length&&a.every((v,i)=>b[i]===v);
function mp4(b){
 const view=new DataView(b.buffer,b.byteOffset,b.byteLength);let at=0,n=0,ftyp=false,moov=false,mdat=false;
 while(at+8<=b.length&&n++<512){
  const size=view.getUint32(at),type=ascii(b,at+4,4);
  if(size<8||at+size>b.length||(at===0&&type!=="ftyp"))return false;
  if(type==="ftyp"&&size>=16)ftyp=true;if(type==="moov"&&size>8)moov=true;if(type==="mdat"&&size>8)mdat=true;
  at+=size;
 }
 return at===b.length&&ftyp&&moov&&mdat;
}
/** Full image decode; strict UTF-8 text; bounded media-container checks.
 * Container checks are not a claim of decoded audio/video playback. */
export async function inspectPrivateCloudUpload({bytes,mediaType,filename},deps){
 const type=privateMediaType(mediaType),name=privateMediaName(filename,type);
 if(!type||!name||!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>PRIVATE_UPLOAD_MAX_BYTES)return null;
 let ok=false;
 try{
  if(type==="image/png"||type==="image/jpeg"){
   const sig=type==="image/png"?starts(bytes,[137,80,78,71,13,10,26,10]):starts(bytes,[255,216,255]);
   ok=sig&&await deps.verifyImage(bytes,type);
  }else if(type==="text/plain"){
   const text=deps.decodeText(bytes);
   ok=typeof text==="string"&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text);
  }else if(type==="video/mp4"||type==="audio/mp4")ok=mp4(bytes);
  else if(type==="audio/webm")ok=starts(bytes,[26,69,223,163])&&ascii(bytes,0,Math.min(96,bytes.length)).includes("webm");
  else if(type==="audio/ogg")ok=bytes.length>=28&&ascii(bytes,0,4)==="OggS"&&bytes[4]===0;
  else if(type==="audio/wav")ok=bytes.length>=44&&ascii(bytes,0,4)==="RIFF"&&ascii(bytes,8,4)==="WAVE"&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(4,true)===bytes.length-8;
 }catch{return null}
 return ok?{mediaType:type,displayName:name,bytes}:null;
}
function matches(row,b){
 return row&&row.id===b.id&&row.owner_id===b.owner&&row.object_path===b.path&&row.media_type===b.mediaType&&row.byte_count===b.bytes&&row.content_sha256===b.sha&&row.display_name===b.displayName&&row.deleted_at===null&&typeof row.created_at==="string"&&Number.isFinite(Date.parse(row.created_at));
}
// A lost reserve response can follow a successful commit. Recover only the
// exact un-aborted reservation; never retry reserve or trust a different row.
function matchesReservation(row,b){
 return row&&row.id===b.id&&row.owner_id===b.owner&&row.media_type===b.mediaType&&row.byte_count===b.bytes&&row.content_sha256===b.sha&&row.display_name===b.displayName&&row.aborted_at===null&&row.attempt_id===b.attempt;
}
export async function savePrivateCloudUpload(input,deps){
 if(!validPrivateItemId(input.owner))return {kind:"unauthorized"};
 const v=await inspectPrivateCloudUpload(input,deps);if(!v)return {kind:"invalid"};
 const replay=input.operationId!==undefined;
 const id=replay?input.operationId:deps.newId(),attempt=deps.newId();
 if(!validPrivateItemId(id)||!validPrivateItemId(attempt))return {kind:"invalid"};
 const path=privateObjectPath(input.owner,id,v.mediaType),sha=deps.digest(v.bytes);
 if(!path||typeof sha!=="string"||!/^[0-9a-f]{64}$/.test(sha))return {kind:"unavailable"};
 const b={id,attempt,owner:input.owner,path,mediaType:v.mediaType,displayName:v.displayName,bytes:v.bytes.length,sha};
 const saved=row=>({kind:"saved",item:{id,mediaType:b.mediaType,displayName:b.displayName,bytes:b.bytes,createdAt:row.created_at}});
 let reserved=false,putConfirmed=false;
 try{
  if(!await deps.bucketReady())return {kind:"unavailable"};
  // Repeated selections may have published before their response was lost.
  if(replay){const prior=await deps.findPublished(b);if(prior)return matches(prior,b)?saved(prior):{kind:"unavailable"};}
  try{
   if(!await deps.reserve(b)){
    if(!replay)return {kind:"limit"};
    const prior=await deps.findPublished(b);
    return matches(prior,b)?saved(prior):{kind:"unavailable"};
   }
   reserved=true;
  }catch{
   // If the read is uncertain or the transaction has not committed, fail
   // closed. Only a confirmed exact binding permits any Storage write.
   reserved=Boolean(matchesReservation(await deps.findReservation(b),b));
   if(!reserved)return {kind:"unavailable"};
  }
  if(!await deps.put(path,v.bytes,v.mediaType))throw Error("unconfirmed upload");
  putConfirmed=true;
  const stored=await deps.read(path);
  if(!(stored instanceof Uint8Array)||stored.length!==b.bytes||deps.digest(stored)!==sha)throw Error("unconfirmed bytes");
  await deps.finish(b);
 }catch{/* A lost response may mean an atomic publish succeeded. */}
 if(!reserved)return {kind:"unavailable"};
 let row;try{row=await deps.findPublished(b)}catch{return {kind:"unavailable"}}
 if(matches(row,b))return saved(row);
 if(row)return {kind:"unavailable"};
 // An unconfirmed Storage POST can still commit after a failed response.
 // Fence publication but retain the aborted reservation for lifecycle cleanup;
 // absence at one instant is not proof that the in-flight write has drained.
 try{if(await deps.abort(b)&&putConfirmed){await deps.remove(path);await deps.forget(b)}}catch{/* retain reservation */}
 return {kind:"unavailable"};
}
