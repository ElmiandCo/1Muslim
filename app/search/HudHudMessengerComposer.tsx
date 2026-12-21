"use client";
import Link from "next/link";
import {useEffect,useId,useRef,useState,type ChangeEvent,type DragEvent,type FormEvent} from "react";
import {hudHudLanguage,setHudHudLanguage,HUDHUD_LANGUAGE_EVENT,type HudHudLanguage} from "../lib/hudhud-language-preference";
import {HOME_MESSENGER_DRAFT_KEY} from "../lib/home-messenger-draft";
import {animateHudHudPage} from "./hudhud-page-motion";

type Props={
 onSendMessage:(text:string)=>void;
 onMicrophone:()=>void;
 listening:boolean;
};
const REACTIONS=[
 {emoji:"❤️",label:"Heart"},
 {emoji:"😂",label:"Laugh"},
 {emoji:"👍",label:"Thumbs up"},
 {emoji:"☝️",label:"Point up"},
] as const;
const MAX_LOCAL_IMAGE_SIZE=10*1024*1024;

/** The selected photo is kept only in this browser component. No silent upload. */
export default function HudHudMessengerComposer({
 onSendMessage,onMicrophone,listening
}:Props){
 const [toolsOpen,setToolsOpen]=useState(false);
 const toolsId=useId();
 const toggle=useRef<HTMLButtonElement>(null);
 const [draft,setDraft]=useState("");
 const [file,setFile]=useState<File|null>(null);
 const [filePreview,setFilePreview]=useState("");
 const [notice,setNotice]=useState("");
 const [language,setLanguage]=useState<HudHudLanguage>("en");
 const input=useRef<HTMLTextAreaElement>(null);
 const fileInput=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  const sync=()=>setLanguage(hudHudLanguage());
  sync();window.addEventListener(HUDHUD_LANGUAGE_EVENT,sync);
  return()=>window.removeEventListener(HUDHUD_LANGUAGE_EVENT,sync);
 },[]);
 const switchLanguage=()=>{
  const next:HudHudLanguage=language==="ar"?"en":"ar";
  setHudHudLanguage(next);
  setNotice(next==="ar"?"HudHud now responds in Arabic. Tap EN to return to English.":"HudHud now responds in English.");
 };
 const prepareMessengerDraft=()=>{
  // The Home composer never sends private messages without a recipient.
  // Only the unsent text crosses the route; the user chooses a thread.
  try{sessionStorage.setItem(HOME_MESSENGER_DRAFT_KEY,draft.slice(0,1200))}catch{}
 };
 useEffect(()=>{
  if(!file){setFilePreview("");return;}
  const objectUrl=URL.createObjectURL(file);
  setFilePreview(objectUrl);
  return()=>URL.revokeObjectURL(objectUrl);
 },[file]);
 const chooseFile=(selected:File|undefined)=>{
  if(!selected)return;
  if(!selected.type.startsWith("image/")||selected.size>MAX_LOCAL_IMAGE_SIZE){
   setNotice("Choose an image under 10 MB.");return;
  }
  setToolsOpen(false);setFile(selected);setNotice("Photo ready on this device. No image was uploaded.");
 };
 const attach=(event:ChangeEvent<HTMLInputElement>)=>{
  chooseFile(event.target.files?.[0]);
  event.target.value="";
 };
 const send=(event?:FormEvent)=>{
  event?.preventDefault();
  // Existing HudHud search accepts text only. Never pretend the image reached AI.
  if(file){
   setNotice("Image preview only. Remove it to send text, or open Creator Studio using the camera.");
   return;
  }
  const value=draft.trim().slice(0,1200);
  if(!value)return;
  input.current?.blur();animateHudHudPage("scroll-top");
  onSendMessage(value);
  setDraft("");setNotice("");setToolsOpen(false);
 };
 const drop=(event:DragEvent)=>{
  if(!event.dataTransfer.files?.length)return;
  event.preventDefault();chooseFile(event.dataTransfer.files[0]);
 };
 return <section className="shcMessengerComposer" aria-label="HudHud Messenger controls"
  onKeyDown={event=>{
   if(toolsOpen&&event.key==="Escape"){
    event.stopPropagation();setToolsOpen(false);toggle.current?.focus();
   }
  }}
  onDragOver={event=>{if(event.dataTransfer.types.includes("Files"))event.preventDefault()}}
  onDrop={drop}>
  {file&&<div className="shcMessengerImageAttachment">
   {filePreview&&<img src={filePreview} alt={"Selected image: "+file.name}/>}
   <span>{file.name}</span>
   <button type="button" onClick={()=>{setFile(null);setNotice("")}} aria-label="Remove attached image">×</button>
  </div>}
  <form className="shcMessengerInputRow" onSubmit={send}>
   <button ref={toggle} type="button" className="shcMessengerIcon shcToolsToggle"
    aria-expanded={toolsOpen} aria-controls={toolsId}
    aria-label={toolsOpen?"Close message tools":"Open message tools"}
    onClick={()=>setToolsOpen(open=>!open)}>
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M12 4v16M4 12h16"/></svg>
   </button>
   <textarea ref={input} className="shcMessengerInput" rows={1} value={draft}
    dir="auto" placeholder="Message HudHud" aria-label="Message HudHud"
    onChange={e=>setDraft(e.target.value.slice(0,1200))}
    onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){
     event.preventDefault();send();
    }}}/>
   <input ref={fileInput} className="shcMessengerFileInput" type="file" accept="image/*"
    onChange={attach} aria-label="Choose an image to attach" tabIndex={-1}/>
   <button type="button" className="shcMessengerIcon" aria-label={listening?"Microphone listening":"Start microphone"}
    aria-pressed={listening} title="HudHud microphone" onClick={onMicrophone}>
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v4m-4 0h8"/></svg>
   </button>
   <button type="submit" className="shcMessengerSend" aria-label="Send message" disabled={!draft.trim()&&!file}>
    <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>
   </button>
  </form>
  <div id={toolsId} className="shcMessengerReactions" hidden={!toolsOpen} role="group" aria-label="Insert a reaction or open HudHud controls">
   <div className="shcMessengerReactionChoices">{REACTIONS.map(reaction=>
    <button type="button" key={reaction.label} aria-label={"Insert "+reaction.label+" reaction"}
     onClick={()=>{setDraft(old=>(old+" "+reaction.emoji).trim());setToolsOpen(false);input.current?.focus()}}>
     <span aria-hidden="true">{reaction.emoji}</span>
    </button>)}</div>
   <div className="shcMessengerActionChoices">
   <Link href="/create" aria-label="Open Posts Creator Studio" title="Open Posts Creator Studio" className="shcMessengerIcon">
    <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h4l2-3h5l2 3h3v13H4z"/><circle cx="12" cy="13" r="3.6"/></svg>
   </Link>
    <button type="button" className="shcMessengerIcon" aria-label="Attach an image" title="Attach an image"
     onClick={()=>fileInput.current?.click()}>
     <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-4 3 2 5-6 5 6"/></svg>
    </button>
    <Link href="/messages?home=draft" className="shcMessengerAction" onClick={prepareMessengerDraft}
     aria-label="Open member Messenger with your unsent draft">💬 <span>Messages</span></Link>
    <button type="button" className="shcMessengerAction shcMessengerLanguage" onClick={switchLanguage}
     aria-label={language==="ar"?"Switch HudHud back to English":"Switch HudHud to Arabic"}
     title={language==="ar"?"Switch to English":"Switch to Arabic"}>{language==="ar"?"EN":"عربي"}</button>
   </div>
  </div>
  {notice&&<p className="shcMessengerAttachmentNotice" role="status">{notice}</p>}
 </section>;
}
