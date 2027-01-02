"use client";

import {useCallback,useEffect,useMemo,useState,useSyncExternalStore} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {africaRequest,africaQueries,topicalTitle} from "../lib/hudhud-continuity";
import {historicalTopic,historicalImageEvidence} from "../lib/hudhud-home-media";
import {hudHudFootwearTopics,hudHudHeelSubject} from "../lib/hudhud-footwear-visuals";
import {visualLock,visualEvidence,hudHudImageOptOut} from "../lib/hudhud-open-visual-intent";
import {planHudHudMedia,hudHudBoundedTopicSearch} from "../lib/hudhud-media-director";
import {hudHudResolvedScreenTitle,hudHudIdentifiedScreenStillQuery,hudHudScreenPosterSubject,hudHudScreenPosterCaptionMatches} from "../lib/hudhud-screen-media";
import {hudHudApprovedPlaceVisual,hudHudCuratedPlacePhotos} from "../lib/hudhud-visual-places";
import {hudHudPhotoIsRelevant} from "../lib/hudhud-media-relevance";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {isBroadSpaceExploration,hudHudBroadSpaceCaptionMatches} from "../lib/hudhud-nasa";
import {hudHudConversationNeedsNoWebPhotos,hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety.ts";
import {useHomeSourcedPhotos,clearHomeSourcedPhotos} from "./hudhud-home-sourced-photos";
import {rankHudHudImageResults} from "../../lib/server/hudhud-image-rank";
import {hudHudVisualFacetQueries,hudHudVisualFacetForSubject} from "../lib/hudhud-visual-facets.mjs";
import {hudHudPhotoAssetKey} from "../lib/hudhud-smart-photo-filmstrip";
import {hudHudReserveSpokenPhotos,hudHudSharedOpeningCovered,hudHudLookupPhotoMatches,hudHudImageResponseMatches,hudHudSharedPhotoMatchesPresentation} from "../lib/hudhud-spoken-photo-sync";
import {hudHudCellScienceQuery} from "../lib/hudhud-cell-science-media";
import type {ImageSearchResponse} from "../../lib/server/one-muslim-image-search";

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
 // An earlier revision probe must not validate a new generation's photos.
 checking=null;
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
 if(checking)return checking;
 const issued=generation;
 const signal=AbortSignal.timeout(2000);
 // The revision probe is shared by every cached segment. Release it at the
 // deadline even if the transport or response decoder ignores cancellation.
 const request=new Promise<string>(resolve=>{
  const finish=(revision:string)=>{
   signal.removeEventListener("abort",cancel);
   resolve(signal.aborted?"":revision);
  };
  const cancel=()=>finish("");
  signal.addEventListener("abort",cancel,{once:true});
  if(signal.aborted){cancel();return}
  fetch("/api/web-search/images?revision=1",{cache:"no-store",signal})
   .then(async r=>r.ok?(await r.json()).revision as string:"")
   .then(finish,()=>finish(""));
 })
  .then(revision=>issued===generation?revision:"")
  .finally(()=>{if(checking===request)checking=null});
 checking=request;
 return request;
}
// Cache validation is shared, but each presentation owns its cancellation.
// A switched turn must not wait for the shared policy probe or cancel it for
// another still-active presentation.
function revisionForConsumer(signal?:AbortSignal):Promise<string>{
 if(signal?.aborted)return Promise.resolve("");
 return new Promise<string>(resolve=>{
  let done=false;
  const finish=(revision:string)=>{
   if(done)return;
   done=true;
   signal?.removeEventListener("abort",cancel);
   resolve(signal?.aborted?"":revision);
  };
  const cancel=()=>finish("");
  signal?.addEventListener("abort",cancel,{once:true});
  if(signal?.aborted){cancel();return}
  currentRevision().then(finish,()=>finish(""));
 });
}
type Lookup={promise:Promise<HudHudImage[]>;controller:AbortController;users:number};
const inflight=new Map<string,Lookup>();
function subscribe(lookup:Lookup,signal?:AbortSignal){
 lookup.users++;
 const issued=generation;
 const transport=lookup.controller.signal;
 return new Promise<HudHudImage[]>((resolve,reject)=>{
  let done=false;
  const leave=()=>{
   if(done)return;
   done=true;
   signal?.removeEventListener("abort",cancel);
   transport.removeEventListener("abort",cancel);
   lookup.users--;
   // Give a newly mounted presentation a chance to adopt the shared lookup.
   queueMicrotask(()=>{if(!lookup.users)lookup.controller.abort()});
  };
  const cancel=()=>{if(!done){leave();resolve([])}};
  const stale=()=>signal?.aborted||transport.aborted||issued!==generation;
  signal?.addEventListener("abort",cancel,{once:true});
  transport.addEventListener("abort",cancel,{once:true});
  // Release cancelled consumers immediately even if fetch ignores abort.
  // Keep the rejection handler attached for late provider errors.
  lookup.promise.then(images=>{
   if(done)return;
   if(stale()){cancel();return}
   leave();resolve(images);
  },error=>{
   if(done)return;
   if(stale()){cancel();return}
   leave();reject(error);
  });
  if(stale())cancel();
 });
}
const TTL=180_000;

