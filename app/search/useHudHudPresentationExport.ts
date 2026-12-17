"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {exportHudHudVideo,hudHudExportPlanKey} from "./hudhud-presentation-video-export";
import type {HudHudTrackEntry} from "../lib/hudhud-independent-presentation-tracks";
import type {CreditPhoto} from "../lib/hudhud-slide-entry";

type Download={url:string;name:string};
type Props={session:string;enabled:boolean;scenes:readonly {narration:string}[];entries:readonly HudHudTrackEntry[];photos:readonly (CreditPhoto&{thumbnailUrl?:string})[]};
export function useHudHudPresentationExport({session,enabled,scenes,entries,photos}:Props){
 const active=useRef<AbortController|null>(null),file=useRef<Download|null>(null);
 const [state,setState]=useState<{busy:boolean;status:string;download:Download|null;saved:boolean}>({busy:false,status:"",download:null,saved:false});
 const planKey=useMemo(()=>enabled?hudHudExportPlanKey(scenes,entries,photos):null,[enabled,scenes,entries,photos]);
 const prior=useRef({session,enabled,planKey});
 // Before the updated presentation can be interacted with, abort obsolete work and revoke its file.
 useLayoutEffect(()=>{
  const old=prior.current;
  const changed=old.session===session&&old.enabled&&enabled&&old.planKey!==planKey;
  prior.current={session,enabled,planKey};
  setState(previous=>({busy:false,status:changed&&(previous.busy||previous.download)?"Presentation changed. Export again to include the current narration and permitted visuals.":"",download:null,saved:false}));
  const visibility=()=>{if(document.hidden)active.current?.abort()};
  document.addEventListener("visibilitychange",visibility);
  return()=>{
   document.removeEventListener("visibilitychange",visibility);
   active.current?.abort();active.current=null;
   if(file.current)URL.revokeObjectURL(file.current.url);file.current=null;
  };
 },[session,enabled,planKey]);
 useEffect(()=>{
  if(state.busy||state.download||!state.status)return;
  const timer=window.setTimeout(()=>setState(old=>({...old,status:""})),6000);
  return()=>window.clearTimeout(timer);
 },[state.busy,state.download,state.status]);
 const markSaved=()=>setState(old=>({...old,saved:true,status:"Video download requested."}));
 const action=()=>{
  if(!enabled)return;
  if(active.current){active.current.abort();return}
  if(file.current){
   const link=document.createElement("a");link.href=file.current.url;link.download=file.current.name;
   document.body.append(link);link.click();link.remove();markSaved();return;
  }
  const controller=new AbortController();active.current=controller;
  setState({busy:true,status:"Preparing a narrated video…",download:null,saved:false});
  void exportHudHudVideo(scenes,entries,photos,controller.signal,status=>{
   if(active.current===controller)setState(old=>({...old,status}));
  }).then(result=>{
   if(active.current!==controller)return;
   if(controller.signal.aborted){setState({busy:false,status:"Video export cancelled.",download:null,saved:false});return}
   const download={url:URL.createObjectURL(result.blob),name:"1Muslim-HudHud-presentation."+result.extension};
   file.current=download;
   setState({busy:false,status:"Ready to save "+result.extension.toUpperCase()+(result.omitted?" · "+result.omitted+" unavailable/restricted media replaced by text cards":"")+".",download,saved:false});
  }).catch(error=>{
   if(active.current!==controller)return;
   setState({busy:false,status:controller.signal.aborted?"Video export cancelled.":error instanceof Error?error.message:"Unable to export video.",download:null,saved:false});
  }).finally(()=>{if(active.current===controller)active.current=null});
 };
 return {...state,hold:state.busy||Boolean(state.download&&!state.saved)||Boolean(!state.download&&state.status),action,markSaved};
}
