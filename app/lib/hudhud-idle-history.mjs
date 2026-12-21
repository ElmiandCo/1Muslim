/**
 * Per-tab Home ambience history: one browser tab is one session (reloads
 * remain the same session). This data is ONLY public artwork identifiers,
 * never voice transcripts, private searches or visitor identifiers.
 *
 * Keeping the active session plus the previous TWO sessions prevents the
 * same photo/GIF from appearing again during that entire window.
 */
export const HUDHUD_IDLE_HISTORY_KEY="1muslim:hudhud:ambient-artwork-history:v1";
export const HUDHUD_IDLE_TAB_KEY="1muslim:hudhud:ambient-tab-id:v1";
const MAX_SESSIONS=3;
const MAX_ITEMS=200;
const cleanId=value=>typeof value==="string"&&value.length>0&&value.length<=180?value:null;
export function readHudHudIdleHistory(value){
 let data=value;
 if(typeof value==="string"){
  try{data=JSON.parse(value)}catch{return []}
 }
 if(!Array.isArray(data))return [];
 return data.slice(-MAX_SESSIONS).flatMap(item=>{
  if(!item||typeof item!=="object")return [];
  const id=cleanId(item.id);
  if(!id||!Array.isArray(item.seen))return [];
  return [{id,seen:[...new Set(item.seen.map(cleanId).filter(Boolean))].slice(-MAX_ITEMS)}];
 });
}
export function beginHudHudIdleSession(records,id){
 if(!cleanId(id))return readHudHudIdleHistory(records);
 const sessions=readHudHudIdleHistory(records);
 const existing=sessions.find(s=>s.id===id);
 return [...sessions.filter(s=>s.id!==id),existing||{id,seen:[]}].slice(-MAX_SESSIONS);
}
export function recordHudHudIdleArtwork(records,id,asset){
 if(!cleanId(id)||!cleanId(asset))return readHudHudIdleHistory(records);
 const sessions=beginHudHudIdleSession(records,id);
 return sessions.map(s=>s.id===id?
  {...s,seen:s.seen.includes(asset)?s.seen:[...s.seen,asset].slice(-MAX_ITEMS)}:s);
}
/** Return -1 when all sources are exhausted. Never violate the two-session
 * rule just to keep moving: the current scenic photo can breathe in place. */
export function chooseHudHudIdleArtwork(items,records,id,opts={}){
 if(!Array.isArray(items)||!items.length)return -1;
 const {current=-1,direction=1,preferMotion=false}=opts;
 const blocked=new Set(beginHudHudIdleSession(records,id).flatMap(s=>s.seen));
 const count=items.length;
 const step=direction<0?-1:1;
 const start=Number.isInteger(current)?current:-1;
 const candidates=[];
 for(let n=1;n<=count;n++){
  const index=((start+step*n)%count+count)%count;
  const item=items[index];
  if(!item||!cleanId(item.assetId)||blocked.has(item.assetId))continue;
  candidates.push(index);
 }
 if(!candidates.length)return -1;
 return preferMotion?(candidates.find(index=>items[index].idleType==="motion")??candidates[0]):candidates[0];
}
