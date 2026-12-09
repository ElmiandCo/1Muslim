"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {parseQuranVerseKey,quranGlobalAyah} from "../lib/quran-verse-navigation";

/** One real, user-initiated recitation player for both white reader controls. */
export function useHudHudQuranRecitation(verseKey:string|null){
 const audio=useRef<{key:string;clip:HTMLAudioElement;attempt:object|null}|null>(null);
 const [source,setSource]=useState<{key:string;url:string}|null>(null);
 const [playing,setPlaying]=useState(false),[error,setError]=useState(false);
 const stop=useCallback(()=>{
  const old=audio.current;audio.current=null;
  if(old){old.clip.onended=null;old.clip.onerror=null;old.clip.onpause=null;old.clip.onplaying=null;old.clip.pause()}
  setPlaying(false);setError(false);
 },[]);
 useEffect(()=>{
  setSource(null);
  const ref=parseQuranVerseKey(verseKey);
  if(!ref||!verseKey)return;
  const controller=new AbortController();
  const params=new URLSearchParams({reciter:"ar.alafasy",chapter:String(ref.chapter),verse:String(ref.verse)});
  // A flick through a chapter can cross dozens of rows. Resolve the optional
  // manifest only for a settled ayah. An immediate tap still uses its CDN ID.
  const settle=window.setTimeout(()=>{void fetch("/api/quran-audio?"+params,{signal:controller.signal})
   .then(async response=>response.ok?await response.json() as {available?:boolean;url?:string}:null)
   .then(data=>{if(!controller.signal.aborted&&data?.available&&data.url?.startsWith("https://"))setSource({key:verseKey,url:data.url})})
   .catch(()=>{});},280);
  return()=>{window.clearTimeout(settle);controller.abort()};
 },[verseKey]);
 // The selected row only prefetches a future clip. Session cleanup and explicit
 // controls own the actual recording, even when the user scrolls past it.
 useEffect(()=>()=>stop(),[stop]);
 const toggle=useCallback((beforePlay?:()=>void)=>{
  const globalAyah=quranGlobalAyah(verseKey);
  if(!verseKey||!globalAyah)return;
  let current=audio.current;
  if(current&&(current.attempt||!current.clip.paused)){
   // A second tap cancels even a still-buffering native play. Invalidate
   // the promise before pause(), which may reject the earlier attempt.
   current.attempt=null;current.clip.pause();setPlaying(false);return;
  }
  beforePlay?.();window.dispatchEvent(new Event("1muslim:audio-focus"));
  if(current?.key!==verseKey){
   stop();
   // Profile's reciter CDN uses the global ayah number, independently of
   // the optional approved first-party recording manifest.
   const url=source?.key===verseKey?source.url:"https://cdn.islamic.network/quran/audio/128/ar.alafasy/"+globalAyah+".mp3";
   const clip=new Audio(url);clip.preload="auto";
   const created:{key:string;clip:HTMLAudioElement;attempt:object|null}={key:verseKey,clip,attempt:null};
   current=created;audio.current=created;
   // Native interruptions (for example an OS audio focus loss) can pause
   // playback outside our button. Only reflect events for the current clip
   // and its actual state; a queued pause must not cancel a newer play.
   clip.onpause=()=>{if(audio.current===created&&clip.paused&&!created.attempt)setPlaying(false)};
   clip.onplaying=()=>{if(audio.current===created&&!clip.paused&&!created.attempt)setPlaying(true)};
   clip.onended=()=>{if(audio.current===created)stop()};
   clip.onerror=()=>{if(audio.current===created){stop();setError(true)}};
  }
  const active=current,attempt={};active.attempt=attempt;setError(false);
  // Keep the native play call in the original tap for iOS Safari.
  void active.clip.play().then(()=>{
   if(audio.current!==active||active.attempt!==attempt)return;
   active.attempt=null;
   if(!active.clip.paused)setPlaying(true);
  }).catch(()=>{
   if(audio.current!==active||active.attempt!==attempt)return;
   active.attempt=null;stop();setError(true);
  });
 },[verseKey,source,stop]);
 return {playing,playingKey:playing?audio.current?.key:null,error,stop,toggle};
}
