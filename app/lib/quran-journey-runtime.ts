import type {SupabaseClient} from "@supabase/supabase-js";
import {QURAN_VERSE_COUNTS,type QuranReading} from "./quran-analytics-data";
import {getQuranJourneyState,loadQuranJourneyEvents,recordQuranJourneyPacket,restartQuranJourney,eraseQuranJourneyHistory,LEGACY_JOURNEY_ID,MISSING_JOURNEY_RPC_CODES,type QuranJourneyState} from "./quran-journey-client";
import {pendingReadings,acknowledgeReading,pendingRestart,listPendingRestarts,acknowledgeRestart,clearErasedOwnerQueue,type JourneyStorage} from "./quran-journey-queue.mjs";
export type QuranSnapshot={ownerId:string;state:QuranJourneyState;schemaReady:boolean;readings:QuranReading[];previousReadings:QuranReading[];today:string};
const absent:QuranJourneyState={current:null,previous:null,enrollmentEnabled:false};
export const utcToday=()=>new Date().toISOString().slice(0,10);
export function validReadingKey(value:unknown):value is string{
 if(typeof value!=="string")return false;
 const m=/^([1-9]\d{0,2}):([1-9]\d{0,2})$/.exec(value);
 return !!m&&Number(m[1])<=114&&Number(m[2])<=QURAN_VERSE_COUNTS[Number(m[1])-1];
}
export function validReading(row:QuranReading){return validReadingKey(row.verse_key)&&/^\d{4}-\d{2}-\d{2}$/.test(row.read_on)&&Number.isFinite(Date.parse(row.read_on+"T00:00:00Z"))&&new Date(row.read_on+"T00:00:00Z").toISOString().slice(0,10)===row.read_on;}
export function mergeReadingRows(...groups:QuranReading[][]):QuranReading[]{const map=new Map<string,QuranReading>();for(const rows of groups)for(const row of rows)if(row&&validReading(row))map.set(row.verse_key+"|"+row.read_on,row);return [...map.values()].sort((a,b)=>a.read_on.localeCompare(b.read_on)||a.verse_key.localeCompare(b.verse_key));}
export async function verifyJourneyOwner(db:SupabaseClient,expected?:string){const {data:{user},error}=await db.auth.getUser();if(error||!user||(expected&&user.id!==expected))throw Error("Sign in to your original account to use saved journeys.");return user.id;}
const errorCode=(e:unknown)=>typeof e==="object"&&e!==null&&"code" in e?String(e.code):"";
async function readState(db:SupabaseClient,ownerId:string,requireRpc:boolean){
 try{return {state:await getQuranJourneyState(db,ownerId),schemaReady:true}}
 catch(e){if(!requireRpc&&MISSING_JOURNEY_RPC_CODES.has(errorCode(e)))return {state:absent,schemaReady:false};throw e;}
}
async function loadLegacy(db:SupabaseClient,ownerId:string){
 const rows:QuranReading[]=[];let cursor:QuranReading|null=null;
 for(let page=0;page<1000;page++){
  let q=db.from("quran_reading_events").select("verse_key,read_on").eq("user_id",ownerId).order("read_on",{ascending:true}).order("verse_key",{ascending:true}).limit(1000);
  if(cursor)q=q.or("read_on.gt."+cursor.read_on+",and(read_on.eq."+cursor.read_on+",verse_key.gt."+cursor.verse_key+")");
  const {data,error}=await q;if(error)throw Error(error.message);
  const batch=(data??[]) as QuranReading[];
  if(batch.some(r=>!/^\d{4}-\d{2}-\d{2}$/.test(r.read_on)||!/^\d{1,3}:\d{1,3}$/.test(r.verse_key)))throw Error("Unexpected saved reading data.");
  const last=batch[batch.length-1];if(cursor&&last&&last.read_on===cursor.read_on&&last.verse_key===cursor.verse_key)throw Error("Reading pagination stalled.");
  rows.push(...batch);
  if(batch.length<1000)return mergeReadingRows(rows);
  cursor=last;
 }
 throw Error("Reading history exceeds one complete retrieval.");
}
export async function loadQuranSnapshot(db:SupabaseClient,expectedOwner?:string,requireRpc=false):Promise<QuranSnapshot>{
 const ownerId=await verifyJourneyOwner(db,expectedOwner);
 const required=requireRpc||process.env.NEXT_PUBLIC_QURAN_JOURNEYS_REQUIRE_RPC==="1"||process.env.QURAN_JOURNEYS_REQUIRE_RPC==="1";
 for(let attempt=0;attempt<2;attempt++){
  const first=await readState(db,ownerId,required);
  const current=first.state.current,previous=first.state.previous;
  const [readings,previousReadings]=await Promise.all([current?loadQuranJourneyEvents(db,ownerId,current.id):loadLegacy(db,ownerId),previous?loadQuranJourneyEvents(db,ownerId,previous.id):Promise.resolve([])]);
  const after=await readState(db,ownerId,required||first.schemaReady);
  await verifyJourneyOwner(db,ownerId);
  if(first.schemaReady!==after.schemaReady||current?.id!==after.state.current?.id||previous?.id!==after.state.previous?.id)continue;
  const today=[utcToday(),current?.started_on||"",...readings.slice(-1).map(r=>r.read_on)].sort().pop()||utcToday();
  return {ownerId,state:after.state,schemaReady:after.schemaReady,readings:mergeReadingRows(readings),previousReadings:mergeReadingRows(previousReadings),today};
 }
 throw Error("Your reading journey changed. Refresh to load the latest run.");
}
const flushes=new Map<string,Promise<{pending:number;accepted:number}>>();
export function flushQuranQueue(db:SupabaseClient,storage:JourneyStorage,ownerId:string,schemaReady:boolean):Promise<{pending:number;accepted:number}>{
 const existing=flushes.get(ownerId);if(existing)return existing;
 const work=(async()=>{
  await verifyJourneyOwner(db,ownerId);let accepted=0;
  // A rejected packet remains attached to its original run. Continue with other valid packets.
  for(const packet of pendingReadings(storage,ownerId).slice(0,100)){
   await verifyJourneyOwner(db,ownerId);
   try{
    let ack:{accepted:boolean;journey_id:string};
    if(!schemaReady&&packet.journeyId===LEGACY_JOURNEY_ID){
     const date=new Date(packet.capturedAt).toISOString().slice(0,10);
     const {error}=await db.from("quran_reading_events").upsert(packet.verses.map(verse_key=>({user_id:ownerId,verse_key,read_on:date,created_at:packet.capturedAt})),{onConflict:"user_id,verse_key,read_on",ignoreDuplicates:true});
     if(error)throw Error(error.message);
     ack={accepted:true,journey_id:packet.journeyId};
    }else ack=await recordQuranJourneyPacket(db,packet);
    await verifyJourneyOwner(db,ownerId);acknowledgeReading(storage,ownerId,packet,ack);accepted++;
   }catch{await verifyJourneyOwner(db,ownerId);}
  }
  return {pending:pendingReadings(storage,ownerId).length,accepted};
 })();
 flushes.set(ownerId,work);void work.finally(()=>{if(flushes.get(ownerId)===work)flushes.delete(ownerId);}).catch(()=>{});
 return work;
}
export async function startNextQuranJourney(db:SupabaseClient,storage:JourneyStorage,snapshot:QuranSnapshot,newRequestId:string){
 const {ownerId,state}=snapshot;await verifyJourneyOwner(db,ownerId);
 if(!snapshot.schemaReady||(!state.current&&!state.enrollmentEnabled))throw Error("History-preserving restart is not enabled yet.");
 const sync=await flushQuranQueue(db,storage,ownerId,snapshot.schemaReady);
 if(sync.pending)throw Error("Some saved reading activity is still pending. Retry sync before restarting.");
 const pending=listPendingRestarts(storage,ownerId);
 if(pending.length>1)throw Error("Multiple restart requests are pending. Keep your history intact and resolve these requests first.");
 const req=pending[0]||pendingRestart(storage,ownerId,state.current?.id||LEGACY_JOURNEY_ID,newRequestId);
 const result=await restartQuranJourney(db,ownerId,req.expectedId===LEGACY_JOURNEY_ID?null:req.expectedId,req.requestId);
 acknowledgeRestart(storage,ownerId,req,result);
 return result;
}
export async function permanentlyEraseQuranHistory(db:SupabaseClient,storage:JourneyStorage,snapshot:QuranSnapshot,confirmation:string){
 if(!snapshot.state.current)throw Error("Permanent history deletion is not available for this account yet.");
 const result=await eraseQuranJourneyHistory(db,snapshot.ownerId,snapshot.state.current.id,confirmation);
 // No queued data is cleared before the server acknowledges the deliberate erase.
 clearErasedOwnerQueue(storage,snapshot.ownerId);return result;
}
