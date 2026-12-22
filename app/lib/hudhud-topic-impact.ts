/** One real orb, one decoded topic photograph, one impact. All coordinates are
 * CSS pixels in the current workspace; no DOM, provider or audio side effects. */
export type ImpactPoint={x:number;y:number};
export const TOPIC_FLIGHT_MS=1080;
export const TOPIC_REVEAL_MS=560;
export const TOPIC_RECOVERY_MS=220;
export function topicImpactFrame(from:ImpactPoint,to:ImpactPoint,elapsed:number,reduce=false){
 const t=reduce?1:Math.max(0,Math.min(1,elapsed/TOPIC_FLIGHT_MS));
 const eased=t*t*t*(10-15*t+6*t*t);
 const dx=to.x-from.x,dy=to.y-from.y,dist=Math.hypot(dx,dy);
 const arc=Math.sin(Math.PI*t)*Math.min(36,dist*.12);
 return {x:from.x+dx*eased-(dist?dy/dist:0)*arc,y:from.y+dy*eased+(dist?dx/dist:0)*arc,
  spin:reduce?0:360*eased,scale:1+.17*Math.sin(Math.PI*t),done:t===1};
}
export function topicImpactSubjectKey(subject:string){return subject.trim().toLowerCase().replace(/\s+/g," ")}

export type TopicPhotoOrigin="home"|"lookup";
export type TopicPhotoRevision<T>={action:"retain"}|{action:"reject"}|{action:"correct";photo:T;origin:TopicPhotoOrigin};
/** Keep decoded pixels separate from mutable source metadata. Missing rows in
 * a partial result are not revocations. Once Home has supplied a correction,
 * the older prefetched lookup must not overwrite it when Home is temporarily empty.
 * An explicit conflicting ineligible same-asset candidate fails closed. */
export function reconcileTopicPhotoMetadata<T>(current:T,src:string,origin:TopicPhotoOrigin,home:readonly T[],lookup:readonly T[],sourceOf:(photo:T)=>string|null|undefined,eligible:(photo:T)=>boolean,blocked:readonly string[]):TopicPhotoRevision<T>{
 const primary=home.filter(photo=>sourceOf(photo)===src);
 const candidates=primary.length?primary:origin==="lookup"?lookup.filter(photo=>sourceOf(photo)===src):[];
 if(blocked.includes(src)||!eligible(current)||candidates.some(photo=>!eligible(photo)))return {action:"reject"};
 if(!candidates.length)return {action:"retain"};
 return {action:"correct",photo:candidates[candidates.length-1],origin:primary.length?"home":"lookup"};
}

/** Apply the same authoritative metadata rule before allocating a decode/flight
 * lease. Never acquire an old lookup copy of a URL explicitly rejected by Home. */
export function selectTopicImpactPhoto<T>(home:readonly T[],lookup:readonly T[],sourceOf:(photo:T)=>string|null|undefined,eligible:(photo:T)=>boolean,preferred:(photo:T)=>boolean,blocked:readonly string[]){
 const groups=new Map<string,{home:T[];lookup:T[]}>();
 for(const [origin,photos] of [["lookup",lookup],["home",home]] as const){
  for(const photo of photos){
   const src=sourceOf(photo);
   if(!src||blocked.includes(src))continue;
   let group=groups.get(src);
   if(!group){group={home:[],lookup:[]};groups.set(src,group)}
   group[origin].push(photo);
  }
 }
 const candidates:{photo:T;src:string;origin:TopicPhotoOrigin}[]=[];
 for(const [src,group] of groups){
  const origin=group.home.length?"home":"lookup";
  const records=group[origin];
  if(records.some(photo=>!eligible(photo)))continue;
  candidates.push({photo:records[records.length-1],src,origin});
 }
 return candidates.sort((a,b)=>Number(preferred(b.photo))-Number(preferred(a.photo)))[0]??null;
}

/** A negative Home observation survives partial result updates for this request.
 * Overflow is an unavailable lease, not permission to evict an earlier rejection. */
export function rememberTopicPhotoRejections<T>(previous:readonly string[],home:readonly T[],sourceOf:(photo:T)=>string|null|undefined,eligible:(photo:T)=>boolean,explicitlyRejected:readonly string[]=[]):readonly string[]|null{
 const next=new Set([...previous,...explicitlyRejected]);
 if(next.size>40)return null;
 for(const photo of home){
  const src=sourceOf(photo);
  if(src&&!eligible(photo))next.add(src);
  if(next.size>40)return null;
 }
 return next.size===previous.length?previous:[...next];
}

/** Map actual negative metadata observations to every known URL of the asset.
 * A duplicate, missing row, or successful eligibility check is not revocation. */
export function topicImpactRejectedUrls<T>(photos:readonly T[],urlsOf:(photo:T)=>readonly (string|null|undefined)[],eligible:(photo:T)=>boolean):string[]{
 const urls=new Set<string>();
 for(const photo of photos){
  if(eligible(photo))continue;
  for(const url of urlsOf(photo))if(url)urls.add(url);
 }
 return [...urls];
}
