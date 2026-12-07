"use client";
import Link from "next/link";
import {useEffect,useRef,useState,type ChangeEvent,type DragEvent,type FormEvent} from "react";
import {hudHudLanguage,setHudHudLanguage,HUDHUD_LANGUAGE_EVENT,type HudHudLanguage} from "../lib/hudhud-language-preference";
import {HOME_MESSENGER_DRAFT_KEY} from "../lib/home-messenger-draft";
import {hudHudPrepareVisualFile,type HudHudVisualAttachment} from "../lib/hudhud-visual-media";

type Props={
 onSendMessage:(text:string)=>void;
 onSendAttachment?:(text:string,media:HudHudVisualAttachment)=>void;
 onMicrophone:()=>void;
 listening:boolean;
};
const REACTIONS=[
 {emoji:"❤️",label:"Heart"},
 {emoji:"😂",label:"Laugh"},
 {emoji:"👍",label:"Thumbs up"},
 {emoji:"☝️",label:"Point up"},
] as const;

/** Photos and video are prepared locally; the user chooses Send before any AI transmission. */
export default function HudHudMessengerComposer({
 onSendMessage,onSendAttachment,onMicrophone,listening
}:Props){
 const [draft,setDraft]=useState("");
 const [file,setFile]=useState<File|null>(null);
 const [visual,setVisual]=useState<HudHudVisualAttachment|null>(null);
 const [preparingVisual,setPreparingVisual]=useState(false);
 const prepareEpoch=useRef(0);
 const [filePreview,setFilePreview]=useState("");
 const [notice,setNotice]=useState("");
 const [language,setLanguage]=useState<HudHudLanguage>("en");
 const input=useRef<HTMLTextAreaElement>(null);
 const [picker,setPicker]=useState(false);
 const cameraInput=useRef<HTMLInputElement>(null);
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
  const epoch=++prepareEpoch.current;
  setFile(selected);setVisual(null);setPreparingVisual(true);
  setNotice("Preparing private "+(selected.type.startsWith("video/")?"video frames":"photo")+" on this device…");
  void hudHudPrepareVisualFile(selected).then(result=>{
   if(prepareEpoch.current!==epoch)return;
   setVisual(result);
   setNotice(result.kind==="video"?
    "Video ready: "+result.frames.length+" stills. Send shares these with OpenAI without audio.":
    "Photo ready. Send shares the image with OpenAI for analysis.");
  }).catch(error=>{
   if(prepareEpoch.current!==epoch)return;
   setFile(null);setVisual(null);
   setNotice(error instanceof Error?error.message:"Cannot process this file.");
  }).finally(()=>{if(prepareEpoch.current===epoch)setPreparingVisual(false)});
 };
 const attach=(event:ChangeEvent<HTMLInputElement>)=>{
  chooseFile(event.target.files?.[0]);
  event.target.value="";
 };
 const send=(event?:FormEvent)=>{
  event?.preventDefault();
  const value=draft.trim().slice(0,1200);
  if(file){
   if(preparingVisual){setNotice("Preparing your media. The Send button will become available.");return;}
   if(!visual||!onSendAttachment){setNotice("HudHud media analysis is not available here.");return;}
   const message=value||(visual.kind==="video"?
    "Summarize the visible scenes in this video.":"What can you see in this photo?");
   onSendAttachment(message,visual);
   prepareEpoch.current++;
   setFile(null);setVisual(null);setDraft("");setNotice("");
   return;
  }
  if(!value)return;
  onSendMessage(value);
  setDraft("");setNotice("");
 };
 const drop=(event:DragEvent)=>{
  if(!event.dataTransfer.files?.length)return;
  event.preventDefault();chooseFile(event.dataTransfer.files[0]);
 };
 return <section className="shcMessengerComposer" aria-label="HudHud Messenger controls"
  onDragOver={event=>{if(event.dataTransfer.types.includes("Files"))event.preventDefault()}}
  onDrop={drop}>
  <div className="shcMessengerReactions" aria-label="Insert a reaction or open HudHud controls">
   <div className="shcMessengerReactionChoices">{REACTIONS.map(reaction=>
    <button type="button" key={reaction.label} aria-label={"Insert "+reaction.label+" reaction"}
     onClick={()=>{setDraft(old=>(old+" "+reaction.emoji).trim());input.current?.focus()}}>
     <span aria-hidden="true">{reaction.emoji}</span>
    </button>)}</div>
   <div className="shcMessengerActionChoices">
    <Link href="/messages?home=draft" className="shcMessengerAction" onClick={prepareMessengerDraft}
     aria-label="Open member Messenger with your unsent draft">💬 <span>Messages</span></Link>
    <button type="button" className="shcMessengerAction shcMessengerLanguage" onClick={switchLanguage}
     aria-label={language==="ar"?"Switch HudHud back to English":"Switch HudHud to Arabic"}
     title={language==="ar"?"Switch to English":"Switch to Arabic"}>{language==="ar"?"EN":"عربي"}</button>
   </div>
  </div>
  {file&&<div className="shcMessengerImageAttachment">
   {filePreview&&(file.type.startsWith("video/")?<video src={filePreview} controls muted playsInline preload="metadata" aria-label={"Selected video: "+file.name}/>:<img src={filePreview} alt={"Selected image: "+file.name}/>)}
   <span>{file.name}</span>
   <button type="button" onClick={()=>{prepareEpoch.current++;setFile(null);setVisual(null);setPreparingVisual(false);setNotice("")}} aria-label="Remove attached media">×</button>
  </div>}
  {picker&&<div role="group" aria-label="Choose media source" style={{display:"flex",gap:8,justifyContent:"center",paddingBlock:6}}>
   <button type="button" className="shcMessengerAction" onClick={()=>{setPicker(false);cameraInput.current?.click()}}>Take photo</button>
   <button type="button" className="shcMessengerAction" onClick={()=>{setPicker(false);fileInput.current?.click()}}>Choose file</button>
   <button type="button" className="shcMessengerAction" onClick={()=>setPicker(false)}>Cancel</button>
  </div>}
  <form className="shcMessengerInputRow" onSubmit={send}>
   <Link href="/create" aria-label="Open Posts Creator Studio" title="Open Posts Creator Studio" className="shcMessengerIcon">
    <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h4l2-3h5l2 3h3v13H4z"/><circle cx="12" cy="13" r="3.6"/></svg>
   </Link>
   <textarea ref={input} className="shcMessengerInput" rows={1} value={draft}
    placeholder="Message…" aria-label="Message HudHud"
    onChange={e=>setDraft(e.target.value.slice(0,1200))}
    onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){
     event.preventDefault();send();
    }}}/>
   <input hidden type="file" ref={cameraInput} capture="environment" accept="image/*" onChange={attach} aria-label="Take a photo to review before sending"/>
   <input ref={fileInput} className="shcMessengerFileInput" type="file" accept="image/*,video/mp4,video/webm,video/quicktime"
    onChange={attach} aria-label="Choose a photo or short video to attach" tabIndex={-1}/>
   <button type="button" className="shcMessengerIcon" aria-label="Attach a photo or video" title="Attach a photo or video"
    aria-expanded={picker} onClick={()=>setPicker(open=>!open)}>＋</button>
   <button type="button" className="shcMessengerIcon" aria-label={listening?"Microphone listening":"Start microphone"}
    aria-pressed={listening} title="HudHud microphone" onClick={onMicrophone}>
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v4m-4 0h8"/></svg>
   </button>
   <button type="submit" className="shcMessengerSend" aria-label="Send message" disabled={preparingVisual||(!draft.trim()&&!visual)}>
    ➤
   </button>
  </form>
  {notice&&<p className="shcMessengerAttachmentNotice" role="status">{notice}</p>}
 </section>;
}
