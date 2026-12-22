"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import type {QuranReading} from "../lib/quran-analytics-data";
import {LEGACY_JOURNEY_ID} from "../lib/quran-journey-client";
import {enqueueReading,pendingReadings} from "../lib/quran-journey-queue.mjs";
import {flushQuranQueue,loadQuranSnapshot,mergeReadingRows,utcToday,validReadingKey,type QuranSnapshot} from "../lib/quran-journey-runtime";
export const QURAN_JOURNEY_UPDATED="1muslim:quran-journey-updated";
const GUEST_KEY="1muslim:quran-reading-v2:guest";
const EMPTY:QuranReading[]=[];
function guestRows(){try{const rows=JSON.parse(localStorage.getItem(GUEST_KEY)||"[]");return Array.isArray(rows)?mergeReadingRows(rows):EMPTY;}catch{return EMPTY;}}
const marker=(owner:string)=>"1muslim:quran-journey-schema-v1:"+owner;
function requiresSchema(owner:string){try{return localStorage.getItem(marker(owner))==="1"}catch{return false}}
export function useQuranJourneyActivity({enabled=true,expectedOwner,writer=false}:{enabled?:boolean;expectedOwner?:string|null;writer?:boolean}={}){
 const identityRef=useRef<string|null|undefined>(undefined),snapRef=useRef<QuranSnapshot|null>(null),version=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null),live=useRef(false);
 const [identity,setIdentity]=useState<string|null|undefined>(undefined),[snapshot,setSnapshot]=useState<QuranSnapshot|null>(null),[guest,setGuest]=useState<QuranReading[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [authEpoch,setAuthEpoch]=useState(0);
 const publish=useCallback((next:QuranSnapshot|null)=>{snapRef.current=next;setSnapshot(next);},[]);
 useEffect(()=>{
  if(!enabled)return;live.current=true;const db=createClient();
  const assign=(id:string|null)=>{if(!live.current||identityRef.current===id)return;version.current++;identityRef.current=id;publish(null);setGuest([]);setError("");setLoading(true);setIdentity(id);setAuthEpoch(n=>n+1);};
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>assign(session?.user.id||null));
  return()=>{live.current=false;version.current++;identityRef.current=undefined;subscription.unsubscribe();if(timer.current)clearTimeout(timer.current);};
 },[enabled,publish]);
 const refresh=useCallback(async()=>{
  if(!enabled||!live.current)return;
  const id=identityRef.current,seq=++version.current;
  const current=()=>live.current&&version.current===seq&&identityRef.current===id;
  if(id===undefined){if(current())setLoading(true);return;}
  if(id===null){if(current()){publish(null);setGuest(writer?guestRows():EMPTY);setLoading(false);setError(writer?"":"Sign in to see your saved Qur’an journey.");}return;}
  if(expectedOwner!==undefined&&expectedOwner!==id){if(current()){publish(null);setLoading(false);setError("Sign in to your own account to view this reading history.");}return;}
  if(current()){setLoading(!snapRef.current);setError("");}
  try{
   const db=createClient();let next=await loadQuranSnapshot(db,id,requiresSchema(id));
   if(!current())return;
   let pending=0;
   if(writer){
    const result=await flushQuranQueue(db,localStorage,id,next.schemaReady);pending=result.pending;
    if(result.accepted)next=await loadQuranSnapshot(db,id,next.schemaReady);
    if(!current())return;
    const run=next.state.current?.id||LEGACY_JOURNEY_ID;
    const local=pendingReadings(localStorage,id).filter(p=>p.journeyId===run).flatMap(p=>p.verses.map(verse_key=>({verse_key,read_on:new Date(p.capturedAt).toISOString().slice(0,10)})));
    next={...next,readings:mergeReadingRows(next.readings,local)};
   }
   if(!current())return;
   if(next.schemaReady){try{localStorage.setItem(marker(id),"1")}catch{}}
   publish(next);setError(pending?"Some reading events are saved on this device and still need synchronization.":"");
  }catch(e){if(current())setError(e instanceof Error?e.message:"Reading history could not be refreshed.");}
  finally{if(current())setLoading(false);}
 },[enabled,expectedOwner,writer,publish]);
 useEffect(()=>{if(!enabled)return;void refresh();const wake=()=>{if(document.visibilityState==="visible")void refresh()};const changed=(e:StorageEvent)=>{if(e.key==="1muslim:quran-journey-notice")void refresh()};window.addEventListener("focus",wake);window.addEventListener("online",wake);window.addEventListener(QURAN_JOURNEY_UPDATED,wake);window.addEventListener("storage",changed);document.addEventListener("visibilitychange",wake);return()=>{window.removeEventListener("focus",wake);window.removeEventListener("online",wake);window.removeEventListener(QURAN_JOURNEY_UPDATED,wake);window.removeEventListener("storage",changed);document.removeEventListener("visibilitychange",wake)}},[enabled,identity,authEpoch,refresh]);
 const capture=useCallback((keys:string[])=>{
  if(!writer||!live.current)return;const id=identityRef.current,verses=[...new Set(keys.filter(validReadingKey))].slice(0,200),capturedAt=new Date().toISOString(),date=capturedAt.slice(0,10);
  if(!verses.length||id===undefined)return;
  try{
   if(id===null){const next=mergeReadingRows(guestRows(),verses.map(verse_key=>({verse_key,read_on:date})));localStorage.setItem(GUEST_KEY,JSON.stringify(next));setGuest(next);return;}
   const current=snapRef.current;if(!current||current.ownerId!==id)return;
   const known=new Set(current.readings.filter(r=>r.read_on===date).map(r=>r.verse_key)),fresh=verses.filter(k=>!known.has(k));if(!fresh.length)return;
   enqueueReading(localStorage,{ownerId:id,journeyId:current.state.current?.id||LEGACY_JOURNEY_ID,packetId:crypto.randomUUID(),capturedAt,verses:fresh});
   publish({...current,readings:mergeReadingRows(current.readings,fresh.map(verse_key=>({verse_key,read_on:date}))),today:date>current.today?date:current.today});
   if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>{timer.current=null;void refresh()},500);
  }catch(e){setError(e instanceof Error?e.message:"Reading activity could not be saved on this device.");}
 },[writer,publish,refresh]);
 const scoped=enabled&&snapshot&&snapshot.ownerId===identity&&identityRef.current===identity&&(expectedOwner===undefined||expectedOwner===identity)?snapshot:null;
 const readings=scoped?.readings||(enabled&&identityRef.current===null&&identity===null&&writer?guest:EMPTY);
 return {snapshot:scoped,readings,identity,loading,error,refresh,capture,ready:enabled&&(identity===null?writer:!!scoped),today:scoped?.today||utcToday()};
}
export function announceQuranJourneyUpdate(){try{localStorage.setItem("1muslim:quran-journey-notice",crypto.randomUUID())}catch{}window.dispatchEvent(new Event(QURAN_JOURNEY_UPDATED));}
