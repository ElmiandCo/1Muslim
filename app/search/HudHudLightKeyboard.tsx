"use client";
import {useEffect,useRef,useState,type ChangeEvent,type FormEvent,type PointerEvent} from "react";
import HudHudConversationRibbon from "./HudHudConversationRibbon";
import {animateHudHudPage} from "./hudhud-page-motion";
import "./hudhud-light-keyboard.css";

const LETTERS=["qwertyuiop","asdfghjkl","zxcvbnm"];
const SYMBOLS=["1234567890","@#$%&*()-","!?.,:;/'"];
const EMOJI=["😊","❤️","😂","👍","✨","🤔","🤲","☝️","🌙","📚","💚","👋","🙏","🌍","✅"];
const LIMIT=900;
const MAX_IMAGE=10*1024*1024;
type Props={idle:boolean;available:boolean;searchKey:string;listening:boolean;onSend:(text:string)=>void;onHistory:()=>void;
 compact?:boolean;response?:string;transcript?:string;preparing?:boolean;speaking?:boolean;permissionReady?:boolean;micNotice?:string;onTalk?:()=>void;onExpand?:()=>void};

export default function HudHudLightKeyboard({idle,available,searchKey,listening,onSend,onHistory,compact=false,response="",transcript="",preparing=false,speaking=false,permissionReady=true,micNotice="",onTalk,onExpand}:Props){
 const [draft,setDraft]=useState("");
 const [native,setNative]=useState(false);
 const [shift,setShift]=useState(false);
 const [symbols,setSymbols]=useState(false);
 const [emoji,setEmoji]=useState(false);
 const [mode,setMode]=useState<"auto"|"keys"|"voice">("auto");
 const [photo,setPhoto]=useState<File|null>(null);
 const [preview,setPreview]=useState("");
 const [notice,setNotice]=useState("");
 const input=useRef<HTMLTextAreaElement>(null),fileInput=useRef<HTMLInputElement>(null);
 const visible=available&&compact&&!native&&(mode==="keys"||(mode==="auto"&&(idle||compact&&!listening&&!preparing)));
 const voiceMode=compact&&!native&&(mode==="voice"||mode==="auto"&&listening&&!visible);
 // A voice query or response does not own or erase the unsent local draft.
 useEffect(()=>{setShift(false);setSymbols(false);setEmoji(false)},[searchKey]);
 useEffect(()=>{
  if(!photo){setPreview("");return}
  const url=URL.createObjectURL(photo);setPreview(url);
  return()=>URL.revokeObjectURL(url);
 },[photo]);
 const keys=()=>{input.current?.blur();setNative(false);setMode("keys")};
 const voice=()=>{input.current?.blur();setNative(false);setMode("voice")};
 const talk=()=>{
  if(!available)return;
  if(voiceMode&&listening){keys();return}
  voice();onTalk?.(); // existing synchronous user-gesture mic action
 };
 // Return to the ordinary keyboard after a completed voice turn; the native composer remains usable during it.
 useEffect(()=>{if(!listening&&!speaking&&!preparing)setMode(old=>old==="voice"?"auto":old)},[listening,speaking,preparing]);
 const append=(value:string)=>{
  setDraft(old=>(old+value).slice(0,LIMIT));
  if(shift&&!symbols)setShift(false);
 };
 const erase=()=>setDraft(old=>Array.from(old).slice(0,-1).join(""));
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
  input.current?.blur();animateHudHudPage("scroll-top");
  onSend(draft.trim());setDraft("");setShift(false);setSymbols(false);setEmoji(false);setNotice("");
 };
 // Custom keys must not summon the OS keyboard. Native input remains available.
 const keepFocus=(event:PointerEvent<HTMLDivElement>)=>{
  event.stopPropagation();
  if(event.target instanceof Element&&event.target.closest("button"))event.preventDefault();
 };
 return <>
  {available&&compact&&<HudHudConversationRibbon response={response} transcript={transcript} listening={listening} speaking={speaking} preparing={preparing}
   permissionReady={permissionReady} micNotice={micNotice} voiceMode={voiceMode} onTalk={talk} onExpand={onExpand??onHistory}/>}
  <div className="hhLightKeyboard" data-visible={visible?"true":"false"} data-compact={compact?"true":"false"}
   inert={!visible} aria-hidden={!visible} role="group" aria-label="HudHud quick keyboard"
   onPointerDown={keepFocus} onClick={event=>event.stopPropagation()}>
   <div className="hhLightKeyboardDeck">
    {emoji?<div className="hhLightEmojiGrid" role="group" aria-label="Insert emoji">{EMOJI.map(value=>
     <button type="button" key={value} onClick={()=>{append(value);setEmoji(false)}}>{value}</button>)}</div>:
    (symbols?SYMBOLS:LETTERS).map((row,index)=><div className="hhLightKeyRow" key={index} data-row={index}>
     {index===2&&!symbols&&<button type="button" className="hhLightKeyAction" aria-label="Shift" aria-pressed={shift} onClick={()=>setShift(v=>!v)}>⇧</button>}
     {Array.from(row).map(key=><button type="button" key={key}
      onClick={()=>append(shift&&!symbols?key.toUpperCase():key)}>{shift&&!symbols?key.toUpperCase():key}</button>)}
     {index===2&&<button type="button" className="hhLightKeyAction" aria-label="Delete last character" onClick={erase}>⌫</button>}
    </div>)}
    <div className="hhLightKeyRow hhLightKeyBottom">
     <button type="button" className="hhLightKeyAction" aria-label="Emoji keyboard" aria-pressed={emoji} onClick={()=>setEmoji(v=>!v)}>☺</button>
     <button type="button" className="hhLightKeyAction" aria-label={symbols?"Letters":"Numbers and symbols"} aria-pressed={symbols} onClick={()=>{setEmoji(false);setSymbols(v=>!v)}}>{symbols?"ABC":"123"}</button>
     <button type="button" className="hhLightSpace" aria-label="Space" onClick={()=>append(" ")}>space</button>
     <button type="button" aria-label="Period" onClick={()=>append(".")}>.</button>
     <button type="button" className="hhLightKeyAction hhLightReturn" aria-label="Return" onClick={()=>append("\n")}>↵</button>
    </div>
   </div>
   <span className="hhLightSweep" aria-hidden="true"/>
  </div>
  <form className="hhOpenChatBar hhLightChatBar" data-voice-mode={voiceMode?"true":"false"} data-compact={compact?"true":"false"} data-speaking={speaking?"true":"false"}
   onSubmit={send} onClick={event=>event.stopPropagation()}>
   {available&&<><button type="button" className="hhLightPhotoAdd" aria-label="Add a photo" onClick={()=>fileInput.current?.click()}>＋</button>
   <input type="file" accept="image/*" ref={fileInput} hidden onChange={attach} aria-label="Choose a photo"/></>}
   <textarea ref={input} rows={1} aria-label="Ask HudHud using your device keyboard" placeholder="Ask HudHud"
    value={draft} maxLength={LIMIT} dir="auto" autoComplete="off"
    onChange={event=>setDraft(event.target.value)} onFocus={()=>setNative(true)} onBlur={()=>setNative(false)}
    onKeyDown={event=>{if(event.nativeEvent.isComposing&&event.key==="Enter")event.stopPropagation()}}/>
   <button type="submit" aria-label={draft.trim()?"Send message to HudHud":"Open chat history"} disabled={!!photo}>↑</button>
   {photo&&<div className="hhLightPhotoPreview">
    {preview&&<img src={preview} alt="Selected photo preview"/>}
    <span title={photo.name}>Photo preview</span>
    <button type="button" aria-label="Remove photo" onClick={()=>{setPhoto(null);setNotice("")}}>×</button>
   </div>}
   {notice&&<small className="hhLightNotice" role="status">{notice}</small>}
  </form>
 </>;
}
