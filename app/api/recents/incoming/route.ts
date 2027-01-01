import {NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
import {validIncomingId,incomingMessageScopes,incomingMessageFilter,projectIncomingMessages,projectIncomingNotifications,isIncomingDmNotification,eligibleIncomingNotifications,type IncomingRow} from "../../../lib/recents-incoming.mjs";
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
 const fields="id,recipient_id,actor_id,type,title,body,entity_type,entity_id,read_at,created_at";
 // Use identical eligibility for both previews and badge. If the bounded
 // unread scan is incomplete, do not present a misleading exact count.
 const [latest,unread]=await Promise.all([
  db.from("notifications").select(fields).eq("recipient_id",owner).order("created_at",{ascending:false}).limit(24),
  db.from("notifications").select(fields,{count:"exact"}).eq("recipient_id",owner).is("read_at",null).order("created_at",{ascending:false}).limit(64)
 ]);
 if(latest.error)return null;
 const raw=list(latest.data),unreadRows=unread.error?[]:list(unread.data),candidates=[...raw,...unreadRows];
 const messageIds=[...new Set(candidates.filter(isIncomingDmNotification).map(row=>row.entity_id).filter(validIncomingId))];
 const empty={data:[],error:null};
 const dm=messageIds.length?await db.from("dm_messages").select("id,conversation_id,sender_id,body,attachment_type,created_at,deleted_at").in("id",messageIds).is("deleted_at",null):empty;
 if(dm.error)return null;
 const messageRows=list(dm.data),threadIds=[...new Set(messageRows.map(row=>row.conversation_id).filter(validIncomingId))];
 const senderIds=[...new Set(messageRows.map(row=>row.sender_id).filter(validIncomingId))];
 const actorIds=[...new Set([...candidates.map(row=>row.actor_id).filter(validIncomingId),...senderIds])];
 const [profile,blocks,threads,own,peers]=await Promise.all([
  actorIds.length?db.from("profiles").select(profileFields).in("id",actorIds):empty,
  actorIds.length?db.from("dm_blocks").select("blocked_id").eq("blocker_id",owner).in("blocked_id",actorIds):empty,
  threadIds.length?db.from("dm_conversations").select("id").in("id",threadIds).eq("request_status","accepted"):empty,
  threadIds.length?db.from("dm_participants").select("conversation_id,user_id").in("conversation_id",threadIds).eq("user_id",owner):empty,
  threadIds.length&&senderIds.length?db.from("dm_participants").select("conversation_id,user_id",{count:"exact"}).in("conversation_id",threadIds).in("user_id",senderIds).limit(1000):{...empty,count:0}
 ]);
 if(profile.error||blocks.error||threads.error||own.error||peers.error)return null;
 // Explicit outgoing block check plus restrictive member visibility RLS.
 const hidden=new Set(list(blocks.data).map(row=>row.blocked_id)),initialVisible=list(profile.data).filter(row=>!hidden.has(row.id));
 const peerRows=list(peers.data);
 // The reference read precedes the eligibility queries. An unsend in
 // that interval must not leave its old text or badge in the projection.
 // Re-read active references and reject unexpected identity changes. This
 // is defense in depth, not a substitute for a consistent SQL snapshot.
 const currentDm=messageIds.length?await db.from("dm_messages").select("id,conversation_id,sender_id,body,attachment_type,created_at,deleted_at").in("id",messageIds).is("deleted_at",null):empty;
 if(currentDm.error)return null;
 const originalById=new Map(messageRows.map(row=>[row.id,row]));
 const currentRows=list(currentDm.data).filter(row=>{
  const original=originalById.get(row.id);
  return original&&original.conversation_id===row.conversation_id&&original.sender_id===row.sender_id&&row.deleted_at===null;
 });
 // The final reference read can race with a new block. Recheck actors
 // once more, including null-actor DM trigger copies resolved to their sender.
 // Intersect with the original eligible set; never admit a newly visible actor
 // on an older reference snapshot. A failed eligibility lookup suppresses the group.
 const finalActorIds=[...new Set(initialVisible.map(row=>row.id).filter(validIncomingId))];
 const [finalProfiles,finalBlocks]=await Promise.all([
  finalActorIds.length?db.from("profiles").select(profileFields).in("id",finalActorIds):empty,
  finalActorIds.length?db.from("dm_blocks").select("blocked_id").eq("blocker_id",owner).in("blocked_id",finalActorIds):empty
 ]);
 if(finalProfiles.error||finalBlocks.error)return null;
 const initiallyVisible=new Set(finalActorIds),finalHidden=new Set(list(finalBlocks.data).map(row=>row.blocked_id));
 const visible=list(finalProfiles.data).filter(row=>validIncomingId(row.id)&&initiallyVisible.has(row.id)&&!finalHidden.has(row.id));
 const evidence={messages:currentRows,accepted:list(threads.data).map(row=>row.id),memberships:list(own.data),senders:peerRows};
 const complete=!unread.error&&unread.count===unreadRows.length&&peers.count===peerRows.length;
 return {kind:"notifications",rows:projectIncomingNotifications(raw,visible,owner,origin,evidence),unread:complete?eligibleIncomingNotifications(unreadRows,visible,owner,evidence).length:null};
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
 const [profiles,blocks]=await Promise.all([
  peerIds.length?db.from("profiles").select(profileFields).in("id",peerIds):{data:[],error:null},
  peerIds.length?db.from("dm_blocks").select("blocked_id").eq("blocker_id",owner).in("blocked_id",peerIds):{data:[],error:null}
 ]);
 if(profiles.error||blocks.error)return null;
 // Explicit outgoing block exclusion as in notifications; restrictive profile
 // and message RLS remain authoritative for reverse blocks and membership.
 const hidden=new Set(list(blocks.data).map(row=>row.blocked_id));
 const profileRows=list(profiles.data).filter(row=>!hidden.has(row.id));
 const scopes=incomingMessageScopes(owner,memberships,list(threads.data).map(row=>row.id),rawPeers,profileRows);
 const filter=incomingMessageFilter(scopes),unreadFilter=incomingMessageFilter(scopes,true);
 const complete=own.count===memberships.length&&peers.count===rawPeers.length;
 if(!filter)return {kind:"messages",rows:[],unread:complete?0:null};
 const [latest,count]=await Promise.all([
  db.from("dm_messages").select("id,conversation_id,sender_id,body,attachment_type,created_at,deleted_at").is("deleted_at",null).or(filter).order("created_at",{ascending:false}).limit(32),
  complete&&unreadFilter?db.from("dm_messages").select("id",{count:"exact",head:true}).is("deleted_at",null).or(unreadFilter):Promise.resolve({count:null,error:null})
 ]);
 if(latest.error)return null;
 // Hosted message RLS checks participation, not reverse blocks. Revalidate
 // every counted sender after both reads. If eligibility changed, discard
 // the whole group, including its count. This narrows the race; a consistent
 // server-side snapshot and independent privacy acceptance are still required.
 const recheckIds=[...new Set(scopes.flatMap(scope=>scope.senders))];
 const [finalProfiles,finalBlocks]=await Promise.all([
  db.from("profiles").select(profileFields).in("id",recheckIds),
  db.from("dm_blocks").select("blocked_id").eq("blocker_id",owner).in("blocked_id",recheckIds)
 ]);
 if(finalProfiles.error||finalBlocks.error)return null;
 const finalHidden=new Set(list(finalBlocks.data).map(row=>row.blocked_id));
 const finalVisible=list(finalProfiles.data).filter(row=>!finalHidden.has(row.id));
 const finalIds=new Set(finalVisible.map(row=>row.id));
 if(recheckIds.some(id=>!finalIds.has(id)))return null;
 return {kind:"messages",rows:projectIncomingMessages(list(latest.data),scopes,finalVisible,origin),unread:count.error?null:count.count};
}
export async function GET(request:Request){
 try{
  const owner=request.headers.get("x-recents-owner");
  if(!validIncomingId(owner))return reply({error:"Sign in required"},401);
  const db=await createClient(),{data:{user},error}=await db.auth.getUser();
  // Temporary Auth transport/service failures are not a revoked login. Fail closed
  // without reading any private data, but let the client retry the verified request.
  if(error&&(error.name==="AuthRetryableFetchError"||error.status===0||error.status===408||error.status===429||(typeof error.status==="number"&&error.status>=500&&error.status<=599)))return reply({error:"Incoming activity unavailable"},503);
  if(error||!user||user.is_anonymous||user.id!==owner)return reply({error:"Sign in required"},401);
  // Only ordinary authenticated RLS reads, no acknowledgement or persistence.
  const results=await Promise.allSettled([notifications(db,owner),messages(db,owner)]);
  const groups=results.flatMap(result=>result.status==="fulfilled"&&result.value?[result.value]:[]);
  if(!groups.length)return reply({error:"Incoming activity unavailable"},503);
  return reply({owner,groups,partial:groups.length!==2});
 }catch{return reply({error:"Incoming activity unavailable"},503)}
}
