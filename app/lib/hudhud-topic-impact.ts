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
