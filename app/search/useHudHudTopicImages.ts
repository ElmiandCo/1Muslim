"use client";

import {useEffect,useMemo,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {planHudHudMedia} from "../lib/hudhud-media-director";
import {hudHudApprovedPlaceVisual,hudHudCuratedPlacePhotos} from "../lib/hudhud-visual-places";
import {hudHudPhotoIsRelevant,hudHudSourceMatchesSubject} from "../lib/hudhud-media-relevance";
import {safeGalleryUrl,homeHeroPhotoUrl,HOME_GALLERY_PHOTOS} from "./search-home-gallery-data";
import {hudHudFactualAnimalVisualSubject,hudHudFactualAnimalPhotoMatches} from "../lib/hudhud-factual-animal-photo";
import {hudHudConversationNeedsNoWebPhotos,hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety.ts";
import {useHomeSourcedPhotos} from "./hudhud-home-sourced-photos";
import {rankHudHudImageResults} from "../../lib/server/hudhud-image-rank";
import {HUDHUD_PUBLIC_PHOTO_TOPICS} from "../lib/hudhud-public-scene-topics";
import {hudHudVisualFacetQueries} from "../lib/hudhud-visual-facets.mjs";
import {hudHudPhotoAssetKey} from "../lib/hudhud-smart-photo-filmstrip";
import type {ImageSearchResponse} from "../../lib/server/one-muslim-image-search";

const cache=new Map<string,{time:number;images:HudHudImage[]}>();
const inflight=new Map<string,Promise<HudHudImage[]>>();
const TTL=180_000;

/** One fetch per public subject across both mounted Home/Storyboard components.
 * A second mounted hook reuses the same provider request rather than spending
 * two quota claims for the identical keyword. Retain successful photos briefly.
 */
function sourcePhotos(subject:string):Promise<HudHudImage[]>{
 const key=subject.toLowerCase().trim();
 const cached=cache.get(key);
 if(cached&&Date.now()-cached.time<TTL)return Promise.resolve(cached.images);
 const running=inflight.get(key);
 if(running)return running;
 const promise=fetch("/api/web-search/images?q="+encodeURIComponent(subject),{
  cache:"no-store",signal:AbortSignal.timeout(20000)
 }).then(async response=>{
  if(!response.ok)throw new Error("HudHud image provider returned "+response.status);
  const payload=await response.json() as ImageSearchResponse;
  const images=Array.isArray(payload.results)?rankHudHudImageResults(payload.results,subject):[];
  // A provider error/timeout must not poison this subject for three minutes.
  if(images.length){
   cache.set(key,{time:Date.now(),images});
   if(cache.size>42)cache.delete(cache.keys().next().value!);
  }
  return images;
 }).finally(()=>inflight.delete(key));
 inflight.set(key,promise);
 return promise;
}

/** Give each public response subject-grounded photos, not a generic Nature photo.
 * Uses the existing Brave API through our rate-limited strict SafeSearch route.
 * Never transmits the full question or answer to image providers. Responses
 * start speaking immediately; photographs hydrate in as they are found.
 */
export function useHudHudTopicImages(question:string,answer:string,hasVerifiedImages:boolean,minimumImageTarget=0):HudHudImage[]{
 const factualAnimal=hudHudFactualAnimalVisualSubject(question,answer);
 const visualQuestion=factualAnimal||question;
 const decision=useMemo(()=>planHudHudMedia(visualQuestion,answer),[visualQuestion,answer]);
 const noWebPhotos=hudHudConversationNeedsNoWebPhotos(question);
 const blockedMedia=/\b(?:no\s+(?:images?|photos?|pictures?)|without\s+(?:images?|photos?|pictures?)|text[- ]only|don['’]?t\s+show\s+(?:images?|photos?|pictures?)|my|mine|our|ours|private|confidential|password|account\s+(?:number|details)|medical\s+records?|secret|ssn)\b|@/i.test(question);
 // Explore has already retrieved source-linked Brave / Wikimedia images
 // for this exact submitted question. Hand them to HudHud immediately
 // instead of waiting for a duplicate provider search or a catalog entry.
 const visibleSearchResults=useHomeSourcedPhotos(question);
 const shared=useMemo(()=>visibleSearchResults.filter(photo=>{
  const url=safeGalleryUrl(photo.thumbnailUrl)||safeGalleryUrl(photo.imageUrl);
  return Boolean(!blockedMedia&&!noWebPhotos&&hudHudFamilyPhotoMetadataAllowed(photo)&&hudHudPhotoIsSuitableDisplayFormat(photo,question)&&url&&safeGalleryUrl(photo.pageUrl)&&
   hudHudPhotoIsRelevant(photo.title,visualQuestion,answer)&&
   hudHudFactualAnimalPhotoMatches(photo,question,answer)&&
   hudHudApprovedPlaceVisual(url,question,answer,photo.pageUrl));
 }),[visibleSearchResults,question,visualQuestion,answer,blockedMedia,noWebPhotos]);
 // Source-credited real photos of named public places are available on the
 // very first render, regardless of Brave API availability or network delay.
 const curated=useMemo(()=>hasVerifiedImages||blockedMedia||noWebPhotos?[]:hudHudCuratedPlacePhotos(visualQuestion,answer),
  [visualQuestion,answer,hasVerifiedImages,blockedMedia,noWebPhotos]);
 // A reviewed existing Home photograph of a genuine domestic cat is the
 // immediate source-grounded fallback for simple cat-lifespan explanations.
 // Never leave the hero open to a misclassified Pixabay nightmare illustration
 // while provider captions/images are hydrated. This is an existing licensed
 // Search Home asset, not a generated or unlabeled image.
 const factualAnimalFallback=useMemo(()=>{
  if(factualAnimal!=="cats"||blockedMedia||noWebPhotos)return [];
  const source=HOME_GALLERY_PHOTOS.find(photo=>photo.title==="Domestic cat");
  if(!source)return [];
  return [{...source,imageUrl:homeHeroPhotoUrl(source.imageUrl)||source.imageUrl,
   thumbnailUrl:source.imageUrl}];
 },[factualAnimal,blockedMedia,noWebPhotos]);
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
   (hasVerifiedImages&&!multipleBeats&&minimumImageTarget<=3));
 // The shared Explore photos cover the overview; continue independent
 // numbered-beat searches so the filmstrip still has distinct visuals.
 // Broad categories are different subjects, not the same four pictures
 // repeated on multiple numbered slides. The public facet catalog includes
 // named Marvel characters, landscape types, etc. Every source result must
 // still pass the existing title relevance and child-safe pixel moderation.
 const facets=useMemo(()=>hudHudVisualFacetQueries(visualQuestion),[visualQuestion]);
 const base=shared.length>=3&&decision.topics.length>1?
  decision.topics.slice(1,10):decision.topics.slice(0,10);
 const subjects=blockedMedia||noWebPhotos||skipWeb?[]:
  [...new Set([base[0],...facets.map(item=>item.query),...base.slice(1)]
   .filter((item):item is string=>Boolean(item)))].slice(0,10);
 const imageLimit=Math.min(30,Math.max(decision.photoTarget,minimumImageTarget,shared.length,
  facets.length?10:1));
 const key=subjects.join("|")+"|"+imageLimit;
 const [data,setData]=useState<{key:string;images:HudHudImage[]}>({key:"",images:[]});
 useEffect(()=>{
  if(!subjects.length){setData({key:"",images:[]});return}
  let active=true;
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
     const found=await sourcePhotos(subject);
     if(!active)return;
     let images=found.slice(0,imageLimit);
     // Later beats still require source-caption evidence for that keyword.
     if(index>0){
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
  void Promise.all(Array.from({length:Math.min(3,subjects.length)},()=>worker()));
  return()=>{active=false};
 // Only a change to actual subject or the media budget triggers new searches.
 },[key]);
 const searched=key&&data.key===key?data.images:[];
 const combined=[...factualAnimalFallback,...curated,...shared,...searched];
 const seen=new Set<string>();
 return combined.filter(photo=>{
  const identity=hudHudPhotoAssetKey(photo.imageUrl);
  if(noWebPhotos||!hudHudFamilyPhotoMetadataAllowed(photo)||!hudHudPhotoIsSuitableDisplayFormat(photo,visualQuestion)||
   !hudHudFactualAnimalPhotoMatches(photo,question,answer)||seen.has(identity))return false;
  seen.add(identity);return true;
 }).slice(0,Math.max(1,imageLimit));
}
