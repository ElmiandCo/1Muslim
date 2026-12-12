"use client";

import {useEffect,useMemo,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import type {HudHudStoryScene} from "../lib/hudhud-storyboard";
import {personTimeline,spokenPerson,type PersonCue} from "../lib/hudhud-person-timeline";
import {hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety";

// Individually reviewed public-domain paintings with stable Commons credits.
// These two work even if discovery is down during the ordinal example.
const reviewed=new Map([
 ["John Adams",["thumb/7/75/John_Adams_Portrait.jpg/960px-John_Adams_Portrait.jpg","Gilbert Stuart"]],
 ["James Monroe",["2/24/James_Monroe_Portrait.jpg","Artist unknown"]]
]);
async function resolvePortrait(name:string,role:string,signal:AbortSignal):Promise<HudHudImage|null>{
 const known=role==="president"&&reviewed.get(name);
 if(known){
  const imageUrl="https://upload.wikimedia.org/wikipedia/commons/"+known[0];
  return {title:name,imageUrl,thumbnailUrl:imageUrl,
   pageUrl:"https://commons.wikimedia.org/wiki/File:"+name.replaceAll(" ","_")+"_Portrait.jpg",
   source:known[1]+" · Wikimedia Commons · Public domain"};
 }
 const query="portrait:"+role+":"+name;
 const response=await fetch("/api/web-search/images?q="+encodeURIComponent(query),{signal});
 if(!response.ok)return null;
 const data=await response.json();
 const image=data?.results?.[0];
 return data?.query===query&&image?.title===name&&image.license&&
  image.pageUrl?.startsWith("https://commons.wikimedia.org/wiki/File:")&&
  image.imageUrl?.startsWith("https://upload.wikimedia.org/")?image:null;
}
/** Bound image decoding to the same request deadline as portrait lookup.
 * A stalled image must not consume one of the two workers indefinitely. */
export function decodeHudHudPortrait(url:string,signal:AbortSignal):Promise<boolean>{
 return new Promise(resolve=>{
  if(signal.aborted){resolve(false);return}
  const img=new Image();
  let settled=false;
  const finish=(ok:boolean)=>{
   if(settled)return;
   settled=true;signal.removeEventListener("abort",abort);
   resolve(ok);
  };
  const abort=()=>{
   finish(false);
   img.removeAttribute("src");
  };
  signal.addEventListener("abort",abort,{once:true});
  img.referrerPolicy="no-referrer";
  try{
   img.src=url;
   void img.decode().then(()=>finish(!signal.aborted&&img.naturalWidth>0&&img.naturalHeight>0),()=>finish(false));
  }catch{finish(false)}
 });
}
const identity=(cue:PersonCue)=>cue.role+":"+cue.name;
const noCue={active:false,photo:null};

// Select by the spoken timeline, not the last portrait that happened to paint.
// A missing new person's portrait must not inherit an earlier person's face.
export function selectHudHudPortraitFrame(cues:readonly PersonCue[],scenes:readonly {narration:string}[],
 scene:number,offset:number,items:ReadonlyMap<string,HudHudImage>|undefined){
 if(!cues.length)return noCue;
 const sameScene=cues.some(c=>c.scene===scene);
 let cue=spokenPerson(cues,scene,offset);
 if(!sameScene){
  const prior=cues.filter(c=>c.scene<scene).at(-1);
  // Carry only a continuous pronoun-led passage after the prior named cue.
  // A rewind or a non-person slide cannot resurrect a future/stale portrait.
  const continuation=prior&&scene<scenes.length&&scenes.slice(prior.scene+1,scene+1).every(part=>
   /^(?:he|she|his|her|they|their|during (?:his|her))\b/i.test(part.narration.trim()));
  if(!continuation)return noCue;
  cue=prior;
 }
 return {active:true,photo:cue?items?.get(identity(cue))??null:null};
}


// The scene clock, never completion order, selects the visible portrait.
// Store only decoded candidates. A late prior subject may be useful on
// rewind, but cannot displace the current frame.
export function useHudHudPortraits(enabled:boolean,session:string,question:string,
 scenes:readonly HudHudStoryScene[],scene:number,offset:number){
 const cues=useMemo(()=>enabled?personTimeline(question,scenes):[],[enabled,question,scenes]);
 const turn=useMemo(()=>({session,cues}),[session,cues]);
 const [ready,setReady]=useState<{turn:typeof turn;items:Map<string,HudHudImage>}>();

 useEffect(()=>{
  if(!turn.cues.length)return;
  const controller=new AbortController();
  const queue=[...new Map(turn.cues.map(c=>[identity(c),c])).values()].slice(0,10);
  const worker=async()=>{
   while(queue.length&&!controller.signal.aborted){
    const next=queue.shift()!;
    const request=new AbortController();
    const stop=()=>request.abort();
    controller.signal.addEventListener("abort",stop);
    const timer=setTimeout(stop,14000);
    try{
     const photo=await resolvePortrait(next.name,next.role,request.signal);
     if(!photo||request.signal.aborted||!hudHudFamilyPhotoMetadataAllowed(photo)||
        !hudHudPhotoIsSuitableDisplayFormat(photo,next.name))continue;
     if(!await decodeHudHudPortrait(photo.imageUrl,request.signal)||
        request.signal.aborted||controller.signal.aborted)continue;
     setReady(old=>({turn,items:new Map(old?.turn===turn?old.items:[]).set(identity(next),photo)}));
    }catch{/* Missing, rejected and undecodable portraits leave the slide intact. */}
    finally{clearTimeout(timer);controller.signal.removeEventListener("abort",stop)}
   }
  };
  void Promise.all([worker(),worker()]);
  return ()=>controller.abort();
 },[turn]);
 return selectHudHudPortraitFrame(cues,scenes,scene,offset,ready?.turn===turn?ready.items:undefined);
}
