"use client";
import {useEffect,useRef,useState,type ChangeEvent,type FormEvent,type PointerEvent} from "react";
import HudHudConversationRibbon from "./HudHudConversationRibbon";
import {animateHudHudPage} from "./hudhud-page-motion";
import "./hudhud-light-keyboard.css";
import {applyWritingSpeech,editWritingDraft,undoWritingDraft,tidyWritingDraft,emptyWritingDraft,WRITING_SPEECH_EVENT,claimWritingSpeech,endWritingDictation} from "../lib/hudhud-writing-draft";
import "./hudhud-writing-keyboard.css";
import {isHudHudDirectTypingKey} from "../lib/hudhud-desktop-typing";

const DESKTOP_KEYBOARD_QUERY="(min-width: 1024px) and (pointer: fine)";
const LETTERS=["qwertyuiop","asdfghjkl","zxcvbnm"];
const SYMBOLS=["1234567890","@#$%&*()-","!?.,:;/'"];
const EMOJI=["😊","❤️","😂","👍","✨","🤔","🤲","☝️","🌙","📚","💚","👋","🙏","🌍","✅"];
const LIMIT=1800;
const MAX_IMAGE=10*1024*1024;
type Props={idle:boolean;available:boolean;searchKey:string;listening:boolean;onSend:(text:string)=>void;onHistory:()=>void;
 compact?:boolean;response?:string;transcript?:string;preparing?:boolean;speaking?:boolean;permissionReady?:boolean;micNotice?:string;onTalk?:()=>void;onExpand?:()=>void;onNavigate?:(direction:1|-1)=>void;presentationActive?:boolean};

