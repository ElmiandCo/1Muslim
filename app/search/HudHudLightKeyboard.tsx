"use client";
import {useEffect,useRef,useState,type FormEvent,type PointerEvent} from "react";
import "./hudhud-light-keyboard.css";

const LETTERS=["qwertyuiop","asdfghjkl","zxcvbnm"];
const SYMBOLS=["1234567890","@#$%&*()-","!?.,:;/'"];
const LIMIT=900;

export default function HudHudLightKeyboard({idle,available,searchKey,listening,onSend,onHistory}:{idle:boolean;available:boolean;searchKey:string;listening:boolean;onSend:(text:string)=>void;onHistory:()=>void}){
 const [draft,setDraft]=useState("");
 const [native,setNative]=useState(false);
 const [shift,setShift]=useState(false);
 const [symbols,setSymbols]=useState(false);
 const [mode,setMode]=useState<"auto"|"keys"|"voice">("auto");
 const input=useRef<HTMLInputElement>(null);
 const visible=available&&!native&&(mode==="keys"||(mode==="auto"&&idle));
 useEffect(()=>{setDraft("");setShift(false);setSymbols(false);setMode("auto")},[searchKey]);
 const toggle=()=>{
  if(visible){setMode("voice");return}
  input.current?.blur();setNative(false);setMode("keys");
 };
 const append=(value:string)=>{
  setDraft(old=>(old+value).slice(0,LIMIT));
  if(shift&&!symbols)setShift(false);
 };
 const erase=()=>setDraft(old=>Array.from(old).slice(0,-1).join(""));
 const send=(event?:FormEvent)=>{
  event?.preventDefault();
  if(!draft.trim()){onHistory();return}
  onSend(draft.trim());setDraft("");setShift(false);setSymbols(false);
 };
 // Pointer taps must not focus an editable element or invoke the OS keyboard.
 // Keyboard and assistive-technology activation still uses normal buttons.
 const keepFocus=(event:PointerEvent<HTMLDivElement>)=>{
  event.stopPropagation();
  if(event.target instanceof Element&&event.target.closest("button"))event.preventDefault();
 };
 return <>
  {available&&<button type="button" className="hhLightModeToggle" aria-label={visible?"Show HudHud voice visualizer":"Show HudHud keyboard"} aria-pressed={visible} onClick={toggle}><span aria-hidden="true">{visible?"≋":"⌨"}</span> HudHud {listening&&<i aria-label="Microphone listening"/>}</button>}
  <div className="hhLightKeyboard" data-visible={visible?"true":"false"}
   inert={!visible} aria-hidden={!visible} role="group" aria-label="HudHud quick keyboard"
   onPointerDown={keepFocus} onClick={event=>event.stopPropagation()}>
   <div className="hhLightKeyboardDeck">
    <div className="hhLightKeyboardTitle"><span aria-hidden="true"/> HUDHUD <small>QUICK TYPE</small></div>
    {(symbols?SYMBOLS:LETTERS).map((row,index)=><div className="hhLightKeyRow" key={index} data-row={index}>
     {index===2&&!symbols&&<button type="button" className="hhLightKeyAction" aria-label="Shift" aria-pressed={shift} onClick={()=>setShift(v=>!v)}>⇧</button>}
     {Array.from(row).map(key=><button type="button" key={key}
      onClick={()=>append(shift&&!symbols?key.toUpperCase():key)}>{shift&&!symbols?key.toUpperCase():key}</button>)}
     {index===2&&<button type="button" className="hhLightKeyAction" aria-label="Delete last character" onClick={erase}>⌫</button>}
    </div>)}
    <div className="hhLightKeyRow hhLightKeyBottom">
     <button type="button" className="hhLightKeyAction" aria-label={symbols?"Letters":"Numbers and symbols"} aria-pressed={symbols} onClick={()=>setSymbols(v=>!v)}>{symbols?"ABC":"123"}</button>
     <button type="button" className="hhLightSpace" aria-label="Space" onClick={()=>append(" ")}>space</button>
     <button type="button" aria-label="Period" onClick={()=>append(".")}>.</button>
     <button type="button" className="hhLightKeyAction hhLightSubmit" aria-label="Send to HudHud" disabled={!draft.trim()} onClick={()=>send()}>↑</button>
    </div>
   </div>
   <span className="hhLightSweep" aria-hidden="true"/>
  </div>
  <form className="hhOpenChatBar hhLightChatBar" onSubmit={send} onClick={event=>event.stopPropagation()}>
   <input ref={input} type="text" aria-label="Chat with HudHud using your device keyboard" placeholder="Chat with HudHud"
    value={draft} maxLength={LIMIT} dir="auto" autoComplete="off"
    onChange={event=>setDraft(event.target.value)} onFocus={()=>setNative(true)} onBlur={()=>setNative(false)}
    onKeyDown={event=>{if(event.nativeEvent.isComposing&&event.key==="Enter"){event.preventDefault();event.stopPropagation()}}}/>
   <button type="submit" aria-label={draft.trim()?"Send message to HudHud":"Open chat history"}>↑</button>
  </form>
 </>;
}
