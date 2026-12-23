"use client";
import {useEffect,useState} from "react";
import type {HudHudPublicMotion} from "../../lib/server/hudhud-public-motion";
import {hudHudConversationNeedsNoWebPhotos} from "../lib/hudhud-family-visual-safety.ts";

const cache=new Map<string,{expires:number;motion:HudHudPublicMotion|null}>();
const pending=new Map<string,Promise<HudHudPublicMotion|null>>();
async function lookup(subject:string,idleMode:boolean):Promise<HudHudPublicMotion|null>{
 const key=subject.toLowerCase(),old=cache.get(key);
 if(old&&old.expires>Date.now())return old.motion;
 const running=pending.get(key);if(running)return running;
 const task=fetch("/api/hudhud/public-motion?q="+encodeURIComponent(subject)+(idleMode?"&idle=1":""),{
  cache:"no-store",signal:AbortSignal.timeout(14000)
 }).then(async response=>{
  if(!response.ok)return null;
  const data=await response.json() as {motion?:HudHudPublicMotion|null};
  const motion=data?.motion;
  if(!motion||!(motion.kind==="video"||motion.kind==="gif")||
   !motion.src?.startsWith("https://")||!motion.poster?.startsWith("https://")||
   !motion.sourceUrl?.startsWith("https://"))return null;
  return motion;
 }).catch(()=>null).then(value=>{
  cache.set(key,{expires:Date.now()+(value?180000:30000),motion:value});
  if(cache.size>45)cache.delete(cache.keys().next().value!);
  return value;
 }).finally(()=>pending.delete(key));
 pending.set(key,task);return task;
}
/** Shared cache means Home hero and narrated film don't pay twice.
 * A stale response can NEVER paint a different speaking subject. */
export function useHudHudPublicMotion(subject:string|null,enabled:boolean,idleMode=false){
 const clean=(subject||"").trim().slice(0,80);
 const key=enabled&&!hudHudConversationNeedsNoWebPhotos(clean)?clean.toLowerCase():"";
 const [state,setState]=useState<{key:string;motion:HudHudPublicMotion|null}>({key:"",motion:null});
 useEffect(()=>{
  if(!key){setState({key:"",motion:null});return;}
  let mounted=true;
  const fresh=cache.get(key);
  if(fresh&&fresh.expires>Date.now()){
   setState({key,motion:fresh.motion});return;
  }
  setState({key,motion:null});
  void lookup(clean,idleMode).then(motion=>{if(mounted)setState({key,motion})});
  return()=>{mounted=false};
 },[key,clean,idleMode]);
 return enabled&&state.key===key?state.motion:null;
}
