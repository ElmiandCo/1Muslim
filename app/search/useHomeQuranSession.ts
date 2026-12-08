"use client";
import {useCallback,useLayoutEffect,useMemo,useState} from "react";
import {createReaderTransport,type ReaderFrame} from "../lib/hudhud-reader-transport";
import type {HomeQuranChapter} from "../lib/hudhud-home-quran-reader";
import type {createHudHudAiVoicePlayer} from "../lib/hudhud-ai-voice-player";
import {useHudHudQuranRecitation} from "./useHudHudQuranRecitation";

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
 const stop=useCallback(()=>{transport?.pause();arabic.stop()},[transport,arabic.stop]);
 useLayoutEffect(()=>()=>{transport?.cancel();arabic.stop()},[transport,arabic.stop]);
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
 const play=()=>{
  if(!transport||!chapter||!enabled||!voice||busy||document.hidden)return;
  arabic.stop();stopStory?.();
  const player=voice();player.prime();
  void transport.play(chapter,(text,start,onBoundary,signal)=>player.play(text,start,{signal,onBoundary}));
 };
 const select=(next:string)=>{
  if(!transport||next===key)return;
  pause();transport.select(next);
 };
 const toggleArabic=()=>{
  if(!chapter||busy)return;
  transport?.pause();
  arabic.toggle(stopStory);
 };
 return {frame,key,playing,arabic,ready:Boolean(chapter&&!busy),receive,play,pause,stop,select,toggleArabic,
  browse:(next:string)=>transport?.browse(next),
  restart:()=>{if(!key)return;pause();transport?.select(key);play()}};
}
