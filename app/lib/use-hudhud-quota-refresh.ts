"use client";
import {useEffect,useRef,useState} from "react";
import {verifiedHudHudQuota,type HudHudQuota} from "./hudhud-access-ladder.mjs";
import {HUDHUD_USAGE_EVENT,publishHudHudUsage} from "./hudhud-usage-rewards.mjs";
/** Refresh on verified response and return from checkout; never infer paid
 * access from the URL, a browser-local flag, or a payment click. */
export function useHudHudQuotaRefresh(scope:string,onLimit:(reached:boolean)=>void){
 const [quota,setQuota]=useState<HudHudQuota|null>(null);
 const cb=useRef(onLimit);cb.current=onLimit;
 useEffect(()=>{
  if(!scope)return;
  let active=true,controller:AbortController|null=null;
  setQuota(null);
  const apply=(payload:unknown)=>{
   const value=verifiedHudHudQuota(payload);
   if(!active||!value)return;
   setQuota(value);cb.current(value.limitReached);
  };
  const refresh=()=>{
   controller?.abort();const request=new AbortController();controller=request;
   void fetch("/api/discover/ask",{cache:"no-store",signal:request.signal})
    .then(async r=>{if(!r.ok)throw Error("Usage unavailable");return r.json()})
    .then(data=>{if(active&&!request.signal.aborted)publishHudHudUsage(data,false)})
    .catch(()=>{});
  };
  const answer=(event:Event)=>{
   const detail=(event as CustomEvent<unknown>).detail;
   if(!verifiedHudHudQuota(detail))return;
   controller?.abort();apply(detail);
  };
  window.addEventListener(HUDHUD_USAGE_EVENT,answer);
  window.addEventListener("focus",refresh);
  window.addEventListener("pageshow",refresh);
  refresh();
  return()=>{active=false;controller?.abort();window.removeEventListener(HUDHUD_USAGE_EVENT,answer);window.removeEventListener("focus",refresh);window.removeEventListener("pageshow",refresh)};
 },[scope]);
 return quota;
}
