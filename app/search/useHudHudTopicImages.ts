"use client";

import {useEffect,useMemo,useState,useSyncExternalStore} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {africaRequest,africaQueries,topicalTitle} from "../lib/hudhud-continuity";
import {historicalTopic,historicalImageEvidence} from "../lib/hudhud-home-media";
import {hudHudFootwearTopics,hudHudHeelSubject} from "../lib/hudhud-footwear-visuals";
import {visualLock,visualEvidence} from "../lib/hudhud-open-visual-intent";
import {planHudHudMedia} from "../lib/hudhud-media-director";
import {hudHudWeddingFlowerTopics,hudHudWeddingFlowerCaption} from "../lib/hudhud-presentation-topic";
import {hudHudResolvedScreenTitle,hudHudIdentifiedScreenStillQuery,hudHudScreenPosterSubject,hudHudScreenPosterCaptionMatches} from "../lib/hudhud-screen-media";
import {hudHudApprovedPlaceVisual,hudHudCuratedPlacePhotos} from "../lib/hudhud-visual-places";
import {hudHudPhotoIsRelevant,hudHudSourceMatchesSubject} from "../lib/hudhud-media-relevance";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {hudHudConversationNeedsNoWebPhotos,hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety.ts";
import {useHomeSourcedPhotos,clearHomeSourcedPhotos} from "./hudhud-home-sourced-photos";
import {rankHudHudImageResults} from "../../lib/server/hudhud-image-rank";
import {HUDHUD_PUBLIC_PHOTO_TOPICS} from "../lib/hudhud-public-scene-topics";
import {hudHudVisualFacetQueries} from "../lib/hudhud-visual-facets.mjs";
import {hudHudPhotoAssetKey} from "../lib/hudhud-smart-photo-filmstrip";
import type {ImageSearchResponse} from "../../lib/server/one-muslim-image-search";
import {publishImageQuotaNotice} from "../lib/hudhud-image-quota-notice";

import {constraints,matchesContext,searchTerm,subjectOf,visualVersion} from "../lib/hudhud-visual-training";
const releaseKey="1muslim:hudhud:visual-release";
let generation=0;
const subscribers=new Set<()=>void>();
const subscribeRelease=(listener:()=>void)=>{
 subscribers.add(listener);
 if(subscribers.size===1)window.addEventListener("storage",onStorage);
 return ()=>{subscribers.delete(listener);if(!subscribers.size)window.removeEventListener("storage",onStorage)};
};
function onStorage(event:StorageEvent){if(event.key===releaseKey)clearVisualCache()}
export function clearVisualCache(revision?:string){
 generation++;
 cache.clear();
 for(const job of inflight.values())job.controller.abort();
 inflight.clear();
 clearHomeSourcedPhotos();
 if(revision)try{localStorage.setItem(releaseKey,revision)}catch{}
 subscribers.forEach(fn=>fn());
}
const cache=new Map<string,{time:number;images:HudHudImage[];revision:string}>();
let checking:Promise<string>|null=null;
function currentRevision(){
 if(!checking)checking=fetch("/api/web-search/images?revision=1",{cache:"no-store",signal:AbortSignal.timeout(2000)})
  .then(async r=>r.ok?(await r.json()).revision as string:"").catch(()=>"").finally(()=>{checking=null});
 return checking;
}
type Lookup={promise:Promise<HudHudImage[]>;controller:AbortController;users:number};
const inflight=new Map<string,Lookup>();
function subscribe(lookup:Lookup,signal?:AbortSignal){
 lookup.users++;
 let done=false;
 const leave=()=>{
  if(done)return;
  done=true;signal?.removeEventListener("abort",leave);lookup.users--;
  // Give the newly mounted presentation a chance to adopt a shared lookup.
  queueMicrotask(()=>{if(!lookup.users)lookup.controller.abort()});
 };
 signal?.addEventListener("abort",leave,{once:true});
 return lookup.promise.finally(leave);
}
const TTL=180_000;

/** One fetch per public subject across both mounted Home/Storyboard components.
 * A second mounted hook reuses the same provider request rather than spending
 * two quota claims for the identical keyword. Retain successful photos briefly.
 */
function sourcePhotos(subject:string,signal?:AbortSignal,retryMissing=true):Promise<HudHudImage[]>{
 if(signal?.aborted)return Promise.resolve([]);
 const key=visualVersion+":"+subject.toLowerCase().trim();
 const cached=cache.get(key);
 if(cached&&Date.now()-cached.time<TTL){
  const issued=generation;
  return currentRevision().then(revision=>{
   if(signal?.aborted||issued!==generation)return [];
   if(revision&&cached.revision===revision)return cached.images;
   if(cache.get(key)===cached)cache.delete(key);
   return sourcePhotos(subject,signal,retryMissing);
  });
 }
 const running=inflight.get(key);
 if(running&&!running.controller.signal.aborted)return subscribe(running,signal);
 const controller=new AbortController();
 const timeout=window.setTimeout(()=>controller.abort(),20000);
 const fetchVerified=(query=subject)=>fetch("/api/web-search/images?q="+encodeURIComponent(query),{
  cache:"no-store",signal:controller.signal
 }).then(async response=>{
  if(!response.ok){
   const rejected=await response.clone().json().catch(()=>null);
   if(rejected?.imageQuota)publishImageQuotaNotice(rejected,controller.signal);
  }
  if(!response.ok)throw new Error("HudHud image provider returned "+response.status);
  const payload=await response.json() as ImageSearchResponse&{imageQuota?:unknown};
  if(payload.imageQuota)publishImageQuotaNotice(payload,controller.signal);
  const source=Array.isArray(payload.results)?payload.results:[];
  const valid=new Set((Array.isArray(payload.results)?rankHudHudImageResults(payload.results,subject):[]).map(item=>item.imageUrl));
  const images=source.filter(item=>valid.has(item.imageUrl)&&matchesContext(item.title,subject)&&hudHudWeddingFlowerCaption(item.title,subject)!==false)
   .map(item=>item.imageUrl===payload.preferredUrl?{...item,preferredVisual:true}:item);
  // A provider error/timeout must not poison this subject for three minutes.
  if(images.length&&!controller.signal.aborted){
   cache.set(key,{time:Date.now(),images,revision:payload.visualRevision||"baseline"});
   if(cache.size>42)cache.delete(cache.keys().next().value!);
  }
  return images;
 });
 // One recovery attempt on an empty successful primary lookup. The shared
 // in-flight request deduplicates recovery across Home/Storyboard. Never
 // retry an HTTP quota, billing, access or other provider error.
 const promise=fetchVerified().then(async images=>{
  if(images.length||!retryMissing||controller.signal.aborted)return images;
  await new Promise<void>(resolve=>window.setTimeout(resolve,650));
  if(controller.signal.aborted)return [];
  // Reuse the one existing empty-result recovery slot; keep every original constraint.
  const floral=hudHudWeddingFlowerTopics(subject);
  const retry=floral.length?floral[0].replace(/wedding flowers$/,"wedding bouquet"):subject;
  return fetchVerified(retry);
 }).finally(()=>{
  clearTimeout(timeout);
  if(inflight.get(key)?.controller===controller)inflight.delete(key);
 });
 const lookup={promise,controller,users:0};
 inflight.set(key,lookup);
 return subscribe(lookup,signal);
}

/** Reuse the exact SAME provider cache for silent speech-time photo lookups.
 * Regular submitted queries will reuse the in-flight/cached result. */
export function prefetchHudHudTopicPhotos(publicSubject:string,signal?:AbortSignal):Promise<HudHudImage[]>{
 return sourcePhotos(publicSubject,signal);
}

/** Optional chat stills share verification/cache but never request empty-result recovery. */
export function prefetchHudHudConversationStill(publicSubject:string,signal?:AbortSignal):Promise<HudHudImage[]>{
 return sourcePhotos(publicSubject,signal,false);
}

/** Give each public response subject-grounded photos, not a generic Nature photo.
 * Uses the existing Brave API through our rate-limited strict SafeSearch route.
 * Never transmits the full question or answer to image providers. Responses
 * start speaking immediately; photographs hydrate in as they are found.
 */
export function useHudHudTopicImages(question:string,answer:string,hasVerifiedImages:boolean,minimumImageTarget=0,
 pending?:{current:boolean}):HudHudImage[]{
 const decision=useMemo(()=>planHudHudMedia(question,answer),[question,answer]);
 const noWebPhotos=hudHudConversationNeedsNoWebPhotos(question);
 const identified=hudHudResolvedScreenTitle(question,answer);
 const screenQuery=identified?hudHudIdentifiedScreenStillQuery(identified.title):"";
 const screenSubject=screenQuery?hudHudScreenPosterSubject(screenQuery):null;
 const blockedMedia=/\b(?:no\s+(?:images?|photos?|pictures?)|without\s+(?:images?|photos?|pictures?)|text[- ]only|don['’]?t\s+show\s+(?:images?|photos?|pictures?)|my|mine|our|ours|private|confidential|password|account\s+(?:number|details)|medical\s+records?|secret|ssn)\b|@/i.test(question);
 // Explore has already retrieved source-linked Brave / Wikimedia images
 // for this exact submitted question. Hand them to HudHud immediately
 // instead of waiting for a duplicate provider search or a catalog entry.
 const visibleSearchResults=useHomeSourcedPhotos(question);
 const shared=useMemo(()=>visibleSearchResults.filter(photo=>{
  const url=safeGalleryUrl(photo.thumbnailUrl)||safeGalleryUrl(photo.imageUrl);
  return Boolean(!blockedMedia&&!noWebPhotos&&hudHudFamilyPhotoMetadataAllowed(photo)&&hudHudPhotoIsSuitableDisplayFormat(photo,question)&&url&&safeGalleryUrl(photo.pageUrl)&&
   topicalTitle(photo.title,question)&&(africaRequest(question)||hudHudPhotoIsRelevant(photo.title,question,answer))&&
   hudHudApprovedPlaceVisual(url,question,answer,photo.pageUrl));
 }),[visibleSearchResults,question,answer,blockedMedia,noWebPhotos]);
 // Source-credited real photos of named public places are available on the
 // very first render, regardless of Brave API availability or network delay.
 const curated=useMemo(()=>hasVerifiedImages||blockedMedia||noWebPhotos?[]:hudHudCuratedPlacePhotos(question,answer),
  [question,answer,hasVerifiedImages,blockedMedia,noWebPhotos]);
 // Reviewed location photos outrank unverified provider captions. When we
 // already have a manually checked Hira catalog, do not mix in loosely
 // matched web results: captions cannot prove an unrelated photo's content.
 // Warm a public topic's browser images in parallel with the first AI answer.
 // Only normalized topic labels leave this component, never private free text.
 // Limit concurrent provider requests; one exact keyword can already
 // return up to 24 photos. Up to ten public narration subjects are queued,
 // with at most THREE network fetches active at once; identical searches
 // still share the existing in-flight and three-minute result caches.
 const multipleBeats=decision.keywordCues.length>1||decision.topics.length>1;
 // Home may need ten distinct verified photos, while other screens keep
  // their prior request budget. Reviewed-location catalogs still take priority.
  const skipWeb=Boolean(curated.length||
   (hasVerifiedImages&&!multipleBeats&&minimumImageTarget<=3))&&!screenSubject;
 // The shared Explore photos cover the overview; continue independent
 // numbered-beat searches so the filmstrip still has distinct visuals.
 // Broad categories are different subjects, not the same four pictures
 // repeated on multiple numbered slides. The public facet catalog includes
 // named Marvel characters, landscape types, etc. Every source result must
 // still pass the existing title relevance and child-safe pixel moderation.
 const facets=useMemo(()=>hudHudVisualFacetQueries(question),[question]);
 const base=shared.length>=3&&decision.topics.length>1?
  decision.topics.slice(1,10):decision.topics.slice(0,10);
 const heelQueries=hudHudHeelSubject(question)?hudHudFootwearTopics(question,""):[];
 const compound=visualLock(question);
 const focus=constraints(question);
 const exact=focus.current||focus.model?searchTerm([focus.year,focus.color,focus.model||"new Apple products"].filter(Boolean).join(" ")):
  focus.entity&&focus.entity!=="current Apple product"?[focus.color,focus.entity].filter(Boolean).join(" "):"";
 const subjects=blockedMedia||noWebPhotos||skipWeb?[]:screenSubject?decision.topics.slice(0,2):compound?decision.topics.slice(0,6):
  africaRequest(question)?africaQueries:heelQueries.length?heelQueries:
  historicalTopic(question)?["Industrial Revolution","Industrial Revolution 19th century textile mill","Industrial Revolution steam engine"]:
  [...new Set([exact,base[0],...facets.map(item=>item.query),...base.slice(1)]
   .filter((item):item is string=>Boolean(item)))].slice(0,10);
 const imageLimit=Math.min(30,Math.max(decision.photoTarget,minimumImageTarget,shared.length,
  africaRequest(question)?10:facets.length?10:1));
 // Shared network requests stay deduplicated by public label. Published
 // results belong to the exact local turn, including an empty/error result.
 const policyGeneration=useSyncExternalStore(subscribeRelease,()=>generation,()=>0);
 const key=JSON.stringify([question,subjects,imageLimit])+":"+policyGeneration;
 const [data,setData]=useState<{key:string;images:HudHudImage[]}>({key:"",images:[]});
 useEffect(()=>{
  if(!subjects.length){setData({key:"",images:[]});return}
  let active=true;
  if(pending)pending.current=true;
  const controller=new AbortController();
  const results:HudHudImage[][]=subjects.map(()=>[]);
  const publish=()=>{
   if(!active)return;
   const seen=new Set<string>();
   const combined:HudHudImage[]=[];
   // Interleave exact scene keywords rather than showing 15 identical photos.
   for(let index=0;index<imageLimit;index++){
    for(const group of results){
     const photo=group[index];
     if(!photo)continue;
     const identity=hudHudPhotoAssetKey(photo.imageUrl);
     if(seen.has(identity))continue;
     seen.add(identity);combined.push(photo);
     if(combined.length===imageLimit)break;
    }
    if(combined.length===imageLimit)break;
   }
   setData({key,images:combined});
  };
  let cursor=0;
  const worker=async()=>{
   while(active){
    const index=cursor++;
    if(index>=subjects.length)return;
    const subject=subjects[index];
    try{
     // Only the first requested subject gets an empty-result recovery attempt.
     const found=await (index===0?sourcePhotos(subject,controller.signal):sourcePhotos(subject,controller.signal,false));
     if(!active)return;
     let images=found.slice(0,imageLimit);
     // Later beats still require source-caption evidence for that keyword.
     if(africaRequest(question))images=images.filter(photo=>topicalTitle(photo.title,question));
     else if(heelQueries.length)images=images.filter(photo=>hudHudPhotoIsRelevant(photo.title,question,""));
     else if(index>0){
      const facet=facets.find(item=>item.query===subject);
      const publicTopic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(topic=>topic.query===subject);
      images=images.filter(photo=>facet?facet.caption.test(photo.title):
       publicTopic?publicTopic.caption.test(photo.title):
       hudHudSourceMatchesSubject(photo.title,subject));
     }
     results[index]=images;publish();
    }catch{
     if(active){results[index]=[];publish()}
    }
   }
  };
  void Promise.all(Array.from({length:Math.min(3,subjects.length)},()=>worker())).finally(()=>{
   if(active&&pending)pending.current=false;
  });
  return()=>{active=false;if(pending)pending.current=false;controller.abort()};
 // Only a change to actual subject or the media budget triggers new searches.
 },[key,pending]);
 const searched=key&&data.key===key?data.images:[];
 const combined=[...curated,...shared,...searched];
 // Keep Explore precedence except for a constrained subject with ranked results.
 if(subjectOf(question)&&searched.length){
  const priority=new Set(searched);
  combined.sort((a,b)=>Number(priority.has(b))-Number(priority.has(a)));
 }
 const seen=new Set<string>();
 return combined.filter(photo=>{
  const identity=hudHudPhotoAssetKey(photo.imageUrl);
  if(screenSubject&&!hudHudScreenPosterCaptionMatches(photo.title,screenSubject))return false;
  if(!matchesContext(photo.title,screenQuery||question)||!topicalTitle(photo.title,question)||!visualEvidence(photo.title,screenSubject?null:compound)||noWebPhotos||historicalImageEvidence(photo.title,question)===false||!safeGalleryUrl(photo.pageUrl)||!hudHudFamilyPhotoMetadataAllowed(photo)||!hudHudPhotoIsSuitableDisplayFormat(photo,screenQuery||question)||seen.has(identity))return false;
  seen.add(identity);return true;
 }).slice(0,Math.max(1,imageLimit));
}
