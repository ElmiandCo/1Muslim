"use client";

import {useEffect,useRef,useState,type FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {HUDHUD_LANGUAGE_EVENT,hudHudLanguage,setHudHudLanguage,type HudHudLanguage} from "../lib/hudhud-language-preference";
import {HOME_MESSENGER_DRAFT_KEY} from "../lib/home-messenger-draft";
import "./home-messenger-composer.css";

type Props={onAskHudHud?:(text:string)=>void;onStartHudHudVoice?:()=>void};
const quickReactions=["❤️","😂","👍","☝️"] as const;

/** Home's compact functional entry to the EXISTING member Messenger.
 * There is no recipient on Home, so never pretend a DM was sent. Drafts are
 * handed to /messages and can only be sent after a person is selected there.
 * HudHud AI instead invokes the existing Home question path, not a DM. */
export default function HomeMessengerComposer({onAskHudHud,onStartHudHudVoice}:Props){
 const router=useRouter(),input=useRef<HTMLInputElement>(null);
 const [draft,setDraft]=useState("");
 const [mode,setMode]=useState<"message"|"hudhud">("message");
 const [language,setLanguage]=useState<HudHudLanguage>("auto");
 const [emojiMenu,setEmojiMenu]=useState(false);
 const [notice,setNotice]=useState("");
 useEffect(()=>{
  const update=()=>setLanguage(hudHudLanguage());
  update();window.addEventListener(HUDHUD_LANGUAGE_EVENT,update);
  return()=>window.removeEventListener(HUDHUD_LANGUAGE_EVENT,update);
 },[]);
 const append=(emoji:string)=>{setDraft(previous=>(previous+emoji).slice(0,600));input.current?.focus();};
 const handoff=(action:"draft"|"photo"|"tools"|"voice"="draft")=>{
  try{sessionStorage.setItem(HOME_MESSENGER_DRAFT_KEY,draft.slice(0,600))}catch{}
  router.push("/messages?home="+encodeURIComponent(action));
 };
 const submit=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  if(mode==="hudhud"){
   if(!draft.trim()){input.current?.focus();return}
   if(!onAskHudHud){setNotice("Open Search to ask HudHud.");return}
   onAskHudHud(draft.trim());setDraft("");setNotice("");return;
  }
  // No recipient in the Home composer: do not send to an unknown user.
  handoff();
 };
 const languageButton=()=>{
  const next:HudHudLanguage=language==="ar"?"en":"ar";
  setHudHudLanguage(next);
  setLanguage(next);
  setNotice(next==="ar"?"HudHud language: العربية":"HudHud language: English");
 };
 return <div className="hmcHomeMessenger" role="region" aria-label="Messenger quick composer below HudHud">
  <div className="hmcTopRail" aria-label="Messenger quick actions">
   <div className="hmcReactions" role="group" aria-label="Add a reaction to your message">
    {quickReactions.map(emoji=><button key={emoji} type="button" className="hmcReaction"
     aria-label={"Add "+emoji+" to message"} title="Add to message" onClick={()=>append(emoji)}>{emoji}</button>)}
   </div>
   <span className="hmcDivider" aria-hidden="true"/>
   <button type="button" className={"hmcShortcut"+(mode==="hudhud"?" isSelected":"")}
    aria-pressed={mode==="hudhud"} title={mode==="hudhud"?"Tap again to return to Messenger":"Ask HudHud instead of a member"}
    onClick={()=>{setMode(value=>value==="hudhud"?"message":"hudhud");input.current?.focus()}}>
    ✦ HudHud AI
   </button>
   <Link className="hmcShortcut" href="/quran-library" aria-label="Open Qur’an reader">📖 Qur’an</Link>
   <button type="button" className="hmcLanguage" onClick={languageButton}
    aria-label={language==="ar"?"Switch HudHud to English":"Switch HudHud to Arabic"}
    title={language==="ar"?"Switch to English":"Switch to Arabic"}>{language==="ar"?"EN":"عربي"}</button>
  </div>
  <form className="hmcCompose" onSubmit={submit} aria-label="Quick message or HudHud question">
   <button className="hmcRound" type="button" aria-label="Open Messenger photo attachment"
    title="Choose a conversation to attach a photo" onClick={()=>handoff("photo")}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h4l2-2h4l2 2h4v12H4z"/><circle cx="12" cy="13" r="3.3"/></svg>
   </button>
   <input ref={input} className="hmcInput" value={draft} onChange={event=>setDraft(event.target.value)}
    onFocus={()=>setNotice("")} maxLength={600} autoComplete="off"
    aria-label={mode==="hudhud"?"Ask HudHud a question":"Draft a Messenger message"}
    placeholder={mode==="hudhud"?"Ask HudHud…":"Message…"} enterKeyHint="send"/>
   <button className="hmcRound" type="button" title="More Messenger attachments" aria-label="Open Messenger attachments" onClick={()=>handoff("tools")}>＋</button>
   <button className="hmcRound" type="button" title="Emoji" aria-label={emojiMenu?"Close emoji choices":"Choose an emoji"}
    aria-expanded={emojiMenu} onClick={()=>setEmojiMenu(open=>!open)}>☺</button>
   <button className="hmcRound" type="button" title="Voice message" aria-label="Open Messenger voice message"
    onClick={()=>{if(mode==="hudhud"&&onStartHudHudVoice)onStartHudHudVoice();else handoff("voice")}}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M8 21h8"/></svg>
   </button>
   <button className="hmcSend" type="submit"
    aria-label={mode==="hudhud"?"Ask HudHud":"Continue to Messenger to choose a recipient and send"}
    title={mode==="hudhud"?"Ask HudHud":"Choose recipient in Messenger"}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 20 18-8L3 4l3.5 8L3 20zM6.5 12H21"/></svg>
   </button>
  </form>
  {emojiMenu&&<div className="hmcEmojiRow" aria-label="Extra emoji choices">
   {["😊","🥹","🤲","❤️","🌸","✨"].map(emoji=><button type="button" key={emoji} onClick={()=>{append(emoji);setEmojiMenu(false)}} aria-label={"Add "+emoji}>{emoji}</button>)}
  </div>}
  {notice&&<span className="hmcStatus" role="status">{notice}</span>}
 </div>;
}
