"use client";
import {useLayoutEffect,useRef,useState} from "react";
import {hudHudNamedBirdCaption} from "./hudhud-public-scene-topics";
import {hudHudChooseThreeQueuedPhotos,HUDHUD_SINGLE_DIRECTOR_HOLD_MS,
 HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX,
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
 // Selection and retention must use the same eligibility rules. A URL
 // alone is not evidence: the caption or spoken subject can be corrected
 // while the image remains in a late provider batch.
 const eligible=contenders.filter(item=>!blocked.includes(item.photo.src)&&
  Boolean(hudHudChooseThreeQueuedPhotos([item],null,spokenContext)));
 const signature=JSON.stringify(eligible.map(x=>[x.lane,x.order,x.photo.src,x.photo.title,x.photo.source]));
 const sendNext=()=>{
  const st=state.current;
  if(!st.playing||st.timer||!st.current||!st.queue.length||document.hidden)return;
  // Do not rotate away from an accurate named-bird photo during the same beat.
  // A genuine sceneKey change can still select a different verified subject.
  const namedBird=hudHudNamedBirdCaption(contextRef.current);
  if(namedBird&&namedBird.test(st.current.title||""))return;
  const remaining=Math.max(0,HUDHUD_SINGLE_DIRECTOR_HOLD_MS-(Date.now()-st.shownAt));
  st.timer=setTimeout(()=>{
   st.timer=null;
   if(!st.playing||document.hidden)return;
   // Never repeat a frame during this search merely to fill time. New
   // verified photos can join later without interrupting a decoded image.
   const unseen=st.queue.filter(x=>!st.recent.includes(x.photo.src));
   if(!unseen.length)return;
   const pick=hudHudChooseThreeQueuedPhotos(unseen,st.current?.src||null,
    contextRef.current,st.recent);
   if(!pick)return;
   st.recent.push(pick.photo.src);
   st.current=pick.photo;st.shownAt=Date.now();
   setDisplayed(pick.photo);
   st.queue=st.candidates.filter(x=>x.photo.src!==pick.photo.src&&
    !st.recent.includes(x.photo.src)).slice(0,HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX);
   promoteRef.current();
  },remaining);
 };
 promoteRef.current=sendNext;
 // Reconcile scene selection and stop obsolete rotation before the browser
 // paints. Already eligible candidates must not spend a frame as null.
 useLayoutEffect(()=>{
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
  const safe=eligible;
  st.candidates=safe;
  // A change of spoken subject replaces stale waiting image candidates.
  if(st.scene!==sceneKey){
   st.scene=sceneKey;clear();st.queue=[];
   if(!safe.some(item=>item.photo.src===st.current?.src)){
    st.current=null;st.shownAt=0;setDisplayed(null);
   }
   // Scene boundaries, explicit Back/Next and newly spoken visual subjects
   // can advance the image, but cannot trigger a second competing timer.
   // Keep the entire answer's seen list so adjacent slides do not oscillate.
   const nextScene=hudHudChooseThreeQueuedPhotos(safe,null,spokenContext,st.recent);
   if(nextScene&&nextScene.photo.src!==st.current?.src){
    st.current=nextScene.photo;st.shownAt=Date.now();
    if(!st.recent.includes(nextScene.photo.src))st.recent.push(nextScene.photo.src);
    setDisplayed(nextScene.photo);
   }
  }
  if(st.current&&blocked.includes(st.current.src)){
   // Only an explicitly rejected/failed photo should be cleared early;
   // an arrived image batch MUST NOT interrupt the first selected frame.
   clear();st.current=null;st.shownAt=0;setDisplayed(null);
  }
  // Eligibility can change without a sceneKey change (late source batches,
  // correction or a newly resolved exact subject). A hidden stale current
  // frame must not prevent an immediate replacement, even while paused.
  if(st.current&&!safe.some(item=>item.photo.src===st.current?.src)){
   clear();st.current=null;st.shownAt=0;setDisplayed(null);
  }
  st.queue=safe.filter(x=>x.photo.src!==st.current?.src&&
   !st.recent.includes(x.photo.src))
   .sort((a,b)=>a.order-b.order).slice(0,HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX);
  if(!st.current){
   // Prefer unseen images. If all currently eligible images were seen,
   // restore a verified candidate instead of leaving Back/Next or a late
   // source update blank. This exception never affects timed rotation.
   const opening=hudHudChooseThreeQueuedPhotos(st.queue,null,spokenContext)||
    hudHudChooseThreeQueuedPhotos(safe,null,spokenContext);
   if(opening){
    st.current=opening.photo;st.shownAt=Date.now();setDisplayed(opening.photo);
    if(!st.recent.includes(opening.photo.src))st.recent.push(opening.photo.src);
    st.queue=safe.filter(x=>x.photo.src!==opening.photo.src&&
     !st.recent.includes(x.photo.src)).slice(0,HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX);
   }
  }
  if(!playing)clear();else promoteRef.current();
 },[presentationKey,sceneKey,signature,spokenContext,playing,pinned?.src,blocked.join("|")]);
 useLayoutEffect(()=>()=>{
  const timer=state.current.timer;
  if(timer!==null)clearTimeout(timer);
 },[]);
 // Never briefly reuse a photo from the previous request before the reset
 // effect runs; no unrelated "cats" frame in an entirely new presentation.
 if(!displayed||blocked.includes(displayed.src)||state.current.key!==presentationKey)return null;
 if(pinned)return pinned;
 // An effect runs after paint. Hide the prior owner synchronously when a
 // cue changes, including scenes for which there are no verified images.
 return eligible.find(item=>item.photo.src===displayed.src)?.photo??null;
}
