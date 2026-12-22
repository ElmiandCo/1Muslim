import type {SupabaseClient} from "@supabase/supabase-js";
import type {QuranReading} from "./quran-analytics-data";
export type QuranJourney={id:string;previous_id:string|null;started_at:string;started_on:string;ended_at:string|null;ended_on:string|null;date_basis:"legacy-calendar"|"utc"};
export type QuranJourneyState={current:QuranJourney|null;previous:QuranJourney|null;enrollmentEnabled:boolean};
export const LEGACY_JOURNEY_ID="00000000-0000-0000-0000-000000000000";
export const MISSING_JOURNEY_RPC_CODES=new Set(["PGRST202","42883"]);
export type QuranJourneyPacket={ownerId:string;journeyId:string;capturedAt:string;verses:string[]};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const day=/^\d{4}-\d{2}-\d{2}$/;
function isDay(v:unknown):v is string{return typeof v==="string"&&day.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v}
function isUuid(v:unknown):v is string{return typeof v==="string"&&uuid.test(v)}
function timestamp(v:unknown):v is string{return typeof v==="string"&&Number.isFinite(Date.parse(v))}
function parseRun(value:unknown):QuranJourney|null{
 if(value===null)return null;
 if(!value||typeof value!=="object")throw Error("Invalid journey state.");
 const r=value as Record<string,unknown>;
 if(!isUuid(r.id)||!(r.previous_id===null||isUuid(r.previous_id))||!timestamp(r.started_at)||!isDay(r.started_on)||!(r.ended_at===null||timestamp(r.ended_at))||!(r.ended_on===null||isDay(r.ended_on))||(r.ended_at===null)!==(r.ended_on===null)||(r.date_basis!=="utc"&&r.date_basis!=="legacy-calendar"))throw Error("Invalid journey state.");
 return {id:r.id,previous_id:r.previous_id,started_at:r.started_at,started_on:r.started_on,ended_at:r.ended_at,ended_on:r.ended_on,date_basis:r.date_basis};
}
function parseState(value:unknown):QuranJourneyState{
 if(!value||typeof value!=="object")throw Error("Invalid journey state.");
 const raw=value as Record<string,unknown>,current=parseRun(raw.current),previous=parseRun(raw.previous);
 if(current?.ended_at||previous&&!previous.ended_at||((current?.previous_id??null)!==(previous?.id??null)))throw Error("Inconsistent journey state.");
 return {current,previous,enrollmentEnabled:raw.enrollment_enabled===true};
}
async function owner(db:SupabaseClient,expected?:string){
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user||expected&&expected!==user.id)throw Error("Sign in to your original account to use saved journeys.");
 return user.id;
}
async function stateCall(db:SupabaseClient,fn:"quran_journey_state_v1"|"quran_journey_enroll_v1"|"quran_journey_restart_v1",args:Record<string,string>={},expectedOwner?:string){
 const userId=await owner(db,expectedOwner);
 const {data,error}=await db.rpc(fn,args);
 if(error)throw Object.assign(Error(error.message),{code:error.code});
 await owner(db,userId);
 return parseState(data);
}
// Read-only state: callers must not enroll automatically until the reviewed
// feature rollout has migrated every legacy writer and account-scoped queue.
export const getQuranJourneyState=(db:SupabaseClient,expectedOwner?:string)=>stateCall(db,"quran_journey_state_v1",{},expectedOwner);
export const enrollQuranJourney=(db:SupabaseClient,expectedOwner:string)=>stateCall(db,"quran_journey_enroll_v1",{p_owner:expectedOwner},expectedOwner);
export async function restartQuranJourney(db:SupabaseClient,expectedOwner:string,expectedJourney:string|null,requestId:string){
 if(expectedJourney!==null&&!isUuid(expectedJourney)||!isUuid(requestId)||expectedJourney===requestId)throw Error("Invalid restart request.");
 // Persist requestId with the original expectedJourney until acknowledgment.
 await owner(db,expectedOwner);
 const {data,error}=await db.rpc("quran_journey_start_v1",{p_owner:expectedOwner,p_expected:expectedJourney,p_request:requestId});
 if(error)throw Object.assign(Error(error.message),{code:error.code});
 await owner(db,expectedOwner);
 if(!data||data.request_id!==requestId)throw Error("Restart acknowledgment unavailable.");
 return {...parseState(data),request_id:requestId,replayed:data.replayed===true};
}
export async function recordQuranJourneyPacket(db:SupabaseClient,packet:QuranJourneyPacket){
 if(!isUuid(packet.journeyId)||!timestamp(packet.capturedAt)||!Array.isArray(packet.verses)||!packet.verses.length||packet.verses.length>200||packet.verses.some(k=>typeof k!=="string"||!/^\d{1,3}:\d{1,3}$/.test(k)))throw Error("Invalid reading event.");
 await owner(db,packet.ownerId);
 const {data,error}=packet.journeyId===LEGACY_JOURNEY_ID?await db.rpc("quran_journey_record_legacy_v1",{p_owner:packet.ownerId,p_captured_at:packet.capturedAt,p_verses:packet.verses}):await db.rpc("quran_journey_record_v1",{p_owner:packet.ownerId,p_journey:packet.journeyId,p_captured_at:packet.capturedAt,p_verses:packet.verses});
 if(error)throw Object.assign(Error(error.message),{code:error.code});
 await owner(db,packet.ownerId);
 if(!data||data.accepted!==true||data.journey_id!==packet.journeyId)throw Error("Reading acknowledgment unavailable.");
 // Only delete the exact queued packet after this acknowledgment. Never
 // rewrite it to the new journey or replay it under a different account.
 return data as {journey_id:string;accepted:true;new_events:number;read_on:string};
}
export async function loadQuranJourneyEvents(db:SupabaseClient,expectedOwner:string,journeyId:string):Promise<QuranReading[]>{
 if(!isUuid(journeyId))throw Error("Invalid journey identifier.");
 await owner(db,expectedOwner);
 const events:QuranReading[]=[];let cursor:QuranReading|null=null;
 for(let page=0;page<1000;page++){
  let q=db.from("quran_journey_events").select("verse_key,read_on").eq("user_id",expectedOwner).eq("journey_id",journeyId).order("read_on",{ascending:true}).order("verse_key",{ascending:true}).limit(1000);
  if(cursor)q=q.or("read_on.gt."+cursor.read_on+",and(read_on.eq."+cursor.read_on+",verse_key.gt."+cursor.verse_key+")");
  const {data,error}=await q;if(error)throw Object.assign(Error(error.message),{code:error.code});
  const rows=(data??[]) as QuranReading[];
  if(rows.some(r=>!isDay(r.read_on)||typeof r.verse_key!=="string"||!/^\d{1,3}:\d{1,3}$/.test(r.verse_key)))throw Error("Invalid saved journey data.");
  if(cursor&&rows.length&&rows[0].read_on===cursor.read_on&&rows[0].verse_key===cursor.verse_key)throw Error("Journey pagination stalled.");
  events.push(...rows);
  if(rows.length<1000){await owner(db,expectedOwner);return events}
  cursor=rows[rows.length-1];
 }
 throw Error("Reading history exceeds one complete retrieval. Choose a narrower supported view.");
}

export async function eraseQuranJourneyHistory(db:SupabaseClient,expectedOwner:string,expectedJourney:string,confirmation:string){
 if(!isUuid(expectedJourney)||confirmation!=="DELETE MY QURAN HISTORY")throw Error("Explicit history deletion required.");
 await owner(db,expectedOwner);
 const {data,error}=await db.rpc("quran_journey_erase_v1",{p_owner:expectedOwner,p_expected:expectedJourney,p_confirmation:confirmation});
 if(error)throw Object.assign(Error(error.message),{code:error.code});
 await owner(db,expectedOwner);
 return parseState(data);
}
