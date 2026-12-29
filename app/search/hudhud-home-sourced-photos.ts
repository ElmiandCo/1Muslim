"use client";

import {useSyncExternalStore} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {safeGalleryUrl,type GalleryPhoto} from "./search-home-gallery-data";

/** Reuse an ALREADY FOUND Search/Explore image in HudHud's source-backed
 * narration. A published item is just visible public-source metadata, never
 * an image upload, AI-inferred caption or licensed artwork copy. Cache lives
 * in this browser tab only, with a strict query key and short expiration.
 */
const MAX_QUERIES=16;
const MAX_IMAGES=18;
const TTL_MS=180_000;
const EMPTY:HudHudImage[]=[];
const inTab=new Map<string,{time:number;images:HudHudImage[]}>();
const listeners=new Set<()=>void>();
// Use the full normalized query: truncation aliases distinct long questions
// and can publish a previous topic’s photos into the current presentation.
const keyFor=(value:string)=>value.trim().replace(/\s+/g," ").toLowerCase();
const notify=()=>listeners.forEach(listener=>listener());
export function clearHomeSourcedPhotos(){inTab.clear();notify()}
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener)}};
function getImages(key:string):HudHudImage[]{
 const result=inTab.get(key);
 return result&&Date.now()-result.time<TTL_MS?result.images:EMPTY;
}
export function publishHomeSourcedPhotos(question:string,photos:readonly GalleryPhoto[]):void{
 const key=keyFor(question);
 if(!key||!photos.length)return;
 const unique=new Set<string>(),images:HudHudImage[]=[];
 for(const photo of photos){
  const imageUrl=safeGalleryUrl(photo.imageUrl);
  const pageUrl=safeGalleryUrl(photo.pageUrl);
  const title=photo.title?.trim().slice(0,160);
  if(!imageUrl||!pageUrl||!title)continue;
  const candidate={
   imageUrl,thumbnailUrl:imageUrl,pageUrl,title,
   source:photo.source.trim().slice(0,85)||new URL(pageUrl).hostname,
   ...(photo.attribution?{attribution:photo.attribution.slice(0,160)}:{}),
   ...(photo.photographerUrl?{photographerUrl:safeGalleryUrl(photo.photographerUrl)||undefined}:{}),
   ...(photo.downloadLocation?{downloadLocation:photo.downloadLocation.slice(0,1100)}:{})
  };
  // Preserve distinct source evidence until downstream approval and
  // canonical asset reservation; the first source may be ineligible.
  const candidateKey=JSON.stringify({...candidate,title:title.toLowerCase()});
  if(unique.has(candidateKey))continue;
  unique.add(candidateKey);
  images.push(candidate);
  if(images.length>=MAX_IMAGES)break;
 }
 if(!images.length)return;
 const before=getImages(key);
 // Preserve snapshot identity only when all bounded source metadata agrees.
 // A changed page, credit or download reference must replace old provenance.
 if(before.length===images.length&&before.every((photo,i)=>
  JSON.stringify(photo)===JSON.stringify(images[i])))return;
 inTab.delete(key);inTab.set(key,{time:Date.now(),images});
 while(inTab.size>MAX_QUERIES){
  const first=inTab.keys().next().value;
  if(!first)break;
  inTab.delete(first);
 }
 notify();
}
/** Snapshot identity is stable until an actual photo batch arrives, avoiding
 * React useSyncExternalStore loops and preserving the current narrator. */
export function useHomeSourcedPhotos(question:string):HudHudImage[]{
 const key=keyFor(question);
 return useSyncExternalStore(subscribe,()=>getImages(key),()=>EMPTY);
}