export default function HudHudLightKeyboard({idle,available,searchKey,listening,onSend,onHistory,compact=false,response="",transcript="",preparing=false,speaking=false,permissionReady=true,micNotice="",onTalk,onExpand,onNavigate,presentationActive=false}:Props){
 const [writing,setWriting]=useState(emptyWritingDraft);
 const draft=writing.text;
 const [drafting,setDrafting]=useState(false),[interim,setInterim]=useState("");
 const [talkIntent,setTalkIntent]=useState(false);
 useEffect(()=>{if(!talkIntent)return;if(listening||speaking||preparing){setTalkIntent(false);return}const timer=window.setTimeout(()=>setTalkIntent(false),3000);return()=>window.clearTimeout(timer)},[talkIntent,listening,speaking,preparing]);
 const [dictating,setDictating]=useState(false);
 const [keyPop,setKeyPop]=useState<{key:string;seq:number}|null>(null);
 const popTimer=useRef<ReturnType<typeof setTimeout>|null>(null),popSeq=useRef(0);
 const draftingRef=useRef<symbol|null>(null);
 const begin=()=>{setDrafting(true);setMode("keys")};
 const stopDraftDictation=()=>{endWritingDictation(draftingRef.current);draftingRef.current=null;setDictating(false);setInterim("")};
 const finishDraft=()=>{stopDraftDictation();setDrafting(false);setNative(false)};
 const setDraft=(next:string|((old:string)=>string))=>setWriting(old=>editWritingDraft(old,typeof next==="function"?next(old.text):next));
 const flash=(key:string)=>{if(popTimer.current)clearTimeout(popTimer.current);setKeyPop({key,seq:++popSeq.current});popTimer.current=setTimeout(()=>setKeyPop(null),230)};
 const [desktopEcho,setDesktopEcho]=useState<{key:string;row:number;column:number;seq:number}|null>(null);
 const echoTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{
  const onKey=(event:KeyboardEvent)=>{
   if(event.ctrlKey||event.metaKey||event.altKey||event.repeat||event.key.length!==1||document.hidden)return;
   const key=event.key.toLowerCase();
   const row=LETTERS.findIndex(line=>line.includes(key));
   if(row<0)return;
   const target=event.target;
   if(target instanceof HTMLElement&&(target.isContentEditable||target.closest('[role="dialog"]')))return;
   if(!window.matchMedia(DESKTOP_KEYBOARD_QUERY).matches)return;
   if(echoTimer.current)clearTimeout(echoTimer.current);
   setDesktopEcho({key:event.key,row,column:LETTERS[row].indexOf(key),seq:Date.now()});
   echoTimer.current=setTimeout(()=>setDesktopEcho(null),380);
  };
  window.addEventListener("keydown",onKey);
  return()=>{window.removeEventListener("keydown",onKey);if(echoTimer.current)clearTimeout(echoTimer.current)};
 },[]);
 // CSS hiding the key deck alone still activates the ancestor :has() layout
 // reservation. Keep the DOM visibility contract in sync with the device.
 const [desktopKeyboard,setDesktopKeyboard]=useState(true);
 useEffect(()=>{
  const media=window.matchMedia(DESKTOP_KEYBOARD_QUERY);
  const sync=()=>setDesktopKeyboard(media.matches);
  media.addEventListener("change",sync);
  sync();
  return()=>media.removeEventListener("change",sync);
 },[]);
 const [native,setNative]=useState(false);
 const [shift,setShift]=useState(false);
 const [symbols,setSymbols]=useState(false);
 const [emoji,setEmoji]=useState(false);
 const [mode,setMode]=useState<"auto"|"keys"|"voice">("auto");
 const [photo,setPhoto]=useState<File|null>(null);
 const [preview,setPreview]=useState("");
 const [notice,setNotice]=useState("");
 const input=useRef<HTMLTextAreaElement>(null),fileInput=useRef<HTMLInputElement>(null);
 const wantsKeys=available&&compact&&!native&&(mode==="keys"||(mode==="auto"&&(idle||compact&&!listening&&!preparing)));
 const visible=!desktopKeyboard&&wantsKeys;
 const voiceMode=compact&&!native&&!drafting&&(mode==="voice"||mode==="auto"&&listening&&!wantsKeys);
 // Keep the virtual deck closed while a native draft is unsent: Safari may
 // blur the textarea before Send's trusted click and shift its hit target.
 const blurNative=()=>{if(desktopKeyboard||!draft.trim())setNative(false)};
 useEffect(()=>{
  if(!native||!compact||desktopKeyboard)return;
  const viewport=window.visualViewport,field=input.current;
  let frame=0;
  const reveal=()=>{
   if(frame)window.cancelAnimationFrame(frame);
   frame=window.requestAnimationFrame(()=>{
    frame=0;
    if(!field||input.current!==field||document.activeElement!==field)return;
    const send=field.form?.querySelector('button[type="submit"]');
    if(!send)return;
    const rect=send.getBoundingClientRect();
    const top=viewport?.offsetTop??0,bottom=top+(viewport?.height??window.innerHeight);
    if(rect.bottom>bottom||rect.top<top)send.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
   });
  };
  reveal();field?.addEventListener("focus",reveal);viewport?.addEventListener("resize",reveal);
  return()=>{if(frame)window.cancelAnimationFrame(frame);field?.removeEventListener("focus",reveal);viewport?.removeEventListener("resize",reveal)};
 },[native,compact,desktopKeyboard]);
 // Physical keyboard users can start typing without finding a small floating
 // input first. Never consume shortcuts or keys destined for other controls.
 useEffect(()=>{
  if(!available||!compact)return;
  const isDesktop=()=>window.matchMedia(DESKTOP_KEYBOARD_QUERY).matches;
  const frame=window.requestAnimationFrame(()=>{
   const box=input.current;
   if(isDesktop()&&box&&!box.disabled&&box.isConnected&&box.getClientRects().length&&!box.closest("[inert]")&&(document.activeElement===document.body||document.activeElement===document.documentElement))
    box.focus({preventScroll:true});
  });
  const onKey=(event:KeyboardEvent)=>{
   if(!isDesktop()||!isHudHudDirectTypingKey(event)||document.hidden)return;
   const target=event.target instanceof Element?event.target:null;
   if(target?.closest('input,textarea,select,button,a,[role="button"],[role="textbox"],[contenteditable], [role="dialog"]'))return;
   if(document.querySelector('[aria-modal="true"]'))return;
   const box=input.current;
   if(!box||box.disabled||!box.isConnected||!box.getClientRects().length||box.closest("[inert]"))return;
   event.preventDefault();
   setDraft(old=>(old+event.key).slice(0,LIMIT));
   setDrafting(true);setMode("keys");
   box.focus({preventScroll:true});
  };
  document.addEventListener("keydown",onKey);
  return()=>{window.cancelAnimationFrame(frame);document.removeEventListener("keydown",onKey)};
 },[available,compact]);
 useEffect(()=>{
  if(!available||!compact)return;
  const receive=(event:Event)=>{
   if(event.defaultPrevented||document.hidden||!draftingRef.current||!input.current?.getClientRects().length||input.current.closest("[inert]")||getComputedStyle(input.current).visibility==="hidden")return;
   const claimed=claimWritingSpeech(event,draftingRef.current);
   if(!claimed)return;
   const {text,final}=claimed;
   if(final){setWriting(old=>applyWritingSpeech(old,text));setInterim("")}else setInterim(text);
  };
  window.addEventListener(WRITING_SPEECH_EVENT,receive);
  return()=>{window.removeEventListener(WRITING_SPEECH_EVENT,receive);endWritingDictation(draftingRef.current);draftingRef.current=null};
 },[available,compact]);
 useEffect(()=>()=>{if(popTimer.current)clearTimeout(popTimer.current)},[]);
 // A voice query or response does not own or erase the unsent local draft.
 useEffect(()=>{stopDraftDictation();setShift(false);setSymbols(false);setEmoji(false)},[searchKey]);
 useEffect(()=>{if(!available||!compact||!listening)stopDraftDictation()},[available,compact,listening]);
 useEffect(()=>{const hide=()=>{if(document.hidden)stopDraftDictation()};window.addEventListener("pagehide",stopDraftDictation);document.addEventListener("visibilitychange",hide);return()=>{window.removeEventListener("pagehide",stopDraftDictation);document.removeEventListener("visibilitychange",hide)}},[]);
 useEffect(()=>{
  if(!photo){setPreview("");return}
  const url=URL.createObjectURL(photo);setPreview(url);
  return()=>URL.revokeObjectURL(url);
 },[photo]);
 const keys=()=>{input.current?.blur();setNative(false);setMode("keys")};
 const voice=()=>{stopDraftDictation();input.current?.blur();setNative(false);setMode("voice")};
 const talk=()=>{
  if(!available)return;
  if(voiceMode&&listening){keys();return}
  setTalkIntent(true);voice();onTalk?.(); // existing synchronous user-gesture mic action
 };
 // Return to the ordinary keyboard after a completed voice turn; the native composer remains usable during it.
 useEffect(()=>{if(!listening&&!speaking&&!preparing)setMode(old=>old==="voice"?"auto":old)},[listening,speaking,preparing]);
 const append=(value:string)=>{
  begin();flash(value===" "?"space":value==="\n"?"↵":value);
  setDraft(old=>(old+value).slice(0,LIMIT));
  if(shift&&!symbols)setShift(false);
 };
 const erase=()=>{begin();flash("⌫");setDraft(old=>Array.from(old).slice(0,-1).join(""))};
 const pop=(key:string)=>keyPop?.key===key?<span key={keyPop.seq} className="hhKeyPop" aria-hidden="true">{key}</span>:null;
 const attach=(event:ChangeEvent<HTMLInputElement>)=>{
  const chosen=event.target.files?.[0];event.target.value="";
  if(!chosen)return;
  if(!chosen.type.startsWith("image/")||chosen.size>MAX_IMAGE){setNotice("Choose an image under 10 MB.");return}
  setPhoto(chosen);setNotice("Photo preview only. Image sending is not connected here yet.");keys();
 };
 const send=(event?:FormEvent)=>{
  event?.preventDefault();
  if(photo){setNotice("Remove the photo to send text. Image sending is not connected here yet.");return}
  if(!draft.trim()){onHistory();return}
  if(!window.matchMedia(DESKTOP_KEYBOARD_QUERY).matches)input.current?.blur();
  animateHudHudPage("scroll-top");
  finishDraft();onSend(draft.trim());setWriting(emptyWritingDraft);setShift(false);setSymbols(false);setEmoji(false);setNotice("");
 };
 // Custom keys must not summon the OS keyboard. Native input remains available.
 const keepFocus=(event:PointerEvent<HTMLDivElement>)=>{
  event.stopPropagation();
  if(event.target instanceof Element&&event.target.closest("button"))event.preventDefault();
 };
 return <>
  {available&&compact&&<HudHudConversationRibbon response={response} transcript={transcript} listening={listening} speaking={speaking} preparing={preparing}
   permissionReady={permissionReady} micNotice={micNotice} voiceMode={voiceMode} draft={draft} draftActive={drafting||native} talkIntent={talkIntent} onTalk={talk} onExpand={onExpand??onHistory} onNavigate={onNavigate} presentationActive={presentationActive}/>}
  <div className="hhLightKeyboard" data-visible={visible?"true":"false"} data-compact={compact?"true":"false"}
   inert={!visible} aria-hidden={!visible} role="group" aria-label="HudHud quick keyboard"
   onPointerDown={keepFocus} onClick={event=>event.stopPropagation()}>
   <div className="hhLightKeyboardDeck">
    {emoji?<div className="hhLightEmojiGrid" role="group" aria-label="Insert emoji">{EMOJI.map(value=>
     <button type="button" key={value} onClick={()=>{append(value);setEmoji(false)}}>{value}</button>)}</div>:
    (symbols?SYMBOLS:LETTERS).map((row,index)=><div className="hhLightKeyRow" key={index} data-row={index}>
     {index===2&&!symbols&&<button type="button" className="hhLightKeyAction" aria-label="Shift" aria-pressed={shift} onClick={()=>setShift(v=>!v)}>⇧</button>}
     {Array.from(row).map(key=><button type="button" key={key}
      onClick={()=>append(shift&&!symbols?key.toUpperCase():key)}>{shift&&!symbols?key.toUpperCase():key}{pop(key)||pop(key.toUpperCase())}</button>)}
     {index===2&&<button type="button" className="hhLightKeyAction" aria-label="Delete last character" onClick={erase}>⌫{pop("⌫")}</button>}
    </div>)}
    <div className="hhLightKeyRow hhLightKeyBottom">
     <button type="button" className="hhLightKeyAction" aria-label="Emoji keyboard" aria-pressed={emoji} onClick={()=>setEmoji(v=>!v)}>☺</button>
     <button type="button" className="hhLightKeyAction" aria-label={symbols?"Letters":"Numbers and symbols"} aria-pressed={symbols} onClick={()=>{setEmoji(false);setSymbols(v=>!v)}}>{symbols?"ABC":"123"}</button>
     <button type="button" className="hhLightSpace" aria-label="Space" onClick={()=>append(" ")}>space{pop("space")}</button>
     <button type="button" aria-label="Period" onClick={()=>append(".")}>.{pop(".")}</button>
     <button type="button" className="hhLightKeyAction hhLightReturn" aria-label="Return" onClick={()=>append("\n")}>↵{pop("↵")}</button>
    </div>
   </div>
   <span className="hhLightSweep" aria-hidden="true"/>
  </div>
  {desktopEcho&&<div className="hhDesktopKeyEcho" aria-hidden="true" key={desktopEcho.seq} style={{left:`${(desktopEcho.column+0.5)*100/LETTERS[desktopEcho.row].length}%`,top:`${(desktopEcho.row+0.5)*100/3}%`}}>{desktopEcho.key}</div>}
  <form className="hhOpenChatBar hhLightChatBar" data-voice-mode={voiceMode?"true":"false"} data-compact={compact?"true":"false"} data-speaking={speaking?"true":"false"} data-drafting={drafting?"true":"false"}
   onSubmit={send} onClick={event=>event.stopPropagation()}>
   {available&&<><button type="button" className="hhLightPhotoAdd" aria-label="Add a photo" onClick={()=>fileInput.current?.click()}>＋</button>
   <input type="file" accept="image/*" ref={fileInput} hidden onChange={attach} aria-label="Choose a photo"/></>}
   <textarea ref={input} rows={1} aria-label="Ask HudHud using your device keyboard" placeholder=""
    value={draft} maxLength={LIMIT} dir="auto" autoComplete="off"
    onChange={event=>{begin();setDraft(event.target.value)}} onFocus={()=>{begin();setNative(true)}} onBlur={blurNative}
    onKeyDown={event=>{if(event.nativeEvent.isComposing)return;if(event.key==="Enter"&&!event.shiftKey&&matchMedia("(pointer:fine)").matches){event.preventDefault();send()}}}/>
   {available&&compact&&<button type="button" className="hhDraftMic" aria-label={dictating?"Stop dictating into draft":"Dictate into draft"} aria-pressed={dictating} onClick={()=>{if(draftingRef.current){stopDraftDictation();return}begin();draftingRef.current=Symbol();setDictating(true);if(!listening)onTalk?.()}}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/></svg></button>}
   <button type="submit" aria-label={draft.trim()?"Send message to HudHud":"Open chat history"} disabled={!!photo}>↑</button>
   {drafting&&<div className="hhDraftFeedback">
    <div className="hhDraftTools" aria-label="Draft editing tools">
    {interim&&<span className="hhDraftInterim" aria-label="Uncommitted dictation">{interim}</span>}
    <button type="button" disabled={!writing.undo.length} onClick={()=>setWriting(undoWritingDraft)}>Undo</button>
    <button type="button" disabled={!draft.trim()} onClick={()=>setWriting(old=>editWritingDraft(old,tidyWritingDraft(old.text)))}>Clean up</button>
    <button type="button" disabled={!draft} onClick={()=>setDraft("")}>Clear</button>
    <button type="button" onClick={finishDraft}>Done editing</button>
    </div>
   </div>}
   {photo&&<div className="hhLightPhotoPreview">
    {preview&&<img src={preview} alt="Selected photo preview"/>}
    <span title={photo.name}>Photo preview</span>
    <button type="button" aria-label="Remove photo" onClick={()=>{setPhoto(null);setNotice("")}}>×</button>
   </div>}
   {notice&&<small className="hhLightNotice" role="status">{notice}</small>}
  </form>
 </>;
}
