"use client";
import {Fragment,useEffect,useMemo,useRef,useState} from "react";
import {alignQuranWords,splitQuranWords,quranWordAudioUrl,type QuranWordDetail} from "./quran-word-data.mjs";

type Props={verseKey:string;text:string;selectedIndex:number|null;onSelect:(index:number|null)=>void;onPlayWord:()=>void};
const API="https://api.quran.com/api/v4";
const plain=(s:unknown)=>typeof s==="string"?s.replace(/<[^>]*>/g,""):"";
export default function QuranWordStudy({verseKey,text,selectedIndex,onSelect,onPlayWord}:Props){
 const tokens=useMemo(()=>splitQuranWords(text),[text]);
 const [data,setData]=useState<{verseKey:string;text:string;words:QuranWordDetail[]|null}|null>(null);
 const [retry,setRetry]=useState(0);
 const [audioError,setAudioError]=useState(false);
 const [playing,setPlaying]=useState(false);
 const audio=useRef<HTMLAudioElement|null>(null);
 const isOpen=selectedIndex!==null;
 const result=data?.verseKey===verseKey&&data.text===text?data:null;
 useEffect(()=>{
  if(!isOpen||result)return;
  const controller=new AbortController();
  let active=true;
  const timer=window.setTimeout(()=>controller.abort(),10000);
  void(async()=>{try{
   const response=await fetch(API+"/verses/by_key/"+encodeURIComponent(verseKey)+"?language=en&words=true&word_fields=text_uthmani",{signal:controller.signal});
   if(!response.ok)throw Error("Word source unavailable");
   const payload=await response.json();
   const words=payload?.verse?.verse_key===verseKey?alignQuranWords(text,payload.verse.words):null;
   if(active)setData({verseKey,text,words});
  }catch{if(active)setData({verseKey,text,words:null})}finally{window.clearTimeout(timer)}})();
  return()=>{active=false;window.clearTimeout(timer);controller.abort()};
 },[isOpen,result,verseKey,text,retry]);
 useEffect(()=>{
  const element=audio.current;
  setPlaying(false);setAudioError(false);
  return()=>{element?.pause()};
 },[selectedIndex,verseKey]);
 const selected=tokens.find(t=>t.index!==null&&t.index===selectedIndex);
 const word=selectedIndex===null?null:result?.words?.[selectedIndex];
 const audioUrl=quranWordAudioUrl(word?.audio_url);
 const meaning=plain(word?.translation?.text),transliteration=plain(word?.transliteration?.text);
 const play=()=>{const element=audio.current;if(!element)return;if(!element.paused){element.pause();return}onPlayWord();setAudioError(false);void element.play().catch(()=>setAudioError(true))};
 return <div className="qm-verse-arabic-block">
  <p className="qm-verse-arabic" lang="ar" dir="rtl">{tokens.map((part,i)=><Fragment key={i}>{part.index===null?part.text:<button type="button" lang="ar" dir="rtl" className="qm-word" aria-pressed={selectedIndex===part.index} aria-label={"Study word "+part.text} onClick={()=>onSelect(selectedIndex===part.index?null:part.index)}>{part.text}</button>}</Fragment>)}</p>
  {selected&&<section className="qm-word-card" aria-label={"Word details for verse "+verseKey}>
   <div className="qm-word-card-header"><small>WORD {(selected.index??0)+1} · {verseKey}</small><button type="button" className="qm-word-close" onClick={()=>onSelect(null)} aria-label="Close word details">×</button></div>
   <strong className="qm-word-preview" lang="ar" dir="rtl">{selected.text}</strong>
   <div className="qm-word-detail" aria-live="polite">
    {!result?<span>Loading word meaning…</span>:!word?<><span>Verified word details unavailable for this script.</span><button type="button" onClick={()=>{setData(null);setRetry(n=>n+1)}}>Retry</button><a href={"https://quran.com/"+verseKey} target="_blank" rel="noopener noreferrer">Read word details at Quran.com ↗</a></>:<>{transliteration&&<small>{transliteration}</small>}<strong>{meaning||"Word meaning unavailable."}</strong><small>Word data · Quran.com</small></>}
   </div>
   {audioUrl&&<><audio key={audioUrl} ref={audio} src={audioUrl} preload="none" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>setAudioError(true)}/><button type="button" className="qm-word-hear" onClick={play}>{playing?"❚❚ Pause word":"▶ Hear word"}</button>{audioError&&<small role="status">Word audio unavailable. Tap to retry.</small>}</>}
  </section>}
 </div>;
}
