import {applyHomeRequestActivity,createHomeRequestActivity} from "./home-request-activity.mjs";

/** One controller per actual Home account/consent generation. No prompt, voice,
 * global event, storage, provider, URL, transcript or inferred progress enters it.
 * The real request owner calls begin(true) only after deciding that a submitted
 * request is eligible; use false for private/excluded/local-only operations.
 * Every terminal callback retains its original lease; never retag old work. */
export function createHomeRequestController(scope,{onChange=()=>{},newId=()=>globalThis.crypto.randomUUID(),now=()=>Date.now()}={}){
 let state=createHomeRequestActivity(scope),closed=false,lastAt=0;
 if(!state)return null;
 const readTime=()=>{
  try{const value=now();if(!Number.isSafeInteger(value)||value<0||value>8640000000000000)return null;return Math.max(lastAt,value)}
  catch{return null}
 };
 const publish=next=>{
  if(next===state)return false;
  state=next;
  try{onChange(state)}catch{/* A display observer cannot interrupt the actual request. */}
  return true;
 };
 const begin=(eligible,anchor)=>{
  if(closed||!state||eligible!==true)return null;
  let id;try{id=newId()}catch{return null}
  const at=readTime(),sequence=state.lastSequence+1;
  if(at===null||!Number.isSafeInteger(sequence))return null;
  const original={sessionId:state.sessionId,ownerId:state.ownerId,id,sequence};
  const next=applyHomeRequestActivity(state,{...original,status:"running",at,anchor});
  if(next===state)return null;
  lastAt=at;publish(next);
  let settled=false;
  return Object.freeze({id,finish(status){
   if(closed||settled||!state||!["completed","failed","cancelled"].includes(status))return false;
   const at=readTime();
   if(at===null)return false;
   const next=applyHomeRequestActivity(state,{...original,status,at});
   settled=true;
   if(next===state)return false;
   lastAt=at;return publish(next);
  }});
 };
 return Object.freeze({begin,getSnapshot:()=>state,close(){
  if(closed)return;closed=true;publish(null);
 }});
}
