"use client";

import {useEffect,useId,useRef,useState,type KeyboardEvent as ReactKeyboardEvent} from "react";
import {createPortal} from "react-dom";
import {hudHudLanguage,setHudHudLanguage,HUDHUD_LANGUAGE_EVENT,type HudHudLanguage} from "../lib/hudhud-language-preference";
import {hudHudQuickMenuPosition} from "../lib/hudhud-language-quick-menu";
import "./hudhud-language-quick-menu.css";

/** Mount as the existing Home HudHud heading label, without adding a new
 * microphone, scene, command center, server request, or settings panel.
 * e.g. <HudHudLanguageQuickMenu label={status}/> inside .shcVoiceHeading.
 */
export default function HudHudLanguageQuickMenu({label="HudHud"}:{label?:string}){
 const [open,setOpen]=useState(false);
 const [language,setLanguage]=useState<HudHudLanguage>("auto");
 const [position,setPosition]=useState({left:8,top:8});
 const trigger=useRef<HTMLButtonElement|null>(null);
 const menu=useRef<HTMLDivElement|null>(null);
 const id=useId();
 const close=(restoreFocus=false)=>{
  setOpen(false);
  if(restoreFocus)trigger.current?.focus();
 };
 useEffect(()=>{
  setLanguage(hudHudLanguage());
  const sync=()=>setLanguage(hudHudLanguage());
  window.addEventListener(HUDHUD_LANGUAGE_EVENT,sync);
  return()=>window.removeEventListener(HUDHUD_LANGUAGE_EVENT,sync);
 },[]);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{
   const node=event.target;
   if(!(node instanceof Node))return;
   if(!menu.current?.contains(node)&&!trigger.current?.contains(node))close();
  };
  const escape=(event:globalThis.KeyboardEvent)=>{
   if(event.key==="Escape"){event.preventDefault();close(true)}
  };
  const dismissOnScroll=()=>close();
  document.addEventListener("pointerdown",outside,true);
  document.addEventListener("keydown",escape);
  window.addEventListener("resize",dismissOnScroll);
  window.addEventListener("scroll",dismissOnScroll,true);
  const focus=window.requestAnimationFrame(()=>menu.current?.querySelector<HTMLButtonElement>('[data-hudhud-lang="en"]')?.focus());
  return()=>{
   document.removeEventListener("pointerdown",outside,true);
   document.removeEventListener("keydown",escape);
   window.removeEventListener("resize",dismissOnScroll);
   window.removeEventListener("scroll",dismissOnScroll,true);
   window.cancelAnimationFrame(focus);
  };
 },[open]);
 const toggle=()=>{
  if(open){close();return}
  const element=trigger.current;
  if(!element)return;
  const rect=element.getBoundingClientRect();
  setPosition(hudHudQuickMenuPosition(rect,{width:window.innerWidth,height:window.innerHeight}));
  setLanguage(hudHudLanguage());
  setOpen(true);
 };
 const choose=(value:"en"|"ar")=>{
  setHudHudLanguage(value);
  setLanguage(value);
  // Owner wants the tiny selector to remain until outside tap or X.
 };
 const onRadioKey=(event:ReactKeyboardEvent<HTMLButtonElement>,value:"en"|"ar")=>{
  if(event.key!=="ArrowDown"&&event.key!=="ArrowUp"&&event.key!=="ArrowRight"&&event.key!=="ArrowLeft")return;
  event.preventDefault();
  const next=value==="en"?"ar":"en";
  choose(next);
  menu.current?.querySelector<HTMLButtonElement>(`[data-hudhud-lang="${next}"]`)?.focus();
 };
 return <>
  <button ref={trigger} type="button" className="hudhudQuickLanguageTrigger"
   aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id:undefined}
   aria-label="HudHud language settings" title="HudHud language"
   onClick={event=>{event.stopPropagation();toggle()}}>
   {label}
  </button>
  {open&&typeof document!=="undefined"&&createPortal(
   <div ref={menu} id={id} className="hudhudQuickLanguagePopup"
    role="dialog" aria-label="HudHud language" style={{left:position.left,top:position.top}}
    onClick={event=>event.stopPropagation()}>
    <div className="hudhudQuickLanguageTop">
     <strong>Language</strong>
     <button type="button" className="hudhudQuickLanguageClose" aria-label="Close language settings"
      onClick={()=>close(true)}>×</button>
    </div>
    <div role="radiogroup" aria-label="HudHud speaking language" className="hudhudQuickLanguageChoices">
     <button type="button" role="radio" data-hudhud-lang="en" aria-checked={language==="en"}
      lang="en" onClick={()=>choose("en")} onKeyDown={event=>onRadioKey(event,"en")}>
      <span>English</span><span aria-hidden="true" className="hudhudQuickLanguageIndicator">{language==="en"?"✓":""}</span>
     </button>
     <button type="button" role="radio" data-hudhud-lang="ar" aria-checked={language==="ar"}
      lang="ar" onClick={()=>choose("ar")} onKeyDown={event=>onRadioKey(event,"ar")}>
      <span>العربية</span><span aria-hidden="true" className="hudhudQuickLanguageIndicator">{language==="ar"?"✓":""}</span>
     </button>
    </div>
   </div>,document.body)}
 </>;
}
