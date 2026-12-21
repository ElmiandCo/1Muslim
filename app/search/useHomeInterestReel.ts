"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {buildInterestReel,emptyInterestMemory,noteInterestSearch,noteInterestSlide,parseInterestMemory,
 type InterestMemory,type InterestSlide,type SearchImage} from "./home-interest-engine";
import {HOME_GALLERY_PHOTOS,galleryPhotosFromSource,safeGalleryUrl} from "./search-home-gallery-data";
import {hudHudFamilyPhotoMetadataAllowed} from "../lib/hudhud-family-visual-safety.ts";

// V2 drops legacy watched-image metadata that predates pixel moderation.
const STORE_PREFIX="1muslim:home:private-interests:v2:";
// V2 prevents display of old unmoderated browser photo caches.
const CACHE_PREFIX="1muslim:home:interest-photos:v2:";
const PHOTO_CACHE_MS=8*60*60*1000;
const isEnabled=(scope:string)=>scope==="guest-home"||scope.startsWith("member:");
const accountStorage=(scope:string):Storage|null=>{
 if(typeof window==="undefined"||!isEnabled(scope))return null;
 try{return scope==="guest-home"?window.sessionStorage:window.localStorage}catch{return null}
};
function readMemory(scope:string):InterestMemory{
 try{
  const raw=accountStorage(scope)?.getItem(STORE_PREFIX+scope);
  return parseInterestMemory(raw?JSON.parse(raw):null);
 }catch{return emptyInterestMemory()}
}
function saveMemory(scope:string,memory:InterestMemory){
 try{accountStorage(scope)?.setItem(STORE_PREFIX+scope,JSON.stringify(memory))}catch{}
}
function readPhotoCache(scope:string):Record<string,SearchImage[]>{
 try{
  const raw=window.sessionStorage.getItem(CACHE_PREFIX+scope);
  if(!raw)return {};
  const data=JSON.parse(raw) as {at?:number;photos?:Record<string,SearchImage[]>};
  if(!data.at||Date.now()-data.at>PHOTO_CACHE_MS||!data.photos)return {};
  const filtered:Record<string,SearchImage[]>={};
  for(const [query,photos] of Object.entries(data.photos).slice(0,8)){
   if(!Array.isArray(photos))continue;
   filtered[query]=photos.filter(p=>p&&hudHudFamilyPhotoMetadataAllowed(p)&&
    safeGalleryUrl(p.imageUrl)&&safeGalleryUrl(p.pageUrl)).slice(0,5);
  }
  return filtered;
 }catch{return {}}
}
function savePhotoCache(scope:string,photos:Record<string,SearchImage[]>){
 try{window.sessionStorage.setItem(CACHE_PREFIX+scope,JSON.stringify({at:Date.now(),photos}))}catch{}
}
/** No cloud profile or cross-user history. Only a few searched topics, bounded
 * existing image-search calls, and photos actually displayed in a presentation.
 * Current HudHud narration always takes precedence over this idle reel.
 */
export function useHomeInterestReel({scope,question,watchedPhoto,sceneIndex,answerId,idle}:{
 scope:string;question:string;watchedPhoto:SearchImage|null;sceneIndex:number;
 answerId:string;idle:boolean;
}):InterestSlide[]{
 const [memory,setMemory]=useState<InterestMemory>(emptyInterestMemory);
 const [photos,setPhotos]=useState<Record<string,SearchImage[]>>({});
 const displayed=useRef<Set<string>>(new Set());
 const requested=useRef<Set<string>>(new Set());
 const seenScope=useRef("");
 useEffect(()=>{
  seenScope.current=scope;
  displayed.current=new Set();
  requested.current=new Set();
  setMemory(readMemory(scope));
  setPhotos(readPhotoCache(scope));
 },[scope]);
 useEffect(()=>{
  if(!isEnabled(scope)||seenScope.current!==scope)return;
  const text=question.trim();
  if(!text)return;
  const next=noteInterestSearch(readMemory(scope),text);
  saveMemory(scope,next);setMemory(next);
 },[scope,question]);
 useEffect(()=>{
  if(!isEnabled(scope)||seenScope.current!==scope||!answerId||sceneIndex<0||!watchedPhoto||!question.trim())return;
  const key=answerId+"|"+sceneIndex+"|"+watchedPhoto.imageUrl;
  if(displayed.current.has(key))return;
  displayed.current.add(key);
  const next=noteInterestSlide(readMemory(scope),question,watchedPhoto);
  saveMemory(scope,next);setMemory(next);
 },[scope,answerId,question,sceneIndex,watchedPhoto?.imageUrl]);
 // Return to familiar searches while keeping the first search weighted.
 // Never issue a search for a speculative related topic or while narration
 // is active. Existing provider quota and cache govern these calls.
 const queryKeys=useMemo(()=>{
  const latest=memory.interests.slice().sort((a,b)=>b.lastAt-a.lastAt).slice(0,4).map(item=>item.query);
  const first=memory.firstQuery;
  if(first&&memory.interests.some(item=>item.query===first)&&!latest.includes(first))latest[latest.length-1]=first;
  return latest;
 },[memory.interests,memory.firstQuery]);
 const signature=queryKeys.join("\u001f");
 useEffect(()=>{
  if(!idle||!isEnabled(scope)||seenScope.current!==scope||!signature)return;
  const ctrl=new AbortController();
  const keys=signature.split("\u001f").filter(Boolean).slice(0,4);
  void (async()=>{
   for(const query of keys){
    if(ctrl.signal.aborted||document.hidden)break;
    if(requested.current.has(query))continue;
    requested.current.add(query);
    const cached=readPhotoCache(scope);
    if(Object.prototype.hasOwnProperty.call(cached,query)){
     setPhotos(old=>({...old,[query]:cached[query]}));continue;
    }
    try{
     const response=await fetch("/api/web-search/images?q="+encodeURIComponent(query),{
      signal:ctrl.signal,cache:"no-store"
     });
     if(!response.ok)continue;
     const payload=await response.json() as {results?:unknown};
     const sourced=galleryPhotosFromSource(payload.results).slice(0,5);
     if(!ctrl.signal.aborted&&sourced.length){
      const next:Record<string,SearchImage[]>={...readPhotoCache(scope),[query]:sourced};
      savePhotoCache(scope,next);
      setPhotos(old=>({...old,[query]:sourced}));
     }
    }catch{/* Offline/quota-limited: keep accurate original discovery images. */}
   }
  })();
  return()=>ctrl.abort();
 },[idle,scope,signature]);
 return useMemo(()=>buildInterestReel(memory,photos,HOME_GALLERY_PHOTOS,24),
  [memory,photos]);
}
