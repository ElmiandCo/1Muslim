"use client";

import {useEffect,useRef,useState,type FormEvent} from "react";
import Link from "next/link";
import {createHudHudAiVoicePlayer} from "../../lib/hudhud-ai-voice-player";
import styles from "../features.module.css";

type Turn={role:"user"|"assistant";content:string};
const intro="I’m HudHud AI, the voice and text assistant on 1Muslim.Live. I help you explore questions, learn about the Qur’an and find your way around One Muslim. Ask me about my name, what I can do, or how to use the platform.";
const questions=["What is HudHud AI?","Why are you called HudHud?","What is 1Muslim.Live?"];

export default function HudHudPublicConversation(){
 const [draft,setDraft]=useState("");
 const [turns,setTurns]=useState<Turn[]>([]);
 const [busy,setBusy]=useState(false);
 const [speaking,setSpeaking]=useState(false);
 const [error,setError]=useState("");
 const player=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 const active=useRef<AbortController|null>(null);
 const audioVersion=useRef(0);
 useEffect(()=>()=>{active.current?.abort();audioVersion.current++;player.current?.dispose()},[]);
 function stopVoice(){
  audioVersion.current++;player.current?.stop();setSpeaking(false);
 }
 async function speak(text:string){
  if(speaking){stopVoice();return}
  const voice=player.current??(player.current=createHudHudAiVoicePlayer());
  voice.prime();
  const version=++audioVersion.current;
  setSpeaking(true);setError("");
  const played=await voice.play(text);
  if(version!==audioVersion.current)return;
  setSpeaking(false);
  if(!played)setError("Audio is unavailable right now. You can still read the answer.");
 }
 async function ask(raw:string){
  const message=raw.trim();
  if(!message||active.current)return;
  if(message.length>1800||(message.match(/\S+/gu)?.length||0)>260){setError("Please keep your question under 260 words and 1,800 characters.");return}
  stopVoice();setError("");setBusy(true);
  const controller=new AbortController();active.current=controller;
  setDraft("");
  try{
   const response=await fetch("/api/discover/ask",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},signal:controller.signal,body:JSON.stringify({message,history:turns.slice(-6),chat:true,responseLanguage:"auto"})});
   const data=await response.json();
   if(!response.ok||typeof data.reply!=="string"||!data.reply.trim())throw new Error(typeof data.error==="string"?data.error:"HudHud is temporarily unavailable. Please try again.");
   if(!controller.signal.aborted)setTurns(previous=>[...previous,{role:"user",content:message},{role:"assistant",content:data.reply}].slice(-12) as Turn[]);
  }catch(e){if(!controller.signal.aborted){setDraft(message);setError(e instanceof Error?e.message:"HudHud is temporarily unavailable.")}}
  finally{if(!controller.signal.aborted){active.current=null;setBusy(false)}}
 }
 function submit(event:FormEvent){event.preventDefault();void ask(draft)}
 const answer=turns.at(-1)?.content??intro;
 const spokenAnswer=answer.trim().slice(0,1800);
 const partialSpeech=answer.trim().length>1800;
 return <section className={styles.section} aria-labelledby="meet-hudhud">
  <p className={styles.eyebrow}>INTERACTIVE · POWERED BY HUDHUD AI</p>
  <h2 id="meet-hudhud">Meet HudHud. Ask me yourself.</h2>
  <div className={styles.card} style={{minHeight:0,gap:14}}>
   <div style={{display:"flex",alignItems:"center",gap:14}}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/assets/hudhud-logo.PNG" alt="" width={58} height={58} style={{borderRadius:"50%",objectFit:"contain",background:"#122b42"}}/>
    <div><strong>HudHud AI</strong><br/><small>Official assistant of 1Muslim.Live</small></div>
   </div>
   <p style={{flex:"none",margin:0}}>{intro}</p>
   <div aria-live="polite" style={{display:"grid",gap:8}}>
    {turns.map((turn,index)=><p key={index} style={{flex:"none",margin:0,whiteSpace:"pre-wrap",padding:12,borderRadius:12,background:turn.role==="user"?"#edf5f0":"#f4f7fa",overflowWrap:"anywhere"}}><strong>{turn.role==="user"?"You":"HudHud"}: </strong>{turn.content}</p>)}
    {busy&&<p role="status" style={{flex:"none",margin:0}}>HudHud is thinking…</p>}
   </div>
   <button type="button" onClick={()=>void speak(spokenAnswer)} style={{alignSelf:"flex-start",border:"1px solid #b7cec4",borderRadius:24,padding:"10px 16px",background:"#fff",color:"#154b40",fontWeight:700}}>{speaking?"Stop speaking":turns.length?(partialSpeech?"Listen to answer excerpt":"Listen to HudHud’s answer"):"Hear HudHud introduce itself"}</button>
   {partialSpeech&&<p style={{flex:"none",margin:0}}>Audio covers the first 1,800 characters. The complete answer is available above.</p>}
   <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
    {questions.map(question=><button type="button" key={question} disabled={busy} onClick={()=>void ask(question)} style={{border:"1px solid #cadbd4",borderRadius:20,padding:"9px 12px",background:"#fff",color:"#154b40"}}>{question}</button>)}
   </div>
   <form onSubmit={submit} style={{display:"flex",flexWrap:"wrap",gap:8}}>
    <label htmlFor="hudhud-public-question" style={{flexBasis:"100%",fontWeight:700}}>Ask HudHud a question</label>
    <input id="hudhud-public-question" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={1800} disabled={busy} placeholder="What would you like to know?" style={{flex:"1 1 180px",minWidth:0,border:"1px solid #b7cec4",borderRadius:12,padding:12,background:"#fff",color:"#192f43",fontSize:16}}/>
    <button type="submit" disabled={busy||!draft.trim()} style={{border:0,borderRadius:12,padding:"12px 20px",background:"#154b40",color:"#fff",fontWeight:700}}>Ask</button>
   </form>
   {error&&<p role="alert" style={{flex:"none",margin:0,color:"#92381f"}}>{error}</p>}
   <p style={{flex:"none",margin:0}}>Voice output starts only when you select Listen. For microphone conversations and visual presentations, <Link href="/search">open HudHud Home</Link>. Guest usage limits apply. AI can make mistakes.</p>
  </div>
 </section>;
}
