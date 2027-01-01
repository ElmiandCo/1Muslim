/** Ephemeral, owner-scoped incoming activity projection. */
const UUID="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const validIncomingId=v=>typeof v==="string"&&new RegExp("^"+UUID+"$","i").test(v);
const record=v=>Boolean(v&&typeof v==="object"&&!Array.isArray(v));
export const incomingText=(v,max=120)=>typeof v==="string"?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").trim().slice(0,max):"";
const iso=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
// PostgreSQL timestamps have microsecond precision; Date alone drops three
// digits, making the SQL badge and JavaScript preview disagree near read time.
const preciseIso=v=>{
 if(typeof v!=="string")return null;
 const match=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.(\d{1,6}))?(?:Z|[+-]\d{2}:\d{2})$/i.exec(v);
 const normalized=match&&iso(v);
 return normalized&&/^\d{4}-/.test(normalized)?normalized.slice(0,-1)+(match[1]??"").padEnd(6,"0").slice(3)+"Z":null;
};
export function incomingAvatar(value,origin){
 if(typeof value!=="string"||value.length>1500)return null;
 const safePath=p=>/^[a-zA-Z0-9_./%-]+$/.test(p)&&!p.includes("..")&&!/%2e|%2f|%5c|%25/i.test(p);
 if(value.startsWith("/assets/avatars/")&&safePath(value.slice("/assets/avatars/".length)))return value;
 // Only the configured HTTPS project origin and public objects; no signed,
 // external or query-bearing avatar URLs leave the owner drawer.
 if(typeof origin!=="string"||!/^https:\/\/[a-z0-9.-]+(?::[0-9]{1,5})?\/?$/i.test(origin))return null;
 const prefix=origin.replace(/\/$/,"")+"/storage/v1/object/public/";
 return value.startsWith(prefix)&&safePath(value.slice(prefix.length))?value:null;
}
export function notificationDestination(row){
 const id=validIncomingId(row?.entity_id)?row.entity_id:null,actor=validIncomingId(row?.actor_id)?row.actor_id:null;
 const kind=String(row?.entity_type||"");
 if(kind==="prayer_story")return "/widget-tools/prayer/story";
 if(kind==="qibla_application")return "/qibla/studio";
 if(actor&&/follow|friend/i.test(String(row?.type||"")))return "/profile?section=muslimeen&member="+actor;
 if(id&&["ummah_post","post","ummah_comment","post_comment"].includes(kind))return "/posts/story/"+id;
 if(id&&["video","featured_video","deepwatch_video"].includes(kind))return "/deepwatch?video="+id;
 if(id&&kind==="live_stream")return "/streaming/live/"+id;
 if(kind==="live_schedule")return "/streaming/scheduled";
 if(id&&["dm_message","message"].includes(kind))return "/messages?message="+id;
 if(id&&["dm_conversation","conversation"].includes(kind))return "/messages?conversation="+id;
 return "/notifications";
}
/** Bounded exact owner membership and RLS-visible peers, never raw query text. */
export function incomingMessageScopes(owner,memberships,accepted,peers,profiles){
 if(!validIncomingId(owner))return [];
 const allowed=new Set((accepted??[]).filter(validIncomingId)),visible=new Set((profiles??[]).filter(p=>validIncomingId(p?.id)).map(p=>p.id)),seen=new Set();
 return (memberships??[]).slice(0,24).flatMap(row=>{
  if(row?.user_id!==owner||!validIncomingId(row.conversation_id)||!allowed.has(row.conversation_id)||seen.has(row.conversation_id))return [];
  const last=row.last_read_at===null?null:preciseIso(row.last_read_at);
  if(row.last_read_at!==null&&!last)return [];
  seen.add(row.conversation_id);
  const senders=[...new Set((peers??[]).filter(p=>p?.conversation_id===row.conversation_id&&validIncomingId(p.user_id)&&p.user_id!==owner&&visible.has(p.user_id)).map(p=>p.user_id))];
  return senders.length?[{id:row.conversation_id,last,senders}]:[];
 });
}
export function incomingMessageFilter(scopes,unread=false){
 const clauses=[];
 for(const scope of (scopes??[]).slice(0,24)){
  if(!validIncomingId(scope?.id)||!Array.isArray(scope.senders)||!scope.senders.length||scope.senders.length>100||!scope.senders.every(validIncomingId))continue;
  const parts=["conversation_id.eq."+scope.id,"sender_id.in.("+scope.senders.join(",")+")"];
  if(unread&&scope.last!==null){const at=preciseIso(scope.last);if(!at)continue;parts.push("created_at.gt."+at)}
  clauses.push("and("+parts.join(",")+")");
 }
 return clauses.join(",");
}
export function projectIncomingMessages(rows,scopes,profiles,origin){
 const map=new Map((profiles??[]).map(p=>[p.id,p])),seen=new Set(),out=[];
 for(const row of rows??[]){
  const scope=(scopes??[]).find(s=>s.id===row?.conversation_id&&s.senders.includes(row.sender_id));
  const actor=map.get(row?.sender_id),at=preciseIso(row?.created_at);
  if(!scope||!actor||!validIncomingId(row?.id)||!at||seen.has(row.id)||row.deleted_at!==null)continue;
  seen.add(row.id);out.push({id:row.id,title:incomingText(actor.display_name,70)||"Member",body:row.attachment_type?"Attachment":incomingText(row.body,120)||"Message",avatar:incomingAvatar(actor.avatar_url,origin),at,unread:scope.last===null||at>scope.last,href:"/messages?conversation="+scope.id+"&message="+row.id});
  if(out.length>=8)break;
 }
 return out;
}
// Legacy system notifications may use entity_type="dm" without a live message ID.
// They must pass the same reference check; never count or display an unverified copy.
export const isIncomingDmNotification=row=>["dm","dm_message","message"].includes(row?.entity_type)||["dm_message","dm_reply"].includes(row?.type);
/** Validate actual live references; DM trigger copies may have no actor. */
export function eligibleIncomingNotifications(rows,profiles,owner,evidence={}){
 if(!validIncomingId(owner))return [];
 const visible=new Set((profiles??[]).filter(p=>validIncomingId(p?.id)).map(p=>p.id)),seen=new Set();
 const messages=new Map((evidence.messages??[]).filter(m=>validIncomingId(m?.id)).map(m=>[m.id,m]));
 const accepted=new Set((evidence.accepted??[]).filter(validIncomingId));
 const memberships=new Set((evidence.memberships??[]).filter(m=>m?.user_id===owner&&validIncomingId(m.conversation_id)).map(m=>m.conversation_id));
 const senders=new Set((evidence.senders??[]).filter(m=>validIncomingId(m?.user_id)&&validIncomingId(m?.conversation_id)&&m.user_id!==owner).map(m=>m.conversation_id+":"+m.user_id));
 return (rows??[]).flatMap(row=>{
  if(!validIncomingId(row?.id)||row.recipient_id!==owner||!iso(row.created_at)||seen.has(row.id))return [];
  let resolved=row;
  if(isIncomingDmNotification(row)){
   const m=validIncomingId(row.entity_id)?messages.get(row.entity_id):null;
   if(!m||m.deleted_at!==null||!iso(m.created_at)||!validIncomingId(m.conversation_id)||!validIncomingId(m.sender_id)||m.sender_id===owner||
      !accepted.has(m.conversation_id)||!memberships.has(m.conversation_id)||!senders.has(m.conversation_id+":"+m.sender_id)||!visible.has(m.sender_id)||
      (row.actor_id&&row.actor_id!==m.sender_id))return [];
   resolved={...row,actor_id:m.sender_id,entity_type:"dm_message",body:m.attachment_type?"Attachment":incomingText(m.body,140)||"Message"};
  }else if(row.actor_id&&!visible.has(row.actor_id))return [];
  seen.add(row.id);return [resolved];
 });
}
export function projectIncomingNotifications(rows,profiles,owner,origin,evidence={}){
 const map=new Map((profiles??[]).map(p=>[p.id,p]));
 return eligibleIncomingNotifications(rows,profiles,owner,evidence).slice(0,8).map(row=>({
  id:row.id,title:incomingText(row.title,90)||"Notification",body:incomingText(row.body,140),avatar:incomingAvatar(map.get(row.actor_id)?.avatar_url,origin),
  at:iso(row.created_at),unread:row.read_at===null,href:notificationDestination(row)
 }));
}
const safeHref=v=>typeof v==="string"&&new RegExp("^/(?:notifications|messages(?:\\?(?:conversation|message)="+UUID+"(?:&message="+UUID+")?)?|profile\\?section=muslimeen&member="+UUID+"|posts/story/"+UUID+"|deepwatch\\?video="+UUID+"|streaming/live/"+UUID+"|streaming/scheduled|widget-tools/prayer/story|qibla/studio)$","i").test(v);
export function decodeIncomingView(value,owner,origin){
 if(!record(value)||value.owner!==owner||!validIncomingId(owner)||!Array.isArray(value.groups))return null;
 const seen=new Set(),groups=[];
 for(const g of value.groups){
  if(!record(g)||!["messages","notifications"].includes(g.kind)||seen.has(g.kind)||!Array.isArray(g.rows))return null;
  seen.add(g.kind);const ids=new Set();
  const rows=g.rows.slice(0,8).flatMap(row=>{
   const at=iso(row?.at);
   if(!validIncomingId(row?.id)||ids.has(row.id)||!at||!safeHref(row.href)||typeof row.unread!=="boolean")return [];
   ids.add(row.id);
   return [{id:row.id,title:incomingText(row.title,90),body:incomingText(row.body,140),avatar:incomingAvatar(row.avatar,origin),at,unread:row.unread,href:row.href}];
  });
  const unread=Number.isSafeInteger(g.unread)&&g.unread>=0?g.unread:null;
  if(rows.length||unread>0)groups.push({kind:g.kind,rows,unread,latest:rows.reduce((a,row)=>Math.max(a,Date.parse(row.at)),0)});
 }
 return groups.sort((a,b)=>b.latest-a.latest);
}
