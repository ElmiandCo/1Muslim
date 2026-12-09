"use client";

import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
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
 const clearHeard=useCallback(()=>{setHeardTurns([]);setLiveTranscript("")},[]);
 return {liveTranscript,setLiveTranscript,heardTurns,rememberHeard,clearHeard};
}

export type HudHudVoiceState="listening"|"speaking"|"thinking"|"paused"|"permission"|"unsupported"|"ready";
type Props={
 liveTranscript:string;
 listening:boolean;
 heardTurns:readonly HudHudHeardTurn[];
 state?:HudHudVoiceState;
 voiceOn?:boolean;
 interruptionReady?:boolean;
 onToggleMic?:()=>void;
 onToggleVoice?:()=>void;
 onStopSpeaking?:()=>void;
 onClose?:()=>void;
 /** Search Home has its own green mic button; use a single quiet menu label. */
 compactHomeMenu?:boolean;
};

/** Small, accurate status near the search composer. A deliberate tap reveals
 * voice controls; activity and optional account memory remain separate.
 * Interruptions such as "wait" are commands, NEVER memory suggestions.
 */
const briefCommand=/^(?:hud\s?hud[,.:! ]*)?(?:wait|stop|pause|hold on|resume|continue|cancel|never mind|no|yes)[.!? ]*$/i;
const readable=(turn:HudHudHeardTurn)=>turn.text.replace(/\s+/g," ").trim();
const timeOf=(at:number)=>new Date(at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
export default function HudHudHeardReview({
 liveTranscript,listening,heardTurns,state,voiceOn=true,interruptionReady=false,
 onToggleMic,onToggleVoice,onStopSpeaking,onClose,compactHomeMenu=false
}:Props){
 const [open,setOpen]=useState(false);
 const [expanded,setExpanded]=useState(false);
 const [memoryOpen,setMemoryOpen]=useState(false);
 const [editing,setEditing]=useState<HudHudHeardTurn|null>(null);
 const [note,setNote]=useState("");
 const [saving,setSaving]=useState(false);
 const [notice,setNotice]=useState("");
 const [savedIds,setSavedIds]=useState<number[]>([]);
 const root=useRef<HTMLDivElement>(null);
 const status:HudHudVoiceState=state|| (listening?"listening":"ready");
 const listeningNow=listening&&status!=="speaking";
 const preview=liveTranscript.replace(/\s+/g," ").trim();
 const recent=heardTurns.filter(turn=>!(turn.source==="interruption"&&briefCommand.test(turn.text)));
 const previewRows=expanded?recent.slice(0,6):recent.slice(0,2);
 const candidates=recent.filter(turn=>turn.source==="voice"&&!briefCommand.test(turn.text)&&turn.text.length>12);
 const labels:Record<HudHudVoiceState,string>={
  listening:"Listening",speaking:"Speaking",thinking:"Thinking",
  paused:"Microphone paused",permission:"Tap to enable microphone",
  unsupported:"Voice unavailable",ready:"HudHud ready"
 };
 const choose=(turn:HudHudHeardTurn)=>{
  setEditing(turn);setMemoryOpen(true);setNote(turn.text.slice(0,400));setNotice("");
 };
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(root.current&&!root.current.contains(event.target as Node))setOpen(false)};
  const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){setOpen(false);setEditing(null);onClose?.()}};
  document.addEventListener("pointerdown",outside);
  document.addEventListener("keydown",escape);
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape)};
 },[open,onClose]);
 const save=async(event:FormEvent)=>{
  event.preventDefault();
  if(!editing||saving)return;
  const text=note.trim();
  if(!text||text.length>400){setNotice("Write a short note of up to 400 characters.");return}
  setSaving(true);setNotice("");
  try{
   const response=await fetch("/api/hudhud/context",{
    method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action:"add-note",text})
   });
   const data=await response.json() as {saved?:boolean;error?:string};
   if(!response.ok||!data.saved)throw Error(data.error||"The note wasn't saved.");
   setSavedIds(previous=>[...previous,editing.id]);setEditing(null);
   setNotice("Saved privately. HudHud may use this note in future conversations.");
  }catch(error){
   setNotice(error instanceof Error?error.message:"Could not save the note. Try again.");
  }finally{setSaving(false)}
 };
 return <div ref={root} className={"hhrRoot"+(open?" hhrIsOpen":"")}>
  <button type="button" className="hhrOpen" onClick={()=>setOpen(value=>!value)}
   aria-expanded={open} aria-label={"HudHud "+labels[status]+". Open voice controls and recent requests"}>
   {!compactHomeMenu&&<i className={"hhrDot"+(status==="listening"||listening?" isListening":"")+(status==="speaking"?" isSpeaking":"")} aria-hidden="true"/>}
   <span className="hhrState">{compactHomeMenu?"Say anything":labels[status]}</span>
   {!compactHomeMenu&&(interruptionReady&&status==="speaking"?<span className="hhrCue">say “wait”</span>:
    listeningNow&&preview?<span className="hhrLivePreview" aria-label="Live recognized words">{preview.slice(-42)}</span>:
    status==="listening"?<span className="hhrCue">ask anything</span>:
    status==="ready"?<span className="hhrCue">tap for controls</span>:null)}
   <span className="hhrChevron" aria-hidden="true">{open?"⌃":"⌄"}</span>
  </button>
  {open&&<section className="hhrPanel" role="dialog" aria-label="HudHud voice controls and activity" aria-modal="false">
   <header className="hhrHeader">
    <div><strong>HudHud</strong><small>Voice controls</small></div>
    <button type="button" className="hhrClose" aria-label="Close HudHud controls" onClick={()=>{setOpen(false);setEditing(null);onClose?.()}}>×</button>
   </header>
   <div className="hhrControlRow" role="group" aria-label="HudHud voice controls">
    {onToggleMic&&<button type="button" className="hhrAction hhrActionMic" onClick={onToggleMic}
      aria-pressed={listening} aria-label={listening?"Pause microphone":"Start microphone"}>
      <span className="hhrActionIcon" aria-hidden="true">{listening?
       <svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4.5" height="15" rx="1.5"/><rect x="13.5" y="4.5" width="4.5" height="15" rx="1.5"/></svg>:
       <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-4 0h8"/></svg>}</span>
      <span>{listening?"Pause mic":"Start mic"}</span>
     </button>}
    {onToggleVoice&&<button type="button" className="hhrAction hhrActionVoice" onClick={onToggleVoice}
      aria-pressed={voiceOn} aria-label={voiceOn?"Mute HudHud's voice":"Enable HudHud's voice"}>
      <span className="hhrActionIcon" aria-hidden="true">
       <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9h4l5-4v14l-5-4H4z"/>
        {voiceOn?<><path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></>:
         <path d="m17 9 5 6m0-6-5 6"/>}
       </svg>
      </span>
      <span>{voiceOn?"Voice on":"Voice off"}</span>
     </button>}
    {status==="speaking"&&onStopSpeaking&&<button type="button" className="hhrAction hhrActionStop" onClick={onStopSpeaking}>
      <span className="hhrActionIcon" aria-hidden="true">
       <svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
      </span><span>Stop speaking</span>
     </button>}
   </div>
   <div className="hhrSections">
    <section className="hhrGroup" aria-label="Recent voice requests">
     <button className="hhrGroupHeading" type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>
      <span>Recent activity</span>
      {recent.length>0&&<small>{recent.length} {recent.length===1?"request":"requests"}</small>}
      <span aria-hidden="true" className="hhrGroupArrow">{expanded?"−":"+"}</span>
     </button>
     <div className="hhrItems">
      {recent.length===0?<p className="hhrEmpty">Your recent voice requests will appear here.</p>:
       previewRows.map(turn=><div className="hhrItem" key={turn.id}>
        <span className="hhrTime">{timeOf(turn.at)}</span>
        <span className="hhrRequest">{readable(turn)}</span>
       </div>)}
     </div>
    </section>
    <section className="hhrGroup hhrMemory" aria-label="Optional memory">
     <button className="hhrGroupHeading" type="button" aria-expanded={memoryOpen} onClick={()=>{setMemoryOpen(v=>!v);setEditing(null);setNotice("")}}>
      <span>Memory</span><small>Optional</small><span aria-hidden="true" className="hhrGroupArrow">{memoryOpen?"−":"+"}</span>
     </button>
     {memoryOpen&&<div className="hhrMemoryBody">
      <p>Only save something you want HudHud to remember. Voice requests aren't saved as notes automatically.</p>
      {!editing&&candidates.length>0&&<div className="hhrMemoryChoices" aria-label="Choose a voice request to save">
       {candidates.slice(0,3).map(turn=><button type="button" key={turn.id}
        disabled={savedIds.includes(turn.id)} onClick={()=>choose(turn)}>
        <span>{readable(turn).slice(0,70)}</span><small>{savedIds.includes(turn.id)?"Saved":"Save note ↗"}</small>
       </button>)}
      </div>}
      {candidates.length===0&&!editing&&<small className="hhrEmptyNote">Ask HudHud a question by voice first. Commands such as “wait” are not memory.</small>}
      {editing&&<form className="hhrReviewForm" onSubmit={save}>
       <label htmlFor="hhrReviewInput">What should HudHud remember?</label>
       <textarea id="hhrReviewInput" value={note} maxLength={400} rows={3}
        onChange={event=>setNote(event.target.value)}/>
       <small>Private to your account. Edit before approval. No site-wide changes.</small>
       <div><button type="button" onClick={()=>setEditing(null)} disabled={saving}>Cancel</button>
        <button type="submit" className="hhrApprove" disabled={!note.trim()||saving}>{saving?"Saving…":"Approve & remember"}</button>
       </div>
      </form>}
      {notice&&<p className="hhrNotice" role="status">{notice}</p>}
      <p className="hhrFoot">Account chat history is saved only when you turn on “Remember conversations” in HudHud Settings. Saved notes can be reviewed or deleted in your HudHud AI Control Center.</p>
     </div>}
    </section>
   </div>
   <p className="hhrPrivacy">This visit only · No audio recordings saved</p>
  </section>}
 </div>;
}
