"use client";

import {useCallback,useRef,useState,type FormEvent} from "react";
import "./hudhud-heard-review.css";

/** React-only, per-visit transcript drafts. No ambient audio is stored.
 * Account conversation memory remains a separate, explicitly opt-in feature.
 */
export type HudHudHeardTurn={id:number;text:string;at:number;source:"voice"|"interruption"};
const MAX_TURNS=12;
export function useHudHudHeardReview(){
 const [liveTranscript,setLiveTranscript]=useState("");
 const [heardTurns,setHeardTurns]=useState<HudHudHeardTurn[]>([]);
 const sequence=useRef(0);
 const rememberHeard=useCallback((text:string,source:HudHudHeardTurn["source"]="voice")=>{
  const clean=text.replace(/\s+/g," ").trim().slice(0,900);
  if(clean.length<3)return;
  setLiveTranscript("");
  setHeardTurns(previous=>{
   if(previous[0]?.text===clean)return previous;
   return [{id:++sequence.current,text:clean,at:Date.now(),source},...previous].slice(0,MAX_TURNS);
  });
 },[]);
 return {liveTranscript,setLiveTranscript,heardTurns,rememberHeard};
}

type Props={
 liveTranscript:string;
 listening:boolean;
 heardTurns:readonly HudHudHeardTurn[];
 onClose?:()=>void;
};

/** All learning requires a second, deliberate member action. The same
 * authenticated, RLS-protected personal-note API is already used elsewhere.
 * A heard transcript is NEVER a global owner directive or a model instruction.
 */
export default function HudHudHeardReview({liveTranscript,listening,heardTurns}:Props){
 const [open,setOpen]=useState(false);
 const [editing,setEditing]=useState<HudHudHeardTurn|null>(null);
 const [note,setNote]=useState("");
 const [saving,setSaving]=useState(false);
 const [notice,setNotice]=useState("");
 const [savedIds,setSavedIds]=useState<number[]>([]);
 const choose=(turn:HudHudHeardTurn)=>{setEditing(turn);setNote(turn.text.slice(0,400));setNotice("")};
 const save=async(event:FormEvent)=>{
  event.preventDefault();
  if(!editing||saving)return;
  const text=note.trim();
  if(!text||text.length>400){setNotice("Write a short note of up to 400 characters.");return}
  setSaving(true);setNotice("");
  try{
   const response=await fetch("/api/hudhud/context",{
    method:"POST",cache:"no-store",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action:"add-note",text})
   });
   const data=await response.json() as {saved?:boolean;error?:string};
   if(!response.ok||!data.saved)throw Error(data.error||"The note wasn't saved.");
   setSavedIds(previous=>[...previous,editing.id]);setEditing(null);
   setNotice("Approved. HudHud can use this private note in your future conversations.");
  }catch(error){
   setNotice(error instanceof Error?error.message:"Could not save the note. Try again.");
  }finally{setSaving(false)}
 };
 const preview=liveTranscript.replace(/\s+/g," ").trim();
 return <div className="hhrRoot">
  {listening&&preview&&<p className="hhrLive" aria-label="Words currently recognized by HudHud" aria-live="off">
   <i aria-hidden="true"/> <span>Hearing:</span> {preview.slice(-115)}
  </p>}
  <button type="button" className="hhrOpen" onClick={()=>setOpen(value=>!value)}
    aria-expanded={open} aria-label="Review what HudHud heard from the microphone">
   <span aria-hidden="true">▤</span> Heard{heardTurns.length? " · "+heardTurns.length:""}
  </button>
  {open&&<section className="hhrPanel" role="dialog" aria-label="Review HudHud voice transcripts">
   <header className="hhrHeader"><div><strong>What HudHud heard</strong><small>Only spoken requests recognized in this visit</small></div>
    <button type="button" aria-label="Close transcript review" onClick={()=>{setOpen(false);setEditing(null)}}>×</button></header>
   <p className="hhrExplanation">HudHud shows live recognized words in your input. This list contains only spoken requests sent to HudHud—not everything said near your microphone. It never stores audio. Saving an instruction is optional and requires your approval.</p>
   <div className="hhrItems">
    {heardTurns.length===0?<p className="hhrEmpty">No submitted voice requests yet. Speak to HudHud to see them here.</p>:
     heardTurns.map(turn=><article className="hhrItem" key={turn.id}>
      <small>{turn.source==="interruption"?"Spoken interruption":"Voice request"} · {new Date(turn.at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</small>
      <p>{turn.text}</p>
      <button type="button" disabled={savedIds.includes(turn.id)} onClick={()=>choose(turn)}>
       {savedIds.includes(turn.id)?"✓ Saved as note":"Review as a memory →"}
      </button>
     </article>)}
   </div>
   {editing&&<form className="hhrReviewForm" onSubmit={save}>
     <label htmlFor="hhrReviewInput">Approve what HudHud should remember</label>
     <textarea id="hhrReviewInput" value={note} maxLength={400} rows={3}
      onChange={event=>setNote(event.target.value)}/>
     <small>Private to your signed-in account. Edit or remove anything before approval. No site-wide changes.</small>
     <div><button type="button" onClick={()=>setEditing(null)} disabled={saving}>Cancel</button>
      <button className="hhrApprove" type="submit" disabled={!note.trim()||saving}>
       {saving?"Saving…":"Approve & remember"}</button></div>
    </form>}
   {notice&&<p className="hhrNotice" role="status">{notice}</p>}
   <p className="hhrFoot">Account chat history is saved only when you turn on “Remember conversations” in HudHud Settings. Approved notes can be reviewed or deleted in your HudHud AI Control Center.</p>
  </section>}
 </div>;
}
