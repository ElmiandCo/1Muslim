import {NextRequest,NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
import {containsRestrictedHudHudSecret} from "../../../lib/hudhud-member-context";

export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store"};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const sessionId=(id:unknown):id is string=>typeof id==="string"&&/^[a-zA-Z0-9-]{1,64}$/.test(id);

async function current(){
 const db=await createClient();
 const {data:{user},error}=await db.auth.getUser();
 return {db,user,error};
}
export async function GET(req:NextRequest){
 try{
  const {db,user,error}=await current();
  if(error||!user||user.is_anonymous)return reply({signedIn:false,enabled:false,sessions:[]});
  const titlesOnly=req.nextUrl.searchParams.get("view")==="titles";
  const selectedId=req.nextUrl.searchParams.get("session");
  const offsetText=req.nextUrl.searchParams.get("offset")||"0";
  if(!/^\d{1,7}$/.test(offsetText))return reply({error:"Invalid history page"},400);
  const offset=Number(offsetText),pageSize=50;
  // The expected identity is a comparison only; all data queries use verified server auth.
  if(titlesOnly&&user.is_anonymous)return reply({signedIn:false,enabled:false,sessions:[]},403);
  if((titlesOnly||selectedId||req.headers.has("x-hudhud-owner"))&&req.headers.get("x-hudhud-owner")!==user.id)
   return reply({signedIn:false,enabled:false,sessions:[]},403);
  const {data:preference,error:prefError}=await db.from("hudhud_memory_preferences")
   .select("enabled").eq("user_id",user.id).maybeSingle();
  if(prefError)throw prefError;
  if(selectedId){
   if(!sessionId(selectedId))return reply({error:"Invalid conversation ID"},400);
   const {data:session,error:sessionError}=await db.from("hudhud_ai_chat_sessions").select("id,title,lines").eq("user_id",user.id).eq("id",selectedId).maybeSingle();
   if(sessionError)throw sessionError;
   return session?reply({signedIn:true,ownerId:user.id,enabled:preference?.enabled===true,session}):reply({error:"Conversation not found"},404);
  }
  if(titlesOnly){
   if(preference?.enabled!==true)return reply({signedIn:true,ownerId:user.id,enabled:false,sessions:[],nextOffset:null});
   const {data:titles,error:titleError}=await db.from("hudhud_ai_chat_sessions")
    .select("id,title").eq("user_id",user.id).order("updated_at",{ascending:false}).order("id",{ascending:true}).range(offset,offset+pageSize);
   if(titleError)throw titleError;
   const sessions=(titles||[]).slice(0,pageSize).filter(row=>sessionId(row.id)&&typeof row.title==="string"&&row.title.trim()&&row.title.length<=100&&!containsRestrictedHudHudSecret(row.title))
    .map(row=>({id:row.id,title:row.title}));
   return reply({signedIn:true,ownerId:user.id,enabled:true,sessions,nextOffset:(titles||[]).length>pageSize?offset+pageSize:null});
  }
  // Even when future memory is paused, users must be able to review and delete previously saved chats.
  const {data:rows,error:sessionError}=await db.from("hudhud_ai_chat_sessions")
   .select("id,title,lines").eq("user_id",user.id)
   .order("updated_at",{ascending:false}).order("id",{ascending:true}).range(offset,offset+pageSize);
  if(sessionError)throw sessionError;
  return reply({signedIn:true,ownerId:user.id,enabled:preference?.enabled===true,preferenceSet:!!preference,sessions:(rows||[]).slice(0,pageSize),nextOffset:(rows||[]).length>pageSize?offset+pageSize:null});
 }catch{return reply({error:"HudHud memory is temporarily unavailable"},503)}
}
export async function POST(req:NextRequest){
 try{
  const {db,user,error}=await current();
  if(error||!user||user.is_anonymous)return reply({error:"Sign in to use account memory"},401);
  if(req.headers.has("x-hudhud-owner")&&req.headers.get("x-hudhud-owner")!==user.id)return reply({error:"Account changed"},403);
  const body=await req.json().catch(()=>null);
  if(!body||typeof body!=="object")return reply({error:"Invalid request"},400);
  if(body.action==="onboarding-history"){
   if(body.noticeVersion!=="2026-12-22"||typeof body.enabled!=="boolean"||body.termsAccepted!==true||req.headers.get("x-hudhud-owner")!==user.id)return reply({error:"Expected the disclosed onboarding history choice"},400);
   // Initial choice only: repeated onboarding must never reverse an existing pause or deletion.
   const {error:saveError}=await db.from("hudhud_memory_preferences").upsert({user_id:user.id,enabled:body.enabled,updated_at:new Date().toISOString()},{onConflict:"user_id",ignoreDuplicates:true});
   if(saveError)throw saveError;
   return reply({recorded:true});
  }
  if(body.action==="preference"){
   if(typeof body.enabled!=="boolean")return reply({error:"Expected a memory preference"},400);
   const {error:saveError}=await db.from("hudhud_memory_preferences")
    .upsert({user_id:user.id,enabled:body.enabled,updated_at:new Date().toISOString()},{onConflict:"user_id"});
   if(saveError)throw saveError;
   return reply({enabled:body.enabled});
  }
  if(body.action==="clear"){
   const {error:deleteError}=await db.from("hudhud_ai_chat_sessions").delete().eq("user_id",user.id);
   if(deleteError)throw deleteError;
   const {error:disableError}=await db.from("hudhud_memory_preferences")
    .upsert({user_id:user.id,enabled:false,updated_at:new Date().toISOString()},{onConflict:"user_id"});
   if(disableError)throw disableError;
   return reply({enabled:false,sessions:[]});
  }
  if(body.action==="delete"){
   if(!sessionId(body.id))return reply({error:"Invalid conversation ID"},400);
   // A member may only delete their own saved chat. RLS also enforces this.
   const {error:deleteError}=await db.from("hudhud_ai_chat_sessions").delete().eq("user_id",user.id).eq("id",body.id);
   if(deleteError)throw deleteError;
   return reply({deleted:true});
  }
  if(body.action!=="save")return reply({error:"Unknown action"},400);
  if(!sessionId(body.id)||typeof body.title!=="string"||body.title.length>100)
   return reply({error:"Invalid conversation"},400);
  const {data:pref,error:prefError}=await db.from("hudhud_memory_preferences")
   .select("enabled").eq("user_id",user.id).maybeSingle();
  if(prefError)throw prefError;
  if(!pref?.enabled)return reply({error:"Enable HudHud account memory first"},403);
  const incoming=body.lines;
  if(!Array.isArray(incoming)||incoming.length>40)return reply({error:"Conversation exceeds memory limit"},400);
  const lines=incoming.map((line:unknown)=>{
   if(!line||typeof line!=="object")return null;
   const value=line as Record<string,unknown>;
   if(value.role!=="user"&&value.role!=="assistant")return null;
   if(typeof value.content!=="string"||value.content.length<1||value.content.length>3000)return null;
   const storedText=containsRestrictedHudHudSecret(value.content)?"[Private credentials excluded from saved HudHud history.]":value.content;
   const safe:{role:string;content:string;presentation?:{kind:string;verseKey?:string;query?:string};verses?:unknown[];images?:unknown[]}={role:value.role,content:storedText};
   const p=value.presentation as Record<string,unknown>|undefined;
   if(p?.kind==="verse"&&typeof p.verseKey==="string"&&/^\d{1,3}:\d{1,3}$/.test(p.verseKey)){
    safe.presentation={kind:"verse",verseKey:p.verseKey};
    const verses=value.verses;
    if(Array.isArray(verses)&&verses[0]&&typeof verses[0]==="object"){
     const v=verses[0] as Record<string,unknown>;
     if(["key","arabic","english","translation"].every(k=>typeof v[k]==="string")&&
       JSON.stringify(v).length<=7000)safe.verses=[{key:v.key,arabic:v.arabic,english:v.english,translation:v.translation}];
    }
   }else if(p?.kind==="image"&&typeof p.query==="string"&&p.query.length<=110){
    safe.presentation={kind:"image",query:p.query};
    const candidate=Array.isArray(value.images)?value.images[0]:null;
    if(candidate&&typeof candidate==="object"){
     const image=candidate as Record<string,unknown>;
     const validHttps=(u:unknown)=>{if(typeof u!=="string"||u.length>2048)return false;try{return new URL(u).protocol==="https:"}catch{return false}};
     const validPage=(u:unknown)=>{if(typeof u!=="string"||u.length>2048)return false;try{return ["http:","https:"].includes(new URL(u).protocol)}catch{return false}};
     if(validHttps(image.imageUrl)&&validHttps(image.thumbnailUrl)&&validPage(image.pageUrl)&&typeof image.title==="string"&&typeof image.source==="string"){
      safe.images=[{
       imageUrl:image.imageUrl,thumbnailUrl:image.thumbnailUrl,pageUrl:image.pageUrl,
       title:image.title.slice(0,160),source:image.source.slice(0,120),
       ...(typeof image.width==="number"&&Number.isFinite(image.width)?{width:image.width}:{}),
       ...(typeof image.height==="number"&&Number.isFinite(image.height)?{height:image.height}:{})
      }];
     }
    }
   }else if(p?.kind==="text")safe.presentation={kind:"text"};
   // Directory matches are not trusted as persistent cross-visit links.
   return safe;
  });
  if(lines.some(x=>x===null))return reply({error:"Invalid conversation history"},400);
  const title=containsRestrictedHudHudSecret(body.title)?"Private conversation":body.title.trim()||"New chat";
  const payload=JSON.stringify(lines);
  if(payload.length>45000)return reply({error:"Conversation too long to remember"},400);
  const {error:writeError}=await db.from("hudhud_ai_chat_sessions")
   .upsert({user_id:user.id,id:body.id,title,lines,updated_at:new Date().toISOString()},{onConflict:"user_id,id"});
  if(writeError)throw writeError;
  return reply({saved:true});
 }catch{return reply({error:"Could not update HudHud memory"},503)}
}