/** One fetch per public subject across both mounted Home/Storyboard components.
 * A second mounted hook reuses the same provider request rather than spending
 * two quota claims for the identical keyword. Retain successful photos briefly.
 */
function sourcePhotos(subject:string,signal?:AbortSignal,retryMissing=true):Promise<HudHudImage[]>{
 if(signal?.aborted)return Promise.resolve([]);
 const key=visualVersion+":"+subject.trim().replace(/\s+/g," ").toLowerCase();
 const cached=cache.get(key);
 if(cached&&Date.now()-cached.time<TTL){
  const issued=generation;
  return revisionForConsumer(signal).then(revision=>{
   if(signal?.aborted||issued!==generation)return [];
   if(revision&&cached.revision===revision)return cached.images;
   if(cache.get(key)===cached)cache.delete(key);
   return sourcePhotos(subject,signal,retryMissing);
  });
 }
 const running=inflight.get(key);
 if(running&&!running.controller.signal.aborted)return subscribe(running,signal);
 const controller=new AbortController();
 const issued=generation;
 const timeout=window.setTimeout(()=>controller.abort(),20000);
 // Mirror the route's existing bounded public-label canonicalization.
 const requested=searchTerm(subject.trim().replace(/\s+/g," ").slice(0,120));
 const expectedQuery=(hudHudCellScienceQuery(requested)||requested).trim().replace(/\s+/g," ").slice(0,120);
 const fetchVerified=()=>fetch("/api/web-search/images?q="+encodeURIComponent(subject),{
  cache:"no-store",signal:controller.signal
 }).then(async response=>{
  if(!response.ok)throw new Error("HudHud image provider returned "+response.status);
  const payload=await response.json() as ImageSearchResponse;
  // Do not rank, cache, or retry a successful response for another subject.
  if(controller.signal.aborted||issued!==generation)return [];
  if(!hudHudImageResponseMatches(expectedQuery,payload?.query))
   throw new Error("HudHud image response subject mismatch");
  const images=(Array.isArray(payload.results)?rankHudHudImageResults(payload.results,subject):[]).filter(item=>matchesContext(item.title,subject))
   .map(item=>item.imageUrl===payload.preferredUrl?{...item,preferredVisual:true}:item);
  // A provider error/timeout must not poison this subject for three minutes.
  if(images.length&&!controller.signal.aborted&&issued===generation){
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
  return fetchVerified();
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
export function prefetchHudHudTopicPhotos(publicSubject:string,signal?:AbortSignal,retryMissing=true):Promise<HudHudImage[]>{
 return sourcePhotos(publicSubject,signal,retryMissing);
}

/** Give each public response subject-grounded photos, not a generic Nature photo.
 * Uses the existing Brave API through our rate-limited strict SafeSearch route.
 * Never transmits the full question or answer to image providers. Responses
 * start speaking immediately; photographs hydrate in as they are found.
 */
export function useHudHudTopicImages(question:string,answer:string,hasVerifiedImages:boolean,minimumImageTarget=0,
 pending?:{current:boolean},session?:string):HudHudImage[]{
 const decision=useMemo(()=>planHudHudMedia(question,answer),[question,answer]);
 const noWebPhotos=hudHudImageOptOut(question)||hudHudConversationNeedsNoWebPhotos(question);
 const spaceDiscovery=isBroadSpaceExploration(question);
 const identified=hudHudResolvedScreenTitle(question,answer);
 const screenQuery=identified?hudHudIdentifiedScreenStillQuery(identified.title):"";
 const screenSubject=screenQuery?hudHudScreenPosterSubject(screenQuery):null;
 const compound=visualLock(question);
 const blockedMedia=/\b(?:no\s+(?:images?|photos?|pictures?)|without\s+(?:images?|photos?|pictures?)|text[- ]only|don['’]?t\s+show\s+(?:images?|photos?|pictures?)|my|mine|our|ours|private|confidential|password|account\s+(?:number|details)|medical\s+records?|secret|ssn)\b|@/i.test(question);
 // Explore has already retrieved source-linked Brave / Wikimedia images
 // for this exact submitted question. Hand them to HudHud immediately
 // instead of waiting for a duplicate provider search or a catalog entry.
 const visibleSearchResults=useHomeSourcedPhotos(question);
 // Opening coverage and the final display pool must use the same safety
 // predicate. Otherwise three rejected Explore captions can suppress the
 // only source lookup for the opening narration subject.
 const sourceEligible=useCallback((photo:HudHudImage)=>{
  if(screenSubject&&!hudHudScreenPosterCaptionMatches(photo.title,screenSubject))return false;
  if(spaceDiscovery&&!hudHudBroadSpaceCaptionMatches(photo.title))return false;
  return matchesContext(photo.title,screenQuery||question)&&topicalTitle(photo.title,question)&&visualEvidence(photo.title,screenSubject?null:compound)&&!noWebPhotos&&!blockedMedia&&historicalImageEvidence(photo.title,question)!==false&&Boolean(safeGalleryUrl(photo.pageUrl))&&hudHudFamilyPhotoMetadataAllowed(photo)&&hudHudPhotoIsSuitableDisplayFormat(photo,screenQuery||question);
 },[screenSubject,spaceDiscovery,screenQuery,question,compound,noWebPhotos,blockedMedia]);
 const shared=useMemo(()=>visibleSearchResults.flatMap(photo=>{
  // Coverage must count the same approved display rendition as reservation.
  const url=safeGalleryUrl(photo.imageUrl)||safeGalleryUrl(photo.thumbnailUrl);
  if(!url)return [];
  return Boolean(sourceEligible(photo)&&url&&
   (africaRequest(question)||hudHudSharedPhotoMatchesPresentation(photo.title,decision.keywordCues,
    passage=>hudHudPhotoIsRelevant(photo.title,question,passage),answer))&&
   hudHudApprovedPlaceVisual(url,question,answer,photo.pageUrl))?
   [{...photo,imageUrl:url}]:[];
 }),[visibleSearchResults,question,answer,sourceEligible,decision.keywordCues]);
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
 const openingFacet=hudHudVisualFacetForSubject(facets,decision.topics[0]);
 // Shared opening coverage must pass the same facet-specific evidence as a
 // network result; a generic landscape must not suppress a distinct facet.
 const openingCandidates=openingFacet?shared.filter(photo=>openingFacet.caption.test(photo.title)):shared;
 const sharedOpeningCovered=decision.topics.length>1&&hudHudSharedOpeningCovered(openingCandidates,decision.topics[0],hudHudPhotoAssetKey,decision.keywordCues);
 const base=sharedOpeningCovered?decision.topics.slice(1):decision.topics;
 const heelQueries=hudHudHeelSubject(question)?hudHudFootwearTopics(question,""):[];
 const focus=constraints(question);
 const exact=focus.current||focus.model?searchTerm([focus.year,focus.color,focus.model||"new Apple products"].filter(Boolean).join(" ")):
  focus.entity&&focus.entity!=="current Apple product"?[focus.color,focus.entity].filter(Boolean).join(" "):"";
 const subjects=blockedMedia||noWebPhotos||skipWeb?[]:screenSubject?decision.topics.slice(0,2):compound?decision.topics.slice(0,6):
  africaRequest(question)?africaQueries:heelQueries.length?heelQueries:
  historicalTopic(question)?["Industrial Revolution","Industrial Revolution 19th century textile mill","Industrial Revolution steam engine"]:
  hudHudBoundedTopicSearch(exact,base,facets.map(item=>item.query),decision.keywordCues.map(cue=>cue.query),
   sharedOpeningCovered?decision.topics[0]:undefined);
 const imageLimit=Math.min(30,Math.max(decision.photoTarget,minimumImageTarget,shared.length,
  africaRequest(question)?10:facets.length?10:1));
 // Shared network requests stay deduplicated by public label. Published
 // results belong to the exact local turn, including an empty/error result.
 const policyGeneration=useSyncExternalStore(subscribeRelease,()=>generation,()=>0);
 const cuePolicy=decision.keywordCues.map(({query,kind,spoken,openHeading})=>[query,kind,spoken,openHeading]);
 const key=JSON.stringify([session||"",question,subjects,imageLimit,cuePolicy,sharedOpeningCovered])+":"+policyGeneration;
 const [data,setData]=useState<{key:string;images:HudHudImage[]}>({key:"",images:[]});
 useEffect(()=>{
  if(!subjects.length){setData({key:"",images:[]});return}
  let active=true;
  if(pending)pending.current=true;
  const controller=new AbortController();
  const results:HudHudImage[][]=subjects.map(()=>[]);
  const publish=()=>{
   if(!active||controller.signal.aborted||generation!==policyGeneration)return;
   const seen=new Set<string>();
   const combined:HudHudImage[]=[];
   // Keep the bounded provider candidates until the final safety gates and
   // narrated-subject reservation. An overview-heavy first result row can
   // otherwise exhaust the display cap before a later beat's valid photo.
   // Each group is capped at 30 below; no additional network requests.
   const candidateDepth=Math.max(0,...results.map(group=>group.length));
   for(let index=0;index<candidateDepth;index++){
    for(const group of results){
     const photo=group[index];
     if(!photo)continue;
     const src=safeGalleryUrl(photo.imageUrl)||safeGalleryUrl(photo.thumbnailUrl);
     const identity=src?hudHudPhotoAssetKey(src):"";
     // Keep distinct source captions for the same asset until reservation.
     // The source page is part of the evidence, not merely display metadata.
     // An invalid or different source page must not suppress a later vetted
     // candidate of the same image/caption before the final approval gates.
     const page=safeGalleryUrl(photo.pageUrl);
     // Safety/format checks also inspect the original rendition, thumbnail
     // and provider source. Retain those distinct evidence records until
     // eligibility is known; canonical asset dedup still happens below.
     const candidateKey=JSON.stringify([identity,photo.title,page,photo.pageUrl,
      photo.source,photo.imageUrl,photo.thumbnailUrl]);
     if(!identity||!page||seen.has(candidateKey))continue;
     seen.add(candidateKey);combined.push(photo);
    }
   }
   setData({key,images:combined});
  };
  let cursor=0;
  const worker=async()=>{
   while(active){
    // A cache-policy release can precede React effect cleanup. Do not let an
    // old worker consume a new generation's provider quota for queued beats.
    if(controller.signal.aborted||generation!==policyGeneration)return;
    const index=cursor++;
    if(index>=subjects.length)return;
    const subject=subjects[index];
    try{
     // Only the first requested subject gets an empty-result recovery attempt.
     const found=await (index===0?sourcePhotos(subject,controller.signal):sourcePhotos(subject,controller.signal,false));
     if(!active)return;
     if(controller.signal.aborted||generation!==policyGeneration)return;
     let images=found.slice(0,30);
     // Later beats still require source-caption evidence for that keyword.
     if(africaRequest(question))images=images.filter(photo=>topicalTitle(photo.title,question));
     else if(heelQueries.length)images=images.filter(photo=>hudHudPhotoIsRelevant(photo.title,question,""));
     else{
      const facet=hudHudVisualFacetForSubject(facets,subject);
      // A covered overview is omitted from the queue. Its first remaining
      // subject is a narrated beat, not an unrestricted opening lookup.
      images=images.filter(photo=>hudHudLookupPhotoMatches(
       photo.title,subject,decision.keywordCues,index===0&&!sharedOpeningCovered,facet?.caption));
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
 const eligible=combined.flatMap(photo=>{
  // Reserve the URL that can actually be displayed. Invalid primary URLs
  // must not consume a narrated slot or hide distinct valid thumbnails.
  const src=safeGalleryUrl(photo.imageUrl)||safeGalleryUrl(photo.thumbnailUrl);
  const identity=src?hudHudPhotoAssetKey(src):"";
  // Preserve vetted source evidence until the shared original-asset reservation.
  // A generic article record can precede a Commons File record for the same
  // rendition and caption; dropping the latter loses the cross-host alias.
  const candidateKey=JSON.stringify([identity,(photo.title||"").trim().toLowerCase(),
   photo.pageUrl,photo.source,photo.imageUrl,photo.thumbnailUrl]);
  if(!sourceEligible(photo)||!identity||seen.has(candidateKey)||!src||
   !hudHudApprovedPlaceVisual(src,question,answer,photo.pageUrl))return [];
  seen.add(candidateKey);return [{...photo,imageUrl:src}];
 });
 // Overview/Explore images must not exhaust the shared presentation pool
 // before the independently retrieved narration subjects can be displayed.
 return hudHudReserveSpokenPhotos(eligible,decision.keywordCues,Math.max(1,imageLimit),hudHudPhotoAssetKey);
}
