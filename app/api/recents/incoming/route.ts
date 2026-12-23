import {NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
import {validIncomingId,incomingMessageScopes,incomingMessageFilter,projectIncomingMessages,projectIncomingNotifications,type IncomingRow} from "../../../lib/recents-incoming.mjs";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store, max-age=0","Vary":"Cookie, X-Recents-Owner","Referrer-Policy":"no-referrer"};
const reply=(value:object,status=200)=>NextResponse.json(value,{status,headers});
type DB=Awaited<ReturnType<typeof createClient>>;
type Group={kind:"messages"|"notifications";rows:IncomingRow[];unread:number|null};
type Row=Record<string,unknown>;
const list=(v:unknown):Row[]=>Array.isArray(v)?v.filter((r):r is Row=>!!r&&typeof r==="object"&&!Array.isArray(r)):[];
const profileFields="id,display_name,avatar_url",origin=process.env.NEXT_PUBLIC_SUPABASE_URL;
async function notifications(db:DB,owner:string):Promise<Group|null>{
 const [latest,count]=await Promise.all([
  db.from("notifications").select("id,recipient_id,actor_id,type,title,body,entity_type,entity_id,read_at,created_at").eq("recipient_id",owner).order("created_at",{ascending:false}).limit(12),
  db.from("notifications").select("id",{count:"exact",head:true}).eq("recipient_id",owner).is("read_at",null)
 ]);
 if(latest.error)return null;
 const raw=list(latest.data),ids=[...new Set(raw.map(row=>row.actor_id).filter(validIncomingId))];
 const profile=ids.length?await db.from("profiles").select(profileFields).in("id",ids):{data:[],error:null};
 return {kind:"notifications",rows:projectIncomingNotifications(raw,profile.error?[]:list(profile.data),owner,origin),unread:count.error||profile.error?null:count.count};
}
async function messages(db:DB,owner:string):Promise<Group|null>{
 const own=await db.from("dm_participants").select("conversation_id,user_id,last_read_at",{count:"exact"}).eq("user_id",owner).order("joined_at",{ascending:false}).limit(24);
 if(own.error)return null;
 const memberships=list(own.data),ids=memberships.filter(row=>row.user_id===owner).map(row=>row.conversation_id).filter(validIncomingId);
 if(!ids.length)return {kind:"messages",rows:[],unread:own.count===0?0:null};
 const [threads,peers]=await Promise.all([
  db.from("dm_conversations").select("id").in("id",ids).eq("request_status","accepted"),
  db.from("dm_participants").select("conversation_id,user_id",{count:"exact"}).in("conversation_id",ids).neq("user_id",owner).limit(100)
 ]);
 if(threads.error||peers.error)return null;
 const rawPeers=list(peers.data),peerIds=[...new Set(rawPeers.map(row=>row.user_id).filter(validIncomingId))];
 const profiles=peerIds.length?await db.from("profiles").select(profileFields).in("id",peerIds):{data:[],error:null};
 if(profiles.error)return null;
 // Restrictive hosted profile SELECT policy omits blocked pairs.
 const profileRows=list(profiles.data);
 const scopes=incomingMessageScopes(owner,memberships,list(threads.data).map(row=>row.id),rawPeers,profileRows);
 const filter=incomingMessageFilter(scopes),unreadFilter=incomingMessageFilter(scopes,true);
 const complete=own.count===memberships.length&&peers.count===rawPeers.length;
 if(!filter)return {kind:"messages",rows:[],unread:complete?0:null};
 const [latest,count]=await Promise.all([
  db.from("dm_messages").select("id,conversation_id,sender_id,body,attachment_type,created_at,deleted_at").is("deleted_at",null).or(filter).order("created_at",{ascending:false}).limit(32),
  complete&&unreadFilter?db.from("dm_messages").select("id",{count:"exact",head:true}).is("deleted_at",null).or(unreadFilter):Promise.resolve({count:null,error:null})
 ]);
 if(latest.error)return null;
 return {kind:"messages",rows:projectIncomingMessages(list(latest.data),scopes,profileRows,origin),unread:count.error?null:count.count};
}
export async function GET(request:Request){
 try{
  const owner=request.headers.get("x-recents-owner");
  if(!validIncomingId(owner))return reply({error:"Sign in required"},401);
  const db=await createClient(),{data:{user},error}=await db.auth.getUser();
  if(error||!user||user.is_anonymous||user.id!==owner)return reply({error:"Sign in required"},401);
  // Only ordinary authenticated RLS reads, no acknowledgement or persistence.
  const results=await Promise.allSettled([notifications(db,owner),messages(db,owner)]);
  const groups=results.flatMap(result=>result.status==="fulfilled"&&result.value?[result.value]:[]);
  if(!groups.length)return reply({error:"Incoming activity unavailable"},503);
  return reply({owner,groups,partial:groups.length!==2});
 }catch{return reply({error:"Incoming activity unavailable"},503)}
}
