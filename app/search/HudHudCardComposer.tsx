"use client";
import {useEffect,useRef,type FormEvent} from "react";
import "./hudhud-card-composer.css";

export type HudHudInlineComposer={
 active:boolean;draft:string;speechText:string;listening:boolean;disabled?:boolean;
 onChange:(value:string)=>void;onSend:()=>void;onClose:()=>void;onMicrophone:()=>void;
};
export default function HudHudCardComposer({active,draft,speechText,listening,disabled,onChange,onSend,onClose,onMicrophone}:HudHudInlineComposer){
 const input=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{
  if(!active)return;
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";
  const reveal=()=>input.current?.scrollIntoView({block:"nearest",behavior:motion});
  const timer=window.setTimeout(()=>{input.current?.focus({preventScroll:true});reveal()},70);
  const viewport=window.visualViewport;
  viewport?.addEventListener("resize",reveal);
  return()=>{window.clearTimeout(timer);viewport?.removeEventListener("resize",reveal)};
 },[active]);
 if(!active)return null;
 const send=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();if(draft.trim()&&!disabled)onSend()};
 return <form className="hhInlineComposer" aria-label="Write directly in HudHud's lower card" onSubmit={send}>
   <header className="hhInlineComposerHeader">
    <span><i aria-hidden="true"/> Your message to HudHud</span>
    <button type="button" onClick={onClose} aria-label="Close writing canvas and return to presentation">×</button>
   </header>
   <textarea ref={input} rows={5} maxLength={900} aria-label="Type your message directly in the HudHud card"
    value={draft} placeholder="Ask HudHud anything…" autoComplete="off" spellCheck
    onChange={event=>onChange(event.target.value)}
    onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing&&window.matchMedia("(pointer:fine)").matches){event.preventDefault();if(draft.trim()&&!disabled)onSend()}}}/>
   {speechText.trim()&&<p className="hhInlineComposeInterim" role="status" aria-live="polite"><span aria-hidden="true">◉ </span>{speechText}</p>}
   <footer><button className="hhInlineComposeMic" type="button" onClick={onMicrophone} aria-label={listening?"Pause voice dictation":"Start voice dictation"} aria-pressed={listening}>
     <span aria-hidden="true">{listening?"◉":"♩"}</span> {listening?"Listening…":"Voice to text"}
    </button>
    <span className="hhInlineComposeCount" aria-label={draft.length+" of 900 characters"}>{draft.length} / 900</span>
    <button className="hhInlineComposeSend" type="submit" disabled={!draft.trim()||disabled} aria-label="Send your message to HudHud">↑</button>
   </footer>
  </form>;
}
