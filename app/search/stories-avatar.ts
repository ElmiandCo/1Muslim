"use client";
import {createClient} from "../../utils/supabase/client";
/** Explicitly copy a private reference into the existing public avatar bucket.
 * Never store a private signed URL or data URI in a public profile. */
export async function equipStoriesAvatar(memberId:string,source:string,signal:AbortSignal){
 const db=createClient();
 const verify=async()=>{const {data:{user},error}=await db.auth.getUser();if(error||!user||user.is_anonymous||user.id!==memberId||signal.aborted)throw Error("Account changed. Reopen Stories.");return user.id};
 const owner=await verify();
 let input:Blob;
 if(source.startsWith("data:image/png;base64,")){
  if(source.length>24*1024*1024)throw Error("Artwork exceeds the avatar size limit.");
  input=await (await fetch(source,{signal})).blob();
 }else{
  const url=new URL(source,window.location.origin);
  if(url.origin!==window.location.origin||url.pathname!=="/api/hudhud/stories-portraits"||!url.searchParams.get("character")||!url.searchParams.get("version"))throw Error("Choose a generated or saved character portrait.");
  const response=await fetch(url.href,{credentials:"same-origin",cache:"no-store",redirect:"error",signal});
  if(!response.ok||response.headers.get("content-type")?.split(";")[0]!=="image/webp")throw Error("Saved portrait unavailable.");
  input=await response.blob();
 }
 if(!input.size||input.size>16*1024*1024)throw Error("Invalid portrait size.");
 const object=URL.createObjectURL(input);
 let file:Blob;
 try{
  const img=new Image();
  await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error("Artwork could not be opened."));img.src=object});
  if(signal.aborted||!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>16777216)throw Error("Artwork dimensions unavailable.");
  const scale=Math.min(1,768/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Avatar processing unavailable.");
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  file=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Avatar could not be prepared.")),"image/jpeg",.88));
 }finally{URL.revokeObjectURL(object)}
 if(file.size>3*1024*1024||file.type!=="image/jpeg")throw Error("Avatar exceeds the upload limit.");
 await verify();
 const {data:profile,error:readError}=await db.from("profiles").select("avatar_config").eq("id",owner).single();
 if(readError||!profile)throw Error("Could not read your avatar settings.");
 const original=profile.avatar_config;
 const cfg=original&&typeof original==="object"&&!Array.isArray(original)?original as Record<string,unknown>:{};
 const path=owner+"/custom/avatar-"+crypto.randomUUID()+".jpg";
 const {error:uploadError}=await db.storage.from("avatars").upload(path,file,{contentType:"image/jpeg",upsert:false});
 if(uploadError)throw Error("Avatar upload failed.");
 const url=db.storage.from("avatars").getPublicUrl(path).data.publicUrl;
 const previous=Array.isArray(cfg.customAvatarHistory)?cfg.customAvatarHistory.filter((v:unknown):v is string=>typeof v==="string"):typeof cfg.adminAvatarUrl==="string"?[cfg.adminAvatarUrl]:[];
 const next={...cfg,adminAvatarUrl:url,selectedAvatarUrl:url,customAvatarHistory:[url,...previous.filter(v=>v!==url)].slice(0,3)};
 let updateAttempted=false;
 try{
  await verify();
  let query=db.from("profiles").update({avatar_config:next}).eq("id",owner);
  query=original===null?query.is("avatar_config",null):query.eq("avatar_config",JSON.stringify(original));
  updateAttempted=true;
  const {data,error}=await query.select("avatar_config").maybeSingle();
  if(!error&&!data){updateAttempted=false;throw Error("Avatar settings changed. Reopen and retry.")}
  if(error)throw Error("Avatar settings could not be saved. Reopen and retry.");
  // A concurrent sign-out must not display the old owner's photo.
  await verify();
  window.dispatchEvent(new Event("1muslim:profile-saved"));window.dispatchEvent(new Event("1muslim:profile-avatar-updated"));
  return url;
 }catch(error){
  // Never delete an object after an ambiguous update response; it may have
  // become the selected avatar. Clean up only when no update was attempted.
  if(!updateAttempted&&!signal.aborted)await db.storage.from("avatars").remove([path]).catch(()=>{});
  throw error;
 }
}
