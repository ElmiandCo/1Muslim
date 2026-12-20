/** Live ReCents projection only. Input MUST be server-authorized, owner-scoped,
 * redacted activity references. This module never reads browser history, stores
 * prompts, changes permissions or deletes underlying entities. */
export const LIVE_RECENTS_LIMIT=50;
export const LIVE_RECENTS_WARNING=45;
const ACTIVE=new Set(["queued","running","action_required"]);
const STATUSES=new Set(["queued","running","action_required","ready","failed","cancelled"]);
const PROGRESS_KINDS=new Set(["image","video","character","presentation"]);
const KINDS=new Set(["search","conversation","page","post","image","video","character","presentation","setup","file"]);
const finiteTime=value=>Number.isSafeInteger(value)&&value>=0;
const counter=value=>Number.isSafeInteger(value)&&value>=0?value:undefined;
const idValid=value=>typeof value==="string"&&/^[a-zA-Z0-9:_-]{1,150}$/.test(value);
function clean(raw){
 if(!raw||!idValid(raw.id)||!KINDS.has(raw.kind)||!STATUSES.has(raw.status)
   ||!finiteTime(raw.version)||!finiteTime(raw.activityAt)||!finiteTime(raw.updatedAt)||raw.updatedAt<raw.activityAt)return null;
 // Only retain the fields required to order rows. Sensitive titles, prompts,
 // routes, content and media never enter this projection.
 const row={id:raw.id,kind:raw.kind,status:raw.status,version:raw.version,activityAt:raw.activityAt,
  updatedAt:raw.updatedAt,pinned:raw.pinned===true,unread:raw.unread===true};
 if(raw.kind==="post"){
  const likes=counter(raw.likes),comments=counter(raw.comments);
  if(likes!==undefined)row.likes=likes;
  if(comments!==undefined)row.comments=comments;
 }
 if(PROGRESS_KINDS.has(raw.kind)&&ACTIVE.has(raw.status)&&Number.isFinite(raw.progress)&&raw.progress>=0&&raw.progress<100)
  row.progress=raw.progress;
 if(PROGRESS_KINDS.has(raw.kind)&&raw.status==="ready"&&raw.progress===100)row.progress=100;
 return row;
}
const compare=(a,b)=>b.activityAt-a.activityAt||(a.id<b.id?-1:a.id>b.id?1:0);
function dedup(records){
 const byId=new Map();
 for(const raw of records){
  const row=clean(raw);if(!row)continue;
  const old=byId.get(row.id);
  if(!old||row.version>old.version)byId.set(row.id,row);
 }
 return [...byId.values()];
}
/** Counts/progress updates keep their original activity order; explicit new
 * user actions or verified status milestones may be promoted by the server.
 * Out-of-order realtime events never overwrite a newer version. */
export function mergeLiveRecent(records,event){
 const rows=dedup(records),incoming=clean(event?.record);
 if(!incoming)return rows.sort(compare);
 const old=rows.find(row=>row.id===incoming.id);
 // Quiet refreshes must not recreate a removed/trimmed reference. Full owner
 // snapshots are projected separately; new rows require a meaningful event.
 if(!old&&event.meaningful!==true)return rows.sort(compare);
 if(old&&(old.kind!==incoming.kind||old.version>=incoming.version||old.updatedAt>incoming.updatedAt))return rows.sort(compare);
 if(old){
  // Owner pin state is changed by the authenticated pin RPC and re-read in
  // an authoritative snapshot, not by asynchronous domain metric events.
  incoming.pinned=old.pinned;
  const milestone=old.status!==incoming.status||event.meaningful===true;
  incoming.activityAt=milestone?Math.max(old.activityAt,incoming.activityAt):old.activityAt;
 }
 return [...rows.filter(row=>row.id!==incoming.id),incoming].sort(compare);
}
/** Active jobs and pinned rows are exempt. Expired IDs are ACTIVITY references
 * for a separate owner-scoped transactional server trim, not asset IDs to delete.
 * This pure projection neither deletes nor persists any rows. */
export function projectLiveRecents(records){
 const rows=dedup(records).sort(compare);
 const pinned=rows.filter(row=>row.pinned);
 const active=rows.filter(row=>!row.pinned&&ACTIVE.has(row.status));
 const ordinary=rows.filter(row=>!row.pinned&&!ACTIVE.has(row.status));
 return {pinned,active,ordinary:ordinary.slice(0,LIVE_RECENTS_LIMIT),
  expiredActivityIds:ordinary.slice(LIVE_RECENTS_LIMIT).map(row=>row.id),
  ordinaryCount:ordinary.length,warning:ordinary.length>=LIVE_RECENTS_LIMIT?"limit":ordinary.length>=LIVE_RECENTS_WARNING?"near":null};
}
