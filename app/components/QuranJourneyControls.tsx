"use client";
import {useEffect,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {startNextQuranJourney,permanentlyEraseQuranHistory,type QuranSnapshot} from "../lib/quran-journey-runtime";
import {announceQuranJourneyUpdate} from "./useQuranJourneyActivity";
export default function QuranJourneyControls({snapshot,refresh}:{snapshot:QuranSnapshot|null;refresh:()=>Promise<void>}){
 const [confirm,setConfirm]=useState<"restart"|"erase"|null>(null),[phrase,setPhrase]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const lock=useRef(false),identity=snapshot?.ownerId,current=snapshot?.state.current?.id;
 useEffect(()=>{setConfirm(null);setPhrase("");setMessage("");},[identity,current]);
 const enabled=!!snapshot?.schemaReady&&!!(snapshot.state.current||snapshot.state.enrollmentEnabled);
 const execute=async()=>{
  if(!snapshot||lock.current||!confirm||!enabled||(confirm==="erase"&&phrase!=="DELETE MY QURAN HISTORY"))return;
  lock.current=true;setBusy(true);setMessage("");
  try{
   const db=createClient();
   if(confirm==="restart")await startNextQuranJourney(db,localStorage,snapshot,crypto.randomUUID());
   else await permanentlyEraseQuranHistory(db,localStorage,snapshot,phrase);
   setConfirm(null);setPhrase("");announceQuranJourneyUpdate();await refresh();
   setMessage(confirm==="restart"?"New journey saved. Your previous reading history is retained.":"Your reading history was permanently deleted.");
  }catch(e){setMessage(e instanceof Error?e.message:"The reading journey could not be updated.");}
  finally{lock.current=false;setBusy(false);}
 };
 return <section className="profileAnalyticsProgressHeading" style={{display:"block",marginTop:16}} aria-label="Reading journey controls">
  <h3>Reading journey controls <small>Restart your progress without deleting your previous attempts.</small></h3>
  {!enabled?<p role="status">{snapshot?"History-preserving restart is not enabled yet. Your reading history remains intact.":"Sign in and load your saved reading history to restart."}</p>:<><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" disabled={busy} onClick={()=>setConfirm("restart")}>↻ Start new journey</button>{current&&<button type="button" disabled={busy} onClick={()=>setConfirm("erase")}>Permanently delete reading history</button>}</div>
  {confirm&&<div role="group" aria-label={confirm==="restart"?"Confirm new journey":"Confirm permanent deletion"}><p>{confirm==="restart"?"Your current progress will restart at zero. Every previous saved attempt will remain stored.":"This permanently deletes all saved Qur’an reading journeys and activity for this account. It is not a restart. Type DELETE MY QURAN HISTORY to confirm."}</p>{confirm==="erase"&&<input aria-label="Type permanent deletion confirmation" value={phrase} onChange={e=>setPhrase(e.target.value)} autoComplete="off"/>}<div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" disabled={busy} onClick={()=>{setConfirm(null);setPhrase("")}}>Cancel</button><button type="button" disabled={busy||(confirm==="erase"&&phrase!=="DELETE MY QURAN HISTORY")} onClick={()=>void execute()}>{busy?"Saving…":confirm==="restart"?"Start new journey":"Permanently delete history"}</button></div></div>}</>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
