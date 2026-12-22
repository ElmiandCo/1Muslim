/** Ephemeral Home request lifecycle projection. The actual request controller owns
 * one fresh session UUID per mount/account/consent generation, one UUID per
 * submitted turn, and a monotonic sequence. Pass the original scope on every
 * terminal callback; never retag a stale callback. No global events, text,
 * manifests, persistence or provider calls. Member history requires separately
 * verified consent; account/consent changes must discard the old state. */
const validUuid=value=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const validTime=value=>Number.isSafeInteger(value)&&value>=0&&value<=8640000000000000;
const terminal=new Set(["completed","failed","cancelled"]);
const limit=12;
export function createHomeRequestActivity(scope){
 if(!scope||!validUuid(scope.sessionId)||(scope.ownerId!==null&&!validUuid(scope.ownerId)))return null;
 return {sessionId:scope.sessionId,ownerId:scope.ownerId,retainHistory:scope.ownerId===null||scope.historyConsent===true,lastSequence:0,rows:[]};
}
export function applyHomeRequestActivity(state,event){
 if(!state||!event||event.sessionId!==state.sessionId||event.ownerId!==state.ownerId||
    !validUuid(event.id)||!Number.isSafeInteger(event.sequence)||event.sequence<1||!validTime(event.at))return state;
 if(event.status==="running"){
  if(event.sequence<=state.lastSequence||state.rows.some(row=>row.id===event.id))return state;
  const history=state.retainHistory?state.rows.map(row=>row.status==="running"?{...row,status:"cancelled",updatedAt:Math.max(row.updatedAt,event.at)}:row):[];
  return {...state,lastSequence:event.sequence,rows:[{id:event.id,sequence:event.sequence,status:"running",startedAt:event.at,updatedAt:event.at},...history].slice(0,limit)};
 }
 if(!terminal.has(event.status)||event.sequence!==state.lastSequence)return state;
 const current=state.rows.find(row=>row.id===event.id&&row.sequence===event.sequence&&row.status==="running");
 if(!current||event.at<current.updatedAt)return state;
 return {...state,rows:state.retainHistory?[{...current,status:event.status,updatedAt:event.at},...state.rows.filter(row=>row.id!==current.id)].slice(0,limit):[]};
}
export function visibleHomeRequestActivity(state,ownerId,sessionId){
 if(!state||!validUuid(sessionId)||state.sessionId!==sessionId||state.ownerId!==ownerId||!Array.isArray(state.rows))return [];
 const seen=new Set();
 return state.rows.filter(row=>{
  if(!row||!validUuid(row.id)||seen.has(row.id)||!Number.isSafeInteger(row.sequence)||row.sequence<1||row.sequence>state.lastSequence||
    !validTime(row.startedAt)||!validTime(row.updatedAt)||row.updatedAt<row.startedAt||
    (row.status==="running"?row.sequence!==state.lastSequence:!state.retainHistory||!terminal.has(row.status)))return false;
  seen.add(row.id);return true;
 }).slice(0,limit).map(({id,sequence,status,startedAt,updatedAt})=>({id,sequence,status,startedAt,updatedAt}));
}
