import {NextRequest,NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
import {getHudHudAccountAuthority} from "../../../../lib/server/hudhud-director-auth";
import {parseLibrary,matchesLibraryOwner} from "../../../lib/stories-library-contract";
import {GUEST_MAINTENANCE} from "../../../lib/guest-maintenance";

export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const table="stories_character_libraries";
const unavailable=()=>reply({error:"Private character library is temporarily unavailable."},503);
const conflict=()=>reply({error:"Your character library changed in another session. Reload before saving again."},409);

async function context(req:NextRequest){
 if(GUEST_MAINTENANCE)return {failure:unavailable()} as const;
 const db=await createClient();
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user||user.is_anonymous)return {failure:reply({error:"Sign in to access your character library."},401)} as const;
 // Header is only an account-switch guard, never the source of authorization.
 if(!matchesLibraryOwner(user.id,req.headers.get("x-stories-member")))return {failure:reply({error:"Your signed-in account changed. Reopen Stories."},403)} as const;
 if(process.env.NEXT_PUBLIC_HUDHUD_CREATOR_STUDIO!=="true"){
  const authority=await getHudHudAccountAuthority(user.id);
  if(!authority.isOwner)return {failure:reply({error:"Stories is currently in owner preview."},403)} as const;
 }
 return {db,userId:user.id} as const;
}
export async function GET(req:NextRequest){
 try{
  const ctx=await context(req);
  if(ctx.failure)return ctx.failure;
  const {data,error}=await ctx.db.from(table).select("revision,characters").eq("user_id",ctx.userId).maybeSingle();
  if(error)return unavailable();
  if(!data)return reply({revision:0,characters:[]});
  const snapshot=parseLibrary(data);
  return snapshot?reply(snapshot):unavailable();
 }catch{return unavailable()}
}
export async function PUT(req:NextRequest){
 if(req.headers.get("origin")!==req.nextUrl.origin)return reply({error:"Cross-origin request refused."},403);
 try{
  const ctx=await context(req);
  if(ctx.failure)return ctx.failure;
  const declared=Number(req.headers.get("content-length")||"0");
  if(declared>100000)return reply({error:"Character library is too large."},413);
  const raw=await req.text();
  if(raw.length>100000)return reply({error:"Character library is too large."},413);
  const snapshot=parseLibrary(JSON.parse(raw));
  if(!snapshot)return reply({error:"Invalid character library."},400);
  if(snapshot.revision>=2147483646)return conflict();
  const next={characters:snapshot.characters,revision:snapshot.revision+1};
  if(snapshot.revision===0){
   const {error}=await ctx.db.from(table).insert({...next,user_id:ctx.userId});
   if(error?.code==="23505")return conflict();
   if(error)return unavailable();
  }else{
   const {data,error}=await ctx.db.from(table).update(next).eq("user_id",ctx.userId).eq("revision",snapshot.revision).select("revision").maybeSingle();
   if(error)return unavailable();
   if(!data)return conflict();
  }
  return reply(next);
 }catch(error){return error instanceof SyntaxError?reply({error:"Invalid JSON."},400):unavailable()}
}
