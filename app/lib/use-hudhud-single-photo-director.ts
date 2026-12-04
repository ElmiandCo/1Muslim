"use client";
import {useEffect,useRef,useState} from "react";
import {hudHudChooseThreeQueuedPhotos,HUDHUD_SINGLE_DIRECTOR_HOLD_MS,
 type HudHudDirectedPhoto,type HudHudQueuedPhoto} from "./hudhud-single-photo-director";

/** A SINGLE photo clock owns auto-rotation, cue images and queued candidate
 * replacement. No concurrent interval, per-provider timer or DOM slideshow
 * gets to replace a successfully selected opening frame.
 */
export function useHudHudSinglePhotoDirector({
 presentationKey,sceneKey,contenders,spokenContext,playing,pinned,blocked=[]
}:{
 presentationKey:string;sceneKey:string;contenders:readonly HudHudQueuedPhoto[];
 spokenContext:string;playing:boolean;pinned:HudHudDirectedPhoto|null;
 blocked?:readonly string[];
}):HudHudDirectedPhoto|null{
 const [displayed,setDisplayed]=useState<HudHudDirectedPhoto|null>(null);
 const contextRef=useRef(spokenContext);contextRef.current=spokenContext;
 const state=useRef({
  key:"",scene:"",current:null as HudHudDirectedPhoto|null,
  shownAt:0,queue:[] as HudHudQueuedPhoto[],recent:[] as string[],
  candidates:[] as HudHudQueuedPhoto[],playing:false,
  timer:null as ReturnType<typeof setTimeout>|null
 });
 const promoteRef=useRef<()=>void>(()=>{});
 const clear=()=>{
  const timer=state.current.timer;
  if(timer!==null){clearTimeout(timer);state.current.timer=null}
 };
 const signature=contenders.map(x=>x.lane+":"+x.order+":"+x.photo.src).join("|");
 const sendNext=()=>{
  const st=state.current;
  if(!st.playing||st.timer||!st.current||!st.queue.length||document.hidden)return;
  const remaining=Math.max(0,HUDHUD_SINGLE_DIRECTOR_HOLD_MS-(Date.now()-st.shownAt));
  st.timer=setTimeout(()=>{
   st.timer=null;
   if(!st.playing||document.hidden)return;
   const pick=hudHudChooseThreeQueuedPhotos(st.queue,st.current?.src||null,
    contextRef.current,st.recent);
   if(!pick)return;
   const current=st.current;
   if(current)st.recent=[...st.recent,current.src].slice(-3);
   st.current=pick.photo;st.shownAt=Date.now();
   setDisplayed(pick.photo);
   // Same three contenders may keep rotating during a long spoken beat;
   // each replacement is serialized by one 3.2-second hold clock.
   st.queue=st.candidates.filter(x=>x.photo.src!==pick.photo.src);
   promoteRef.current();
  },remaining);
 };
 promoteRef.current=sendNext;
 useEffect(()=>{
  const st=state.current;
  const newPresentation=st.key!==presentationKey;
  if(newPresentation){
   clear();st.key=presentationKey;st.scene=sceneKey;
   st.current=null;st.shownAt=0;st.queue=[];st.recent=[];
   setDisplayed(null);
  }
  st.playing=playing&&!pinned;
  if(pinned){
   clear();st.queue=[];st.candidates=[];
   if(st.current?.src!==pinned.src){
    st.current=pinned;st.shownAt=Date.now();setDisplayed(pinned);
   }
   return;
  }
  const safe=contenders.filter(x=>Boolean(x.photo.src));
  st.candidates=safe;
  // A change of spoken subject replaces stale waiting image candidates.
  if(st.scene!==sceneKey){
   st.scene=sceneKey;clear();st.queue=[];st.recent=[];
   // User-driven Next/Back is an explicit editor action, not an automatic
   // slideshow tick. Show that slide's own verified photo even while paused.
   if(!playing){
    const requested=hudHudChooseThreeQueuedPhotos(safe,null,spokenContext);
    if(requested&&requested.photo.src!==st.current?.src){
     st.current=requested.photo;st.shownAt=Date.now();
     setDisplayed(requested.photo);
    }
   }
  }
  if(st.current&&blocked.includes(st.current.src)){
   // Only an explicitly rejected/failed photo should be cleared early;
   // an arrived image batch MUST NOT interrupt the first selected frame.
   clear();st.current=null;st.shownAt=0;setDisplayed(null);
  }
  st.queue=safe.filter(x=>x.photo.src!==st.current?.src)
   .sort((a,b)=>a.order-b.order).slice(0,3);
  if(!st.current){
   const opening=hudHudChooseThreeQueuedPhotos(st.queue,null,spokenContext);
   if(opening){
    st.current=opening.photo;st.shownAt=Date.now();setDisplayed(opening.photo);
    st.queue=safe.filter(x=>x.photo.src!==opening.photo.src);
   }
  }
  if(!playing)clear();else promoteRef.current();
 },[presentationKey,sceneKey,signature,spokenContext,playing,pinned?.src,blocked.join("|")]);
 useEffect(()=>()=>{
  const timer=state.current.timer;
  if(timer!==null)clearTimeout(timer);
 },[]);
 // Never briefly reuse a photo from the previous request before the reset
 // effect runs; no unrelated "cats" frame in an entirely new presentation.
 return state.current.key===presentationKey?displayed:null;
}
