"use client";
import {useCallback,useLayoutEffect,useMemo,useRef,useState} from "react";
import {createReaderTransport,type ReaderFrame} from "../lib/hudhud-reader-transport";
import type {HomeQuranChapter} from "../lib/hudhud-home-quran-reader";
import type {createHudHudAiVoicePlayer} from "../lib/hudhud-ai-voice-player";
import {verseExplanationRequest,verseExplanationText} from "../lib/hudhud-verse-explanation";
import {useHudHudQuranRecitation} from "./useHudHudQuranRecitation";

type Explanation={owner:object;key:string;status:"loading"|"speaking"|"done"|"error";text:string};
export type ReaderVoice=()=>ReturnType<typeof createHudHudAiVoicePlayer>;

/** Bind the mounted chapter, active session and both real audio sources.
 * Portrait/landscape and pane size are deliberately not session identifiers. */
export function useHomeQuranSession(origin:string|null,session:string,voice:ReaderVoice|undefined,
 enabled:boolean,busy:boolean,stopStory:(()=>void)|undefined){
 const [latest,setLatest]=useState<{owner:object;frame:ReaderFrame}|null>(null);
 const [loaded,setLoaded]=useState<{owner:object;chapter:HomeQuranChapter}|null>(null);
 const owner=useMemo(()=>({origin,session}),[origin,session]);
 const transport=useMemo(()=>owner.origin?createReaderTransport(owner.origin,frame=>setLatest({owner,frame})):null,[owner]);
 const frame=latest?.owner===owner?latest.frame:transport?.initial;
 const chapter=loaded?.owner===owner?loaded.chapter:null;
 const receive=useCallback((data:HomeQuranChapter)=>setLoaded({owner,chapter:data}),[owner]);
 const key=frame?.narration.visibleKey??null;
 const arabic=useHudHudQuranRecitation(key);
 const [response,setResponse]=useState<Explanation|null>(null);
 const explanation=response?.owner===owner?response:null;
 const pending=useRef<AbortController|null>(null);
 const cancelExplanation=useCallback(()=>{
  pending.current?.abort();pending.current=null;
  setResponse(null);
 },[]);
 const stop=useCallback(()=>{cancelExplanation();transport?.pause();arabic.stop()},[transport,arabic.stop,cancelExplanation]);
 useLayoutEffect(()=>()=>{pending.current?.abort();pending.current=null;transport?.cancel();arabic.stop()},[transport,arabic.stop]);
 useLayoutEffect(()=>{if(busy||!enabled)stop()},[busy,enabled,stop]);
 useLayoutEffect(()=>{
  if(!transport)return;
  const leave=()=>{if(document.hidden)stop()};
  document.addEventListener("visibilitychange",leave);
  window.addEventListener("pagehide",stop);
  return()=>{document.removeEventListener("visibilitychange",leave);window.removeEventListener("pagehide",stop)};
 },[transport,stop]);
 const playing=frame?.narration.phase==="playing"||frame?.narration.phase==="starting";
 const pause=()=>{stop();stopStory?.()};
 async function explain(){
  const row=chapter?.verses.find(verse=>verse.key===key);
  if(!row||busy||document.hidden||pending.current)return;
  pause();
  const player=enabled?voice?.():undefined;
  player?.prime();
  const request=new AbortController();
  pending.current=request;
  const update=(status:Explanation["status"],text:string)=>{
   if(!request.signal.aborted)setResponse({owner,key:row.key,status,text});
  };
  update("loading","Explaining "+row.key+"…");
  try{
   const result=await fetch("/api/discover/ask",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(verseExplanationRequest(row)),signal:request.signal});
   const data=await result.json();
   if(request.signal.aborted)return;
   if(!result.ok){
    if(data?.code==="HUDHUD_FREE_LIMIT_REACHED"){update("error","Your free HudHud answers are used up.");return}
    throw Error("Explanation unavailable");
   }
   const text=verseExplanationText(data.reply,row);
   if(!text||data.presentation?.kind==="verse")throw Error("Missing explanation");
   update(player?"speaking":"done",text);
   if(player)await player.play(text,()=>{},{signal:request.signal}).catch(()=>false);
   update("done",text);
  }catch{update("error","I couldn’t explain this verse just now. Please try again.")}
  finally{if(pending.current===request)pending.current=null}
 }
 const play=()=>{
  if(!transport||!chapter||!enabled||!voice||busy||document.hidden)return;
  cancelExplanation();arabic.stop();stopStory?.();
  const player=voice();player.prime();
  void transport.play(chapter,(text,start,onBoundary,signal)=>player.play(text,start,{signal,onBoundary}));
 };
 const select=(next:string)=>{
  if(!transport||next===key)return;
  pause();transport.select(next);
 };
 const toggleArabic=()=>{
  if(!chapter||busy)return;
  cancelExplanation();transport?.pause();
  arabic.toggle(stopStory);
 };
 return {frame,key,playing,arabic,explain,explanation,cancelExplanation,ready:Boolean(chapter&&!busy),receive,play,pause,stop,select,toggleArabic,
  browse:(next:string)=>transport?.browse(next),
  restart:()=>{if(!key)return;pause();transport?.select(key);play()}};
}
