"use client";

import {useSyncExternalStore} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {safeGalleryUrl,type GalleryPhoto} from "./search-home-gallery-data";

/**
 * In-tab handoff from the existing Explore image search to HudHud's presenter.
 * SearchFeatureRails already fetched and displayed these results; do not issue
 * a second provider request merely to show the same photographs in HudHud.
 * No persistent storage, user history, or extra network requests.
 */
const MAX_QUERIES=16;
const MAX_PHOTOS=15;
const EMPTY:HudHudImage[]=[];
const photosByQuestion=new Map<string,HudHudImage[]>();
const subscribers=new Set<()=>void>();
const keyFor=(query:string)=>query.trim().replace(/\s+/g," ").slice(0,90).toLowerCase();

function subscribe(notify:()=>void){
 subscribers.add(notify);
 return()=>{subscribers.delete(notify)};
}

export function publishHomeSourcedPhotos(question:string,photos:readonly GalleryPhoto[]):void{
 const key=keyFor(question);
 if(!key||!photos.length)return;
 const seen=new Set<string>();
 const verified:HudHudImage[]=[];
 for(const item of photos){
  const src=safeGalleryUrl(item.imageUrl);
  const pageUrl=safeGalleryUrl(item.pageUrl);
  if(!src||!pageUrl||seen.has(src)||!item.title.trim())continue;
  seen.add(src);
  verified.push({imageUrl:src,thumbnailUrl:src,pageUrl,
   title:item.title.slice(0,160),source:item.source.slice(0,80)});
  if(verified.length>=MAX_PHOTOS)break;
 }
 if(!verified.length)return;
 const previous=photosByQuestion.get(key);
 if(previous&&previous.length===verified.length&&
  previous.every((item,index)=>item.imageUrl===verified[index].imageUrl&&item.title===verified[index].title))return;
 // Bounded ephemeral cache makes results available regardless of whether
 // HudHud or Explore mounts first. Each answer only sees its own query.
 photosByQuestion.delete(key);
 photosByQuestion.set(key,verified);
 while(photosByQuestion.size>MAX_QUERIES){
  const oldest=photosByQuestion.keys().next().value;
  if(!oldest)break;
  photosByQuestion.delete(oldest);
 }
 subscribers.forEach(notify=>notify());
}

/** Subscribe to photos already present beneath this exact search question. */
export function useHomeSourcedPhotos(question:string):HudHudImage[]{
 const key=keyFor(question);
 return useSyncExternalStore(subscribe,()=>photosByQuestion.get(key)||EMPTY,()=>EMPTY);
}
