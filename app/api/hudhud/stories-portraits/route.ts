import {NextRequest,NextResponse} from "next/server";
import sharp from "sharp";
import {randomUUID} from "node:crypto";
import {createClient} from "../../../../utils/supabase/server";
import {getHudHudAccountAuthority} from "../../../../lib/server/hudhud-director-auth";
import {GUEST_MAINTENANCE} from "../../../lib/guest-maintenance";
import {parsePortraitSave,isPortraitCharacterId,isPortraitVersion} from "../../../lib/stories-portrait-contract.mjs";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"};
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const unavailable=()=>json({error:"Private portrait storage is temporarily unavailable."},503);
const table="stories_character_portraits";
async function context(req:NextRequest,image=false){
 if(GUEST_MAINTENANCE)return {failure:unavailable()} as const;
 const db=await createClient();
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user||user.is_anonymous)return {failure:json({error:"Sign in to use private character portraits."},401)} as const;
 if(!image&&req.headers.get("x-stories-member")!==user.id)return {failure:json({error:"Account changed. Reopen Stories."},403)} as const;
 if(process.env.NEXT_PUBLIC_HUDHUD_CREATOR_STUDIO!=="true"&&!(await getHudHudAccountAuthority(user.id)).isOwner)return {failure:json({error:"Stories is in owner preview."},403)} as const;
 return {db,userId:user.id} as const;
}
export async function GET(req:NextRequest){
 try{
  const character=req.nextUrl.searchParams.get("character"),version=req.nextUrl.searchParams.get("version");
  const image=character!==null||version!==null;
  if(image&&(!isPortraitCharacterId(character)||!isPortraitVersion(version)))return json({error:"Invalid portrait."},400);
  const ctx=await context(req,image);if(ctx.failure)return ctx.failure;
  if(!image){
   const {data,error}=await ctx.db.from(table).select("character_id,version").eq("user_id",ctx.userId).limit(20);
   return error?unavailable():json({portraits:data??[]});
  }
  const {data,error}=await ctx.db.from(table).select("webp_base64").eq("user_id",ctx.userId).eq("character_id",character!).eq("version",version!).maybeSingle();
  if(error)return unavailable();if(!data)return json({error:"Portrait not found."},404);
  const bytes=Buffer.from(data.webp_base64,"base64");
  if(bytes.length<12||bytes.length>262500||bytes.subarray(0,4).toString()!=="RIFF"||bytes.subarray(8,12).toString()!=="WEBP")return unavailable();
  return new Response(Uint8Array.from(bytes),{headers:{...headers,"Content-Type":"image/webp"}});
 }catch{return unavailable()}
}
export async function POST(req:NextRequest){
 if(req.headers.get("origin")!==req.nextUrl.origin)return json({error:"Cross-origin request refused."},403);
 try{
  const ctx=await context(req);if(ctx.failure)return ctx.failure;
  if(Number(req.headers.get("content-length")||0)>900000)return json({error:"Portrait is too large."},413);
  const raw=await req.text();if(raw.length>900000)return json({error:"Portrait is too large."},413);
  const parsed=parsePortraitSave(JSON.parse(raw));if(!parsed)return json({error:"Approve a valid image before saving it."},400);
  const {data:library,error:libError}=await ctx.db.from("stories_character_libraries").select("characters").eq("user_id",ctx.userId).maybeSingle();
  if(libError)return unavailable();
  if(!Array.isArray(library?.characters)||!library.characters.some((c:unknown)=>c&&typeof c==="object"&&"id" in c&&c.id===parsed.character))return json({error:"Save the character to your account first."},409);
  const {data:consent,error:consentError}=await ctx.db.from("hudhud_image_creation_consents").select("accepted_at").eq("user_id",ctx.userId).maybeSingle();
  if(consentError)return unavailable();if(!consent)return json({error:"Complete HudHud’s image advisory before saving artwork."},403);
  let webp:string;
  try{
   const input=sharp(Buffer.from(parsed.base64,"base64"),{limitInputPixels:4194304,failOn:"error"});
   const meta=await input.metadata();
   if(meta.format!==parsed.mime||!meta.width||!meta.height||meta.width>2048||meta.height>2048||(meta.pages??1)>1)return json({error:"Invalid or unsupported portrait."},400);
   let bytes=await input.clone().rotate().resize(768,768,{fit:"inside",withoutEnlargement:true}).webp({quality:82}).toBuffer();
   if(bytes.length>262500)bytes=await input.clone().rotate().resize(512,512,{fit:"inside",withoutEnlargement:true}).webp({quality:65}).toBuffer();
   if(bytes.length>262500)return json({error:"Portrait exceeds the private reference size limit."},413);
   webp=bytes.toString("base64");
  }catch{return json({error:"Invalid image data."},400)}
  const version=randomUUID(),next={version,webp_base64:webp,approved_at:new Date().toISOString()};
  if(parsed.expectedVersion===null){
   const {error}=await ctx.db.from(table).insert({user_id:ctx.userId,character_id:parsed.character,...next});
   if(error?.code==="23505")return json({error:"Portrait changed elsewhere. Refresh before replacing."},409);
   if(error)return unavailable();
  }else{
   const {data,error}=await ctx.db.from(table).update(next).eq("user_id",ctx.userId).eq("character_id",parsed.character).eq("version",parsed.expectedVersion).select("version").maybeSingle();
   if(error)return unavailable();if(!data)return json({error:"Portrait changed elsewhere. Refresh before replacing."},409);
  }
  return json({character:parsed.character,version});
 }catch(error){return error instanceof SyntaxError?json({error:"Invalid JSON."},400):unavailable()}
}
export async function DELETE(req:NextRequest){
 if(req.headers.get("origin")!==req.nextUrl.origin)return json({error:"Cross-origin request refused."},403);
 try{
  const ctx=await context(req);if(ctx.failure)return ctx.failure;
  const character=req.nextUrl.searchParams.get("character"),version=req.nextUrl.searchParams.get("version");
  if(!isPortraitCharacterId(character)||!isPortraitVersion(version))return json({error:"Invalid portrait."},400);
  const {data,error}=await ctx.db.from(table).delete().eq("user_id",ctx.userId).eq("character_id",character).eq("version",version).select("version").maybeSingle();
  return error?unavailable():!data?json({error:"Portrait changed elsewhere. Refresh before deleting."},409):json({ok:true});
 }catch{return unavailable()}
}
