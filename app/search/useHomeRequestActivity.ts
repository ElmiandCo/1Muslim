"use client";
import {useCallback,useLayoutEffect,useRef,useState} from "react";
import {createHomeRequestController,type HomeRequestController} from "./home-request-controller.mjs";
import {visibleHomeRequestActivity,type HomeRequestActivityState} from "./home-request-activity.mjs";
import type {HomeConversationAnchor} from "../lib/hudhud-conversation-metadata.mjs";
import {announceRecentAction} from "../lib/account-recents-client";

/** Mount once in the existing Home request owner, not in the drawer. Undefined
 * owner means unresolved identity (fail closed), null means verified guest.
 * Only a current, verified opt-in may pass true for a member. Nothing survives
 * account/consent changes, unmount or a cached-page exit; opening/closing the
 * drawer itself has no effect on the real request. */
export function useHomeRequestActivity(ownerId:string|null|undefined,historyConsent=false){
 const retain=ownerId!==null&&historyConsent===true;
 const scopeKey=ownerId===undefined?null:JSON.stringify([ownerId,retain]);
 const current=useRef<{key:string;controller:HomeRequestController}|null>(null);
 const [view,setView]=useState<{key:string;state:HomeRequestActivityState}|null>(null);
 useLayoutEffect(()=>{
  let disposed=false;
  const revoke=()=>{
   const previous=current.current;current.current=null;
   previous?.controller.close();
   if(!disposed)setView(null);
  };
  const start=()=>{
   revoke();
   if(disposed||scopeKey===null||ownerId===undefined)return;
   let sessionId:string;
   try{sessionId=globalThis.crypto.randomUUID()}catch{return}
   const controller:HomeRequestController|null=createHomeRequestController({sessionId,ownerId,historyConsent:retain},{
    onChange:state=>{
     if(!disposed&&current.current?.controller===controller)setView(state?{key:scopeKey,state}:null);
    }
   });
   if(!controller)return;
   const state=controller.getSnapshot();
   if(!state)return;
   current.current={key:scopeKey,controller};setView({key:scopeKey,state});
  };
  const pagehide=()=>revoke();
  const pageshow=(event:PageTransitionEvent)=>{if(event.persisted)start()};
  start();
  window.addEventListener("pagehide",pagehide);
  window.addEventListener("pageshow",pageshow);
  return()=>{
   disposed=true;
   window.removeEventListener("pagehide",pagehide);
   window.removeEventListener("pageshow",pageshow);
   revoke();
  };
 },[scopeKey,ownerId,retain]);
 const begin=useCallback((eligible:boolean,anchor?:HomeConversationAnchor|null)=>{
  const lease=current.current;
  const started=lease&&lease.key===scopeKey?lease.controller.begin(eligible,anchor):null;
  if(!started||!ownerId||!anchor||anchor.category==="Private")return started;
  const id=ownerId;announceRecentAction(id,{kind:"search"});
  return Object.freeze({id:started.id,finish(status:"completed"|"failed"|"cancelled"){
   const accepted=started.finish(status);
   if(accepted&&current.current?.controller===lease?.controller)announceRecentAction(id,{kind:status==="completed"?"searchCompleted":status==="failed"?"searchFailed":"searchCancelled"});
   return accepted;
  }});
 },[scopeKey,ownerId]);
 const completedAnchor=useCallback((id:string)=>{
  const lease=current.current;
  if(!lease||lease.key!==scopeKey||ownerId===undefined)return null;
  const state=lease.controller.getSnapshot();
  const row=visibleHomeRequestActivity(state,ownerId,state?.sessionId).find(row=>row.id===id&&row.status==="completed");
  return row?.anchor??null;
 },[scopeKey,ownerId]);
 const requestActivity=view&&view.key===scopeKey?view.state:undefined;
 return {begin,completedAnchor,requestActivity,requestSessionId:requestActivity?.sessionId};
}
