"use client";
import {useEffect,useRef,useState} from "react";
import {createClient} from "../../../utils/supabase/client";
import {savedPresentationPage,type SavedPresentationCard} from "../../lib/hudhud-saved-presentations.mjs";
import styles from "../FilesWorkspace.module.css";

/** Owner-authorized saved-history projection, independent of cloud upload
 * readiness. These are preview records, not downloadable recordings. */
export default function SavedPresentations({ownerId}:{ownerId:string}){
 const [cards,setCards]=useState<SavedPresentationCard[]>([]);
 const [selected,setSelected]=useState<SavedPresentationCard|null>(null);
 const [offset,setOffset]=useState(0),[next,setNext]=useState<number|null>(null),[revision,setRevision]=useState(0);
 const [notice,setNotice]=useState(""),[loading,setLoading]=useState(true),[playing,setPlaying]=useState(false);
 const speech=useRef<SpeechSynthesisUtterance|null>(null);
 const current=useRef<AbortController|null>(null),alive=useRef(true);
 function stopSpeech(){const u=speech.current;if(!u)return;speech.current=null;u.onend=null;u.onerror=null;window.speechSynthesis?.cancel();setPlaying(false)}
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;const u=speech.current;speech.current=null;if(u){u.onend=null;u.onerror=null;window.speechSynthesis?.cancel()}current.current?.abort()}},[]);
 useEffect(()=>{
  const controller=new AbortController();current.current?.abort();current.current=controller;
  setCards([]);setSelected(null);stopSpeech();setNext(null);setLoading(true);setNotice("");
  void (async()=>{try{
   const {data:{user},error}=await createClient().auth.getUser();
   if(error||!user||user.is_anonymous||user.id!==ownerId||controller.signal.aborted||document.hidden)throw Error("Account changed");
   const response=await fetch("/api/hudhud/memory?offset="+offset,{credentials:"same-origin",cache:"no-store",headers:{"x-hudhud-owner":ownerId},signal:controller.signal});
   const data=response.ok?savedPresentationPage(await response.json(),ownerId,offset):null;
   if(controller.signal.aborted||!alive.current)return;
   if(!data)throw Error("History unavailable");
   setCards(data.cards);setNext(data.nextOffset);setNotice(data.enabled?"":"History saving is paused. Previously saved presentations remain available.");
  }catch{if(!controller.signal.aborted&&alive.current)setNotice("Saved presentations are unavailable. No recording or new file was created.")}
  finally{if(!controller.signal.aborted&&alive.current)setLoading(false)}})();
  return()=>controller.abort();
 },[ownerId,offset,revision]);
 useEffect(()=>{
  const refresh=()=>{current.current?.abort();setCards([]);setSelected(null);stopSpeech();setOffset(0);setRevision(v=>v+1)};
  const hide=()=>{if(document.hidden){current.current?.abort();setCards([]);setSelected(null);stopSpeech()}else refresh()};
  window.addEventListener("1muslim:hudhud:history-changed",refresh);
  window.addEventListener("1muslim:hudhud:history-preference",refresh);
  window.addEventListener("focus",refresh);
  document.addEventListener("visibilitychange",hide);
  return()=>{window.removeEventListener("1muslim:hudhud:history-changed",refresh);window.removeEventListener("1muslim:hudhud:history-preference",refresh);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",hide)};
 },[]);
 async function read(card:SavedPresentationCard){
  if(playing||speech.current||document.hidden)return;
  const synth=window.speechSynthesis;
  const voice=synth?.getVoices().find(v=>v.localService&&/^en(?:-|$)/i.test(v.lang));
  if(!voice||!synth){setNotice("An on-device voice is unavailable. You can still read the saved answer.");return}
  const controller=current.current;
  try{
   const {data:{user},error}=await createClient().auth.getUser();
   if(!controller||controller.signal.aborted||current.current!==controller||!alive.current||document.hidden||error||user?.is_anonymous||user?.id!==ownerId||speech.current)return;
   // Revalidate the exact saved turn before playback, not stale local history.
   const response=await fetch("/api/hudhud/memory?session="+encodeURIComponent(card.sessionId),{cache:"no-store",credentials:"same-origin",headers:{"x-hudhud-owner":ownerId},signal:controller.signal});
   const payload=response.ok?await response.json():null;
   const fresh=payload?savedPresentationPage({...payload,sessions:[payload.session],nextOffset:null},ownerId,0)?.cards.find(x=>x.id===card.id):null;
   if(controller.signal.aborted||current.current!==controller||!alive.current||document.hidden||speech.current)return;
   if(!fresh||fresh.answer!==card.answer||fresh.question!==card.question){setSelected(null);setRevision(v=>v+1);return}
   const u=new SpeechSynthesisUtterance(fresh.answer);u.voice=voice;u.lang=voice.lang;
   const done=()=>{if(speech.current===u){speech.current=null;if(alive.current)setPlaying(false)}};
   u.onend=done;u.onerror=()=>{done();if(alive.current)setNotice("The device voice could not read this answer.")};
   speech.current=u;setPlaying(true);synth.speak(u);
  }catch{if(alive.current&&!controller?.signal.aborted)setNotice("Replay could not be confirmed.")}
 }
 return <section aria-label="Saved presentations" className={styles.editor}>
  <div className={styles.sectionTitle}><h2>Presentations</h2><span>{cards.length} on this page</span></div>
  <p className={styles.scope}>Private saved questions and supported answers from your HudHud history. These previews are not original audio or video files; device-voice reading is available only on supported devices.</p>
  {notice&&<p role="status">{notice}</p>}
  {loading?<p role="status">Loading saved presentations…</p>:!cards.length?<p>No saved presentation cards on this page.</p>:<div className={styles.grid}>{cards.map(card=><article key={card.id} className={styles.card}><button type="button" className={styles.previewButton} onClick={()=>{stopSpeech();current.current?.abort();current.current=new AbortController();setSelected(card);setNotice("")}}><span className={styles.fileGlyph} aria-hidden="true">▷</span><strong>{card.title}</strong><small>Saved {card.kind==="verse"?"verse":card.kind==="image"?"image":"answer"}</small></button></article>)}</div>}
  {selected&&<section className={styles.detail} aria-label="Saved presentation preview"><div className={styles.sectionTitle}><h2>{selected.title}</h2><button type="button" aria-label="Close presentation" onClick={()=>{stopSpeech();current.current?.abort();current.current=new AbortController();setSelected(null)}}>×</button></div>
   <p dir="auto" style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{selected.question}</p>
   {selected.verse&&<div><p dir="rtl" lang="ar">{selected.verse.arabic}</p><p>{selected.verse.english}</p><small>Saved verse {selected.verse.key}</small></div>}
   <p dir="auto" style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{selected.answer}</p>
   {selected.source&&<p><a href={selected.source.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open saved image source — {selected.source.title} · {selected.source.source}</a></p>}
   <div className={styles.actions}><button type="button" onClick={()=>playing?stopSpeech():void read(selected)}>{playing?"Stop reading":"Read saved answer (device voice)"}</button></div>
  </section>}
  <div className={styles.actions}><button type="button" disabled={loading||offset===0} onClick={()=>setOffset(Math.max(0,offset-50))}>Previous page</button><button type="button" disabled={loading||next===null} onClick={()=>{if(next!==null)setOffset(next)}}>Next page</button><button type="button" disabled={loading} onClick={()=>setRevision(v=>v+1)}>Refresh</button></div>
 </section>;
}
