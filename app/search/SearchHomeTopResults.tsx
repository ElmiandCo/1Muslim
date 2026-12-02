"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import type {MemberWebSearchResults} from "../lib/member-search-handoff";
import type {ImageSearchResponse} from "../../lib/server/one-muslim-image-search";
import {rankHudHudImageResults} from "../../lib/server/hudhud-image-rank";
import {isHudHudSocialOnlyQuery,publicPlaceImageQuery,publicPhotoMatchesResult} from "../lib/hudhud-public-result-intent";
import "./search-home-result-refinement.css";

type Item=MemberWebSearchResults["results"][number];
type Props={query:string;data:MemberWebSearchResults|null;onOpenResults:(query:string)=>void};
type SourcedPhoto={src:string;page:string;source:string};
const safeSource=(input:string|undefined)=>{
 if(!input)return null;
 try{
  const u=new URL(input);
  if(u.protocol!=="https:"||u.username||u.password)return null;
  const host=u.hostname.toLowerCase();
  if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||
   /^(?:127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)||
   /^172\.(?:1[6-9]|2[0-9]|3[01])\./.test(host))return null;
  return u;
 }catch{return null}
};
const description=(item:Item)=>item.description?.replace(/\s+/g," ").trim().slice(0,155)||"Open the source to read more.";
const monogram=(title:string)=>title.replace(/\b(?:mr|mrs|dr)\.?\s+/gi,"")
 .trim().split(/\s+/).slice(0,2).map(p=>p[0]||"").join("").toUpperCase().slice(0,2)||"1M";
export default function SearchHomeTopResults({query,data,onOpenResults}:Props){
 const entries=useMemo(()=>data?.results?.filter(item=>Boolean(item.title&&safeSource(item.url))).slice(0,3)||[],[data]);
 const [sourced,setSourced]=useState<Record<string,SourcedPhoto|null>>({});
 const [failed,setFailed]=useState<string[]>([]);
 const attempted=useRef(new Set<string>());
 const resultKey=entries.map(item=>item.url+"|"+item.title+"|"+(item.thumbnailUrl||"")).join("\n");
 const failedKey=failed.join("|");

 useEffect(()=>{
  attempted.current.clear();
  setSourced({});
  setFailed([]);
 },[resultKey]);

 useEffect(()=>{
  if(!query||isHudHudSocialOnlyQuery(query)||!entries.length)return;
  const controller=new AbortController();
  // The photo lookup receives ONLY the public result title (not the private
  // spoken question, answer, account, transcript or profile). Strict SafeSearch
  // and provider quota handling remain in the existing image-search endpoint.
  for(const item of entries){
   const original=safeSource(item.thumbnailUrl);
   if(original&&!failed.includes(original.toString()))continue;
   const photoQuery=publicPlaceImageQuery(item.title,item.kind);
   if(!photoQuery||attempted.current.has(item.url))continue;
   attempted.current.add(item.url);
   void fetch("/api/web-search/images?q="+encodeURIComponent(photoQuery),{
    cache:"no-store",signal:controller.signal
   }).then(async response=>response.ok?await response.json() as ImageSearchResponse:null)
    .then(payload=>{
     if(controller.signal.aborted)return;
     const ranked=Array.isArray(payload?.results)?
      rankHudHudImageResults(payload.results,photoQuery.split("|")[0].replace(/\\s+\\d{3,}.*$/,"").trim()):[];
     const photo=ranked.find(candidate=>
      Boolean(safeSource(candidate.thumbnailUrl)&&safeSource(candidate.pageUrl))&&
      publicPhotoMatchesResult(candidate.title,candidate.pageUrl,item.title,item.url));
     const match=photo?{
      src:safeSource(photo.thumbnailUrl)!.toString(),
      page:safeSource(photo.pageUrl)!.toString(),source:photo.source
     }:null;
     setSourced(current=>({...current,[item.url]:match}));
    }).catch(()=>{if(!controller.signal.aborted)setSourced(current=>({...current,[item.url]:null}))});
  }
  return()=>controller.abort();
 // Entries only change when the actual result titles/links change.
 // Including the failed thumbnail lets a broken provider image retry with a
 // source-backed named-place photo, never a random decorative substitute.
 },[resultKey,failedKey,query]);

 if(!query||isHudHudSocialOnlyQuery(query)||!entries.length)return null;
 return <section className="smhEditorialResults" aria-labelledby="smhEditorialResultsHeading">
  <div className="smhEditorialResultsHeader">
   <h2 id="smhEditorialResultsHeading">Top Results</h2>
   <button type="button" className="smhEditorialSeeAll" onClick={()=>onOpenResults(query)}
    aria-label={"See all search results for "+query}>All search results ↗</button>
  </div>
  <div className="smhEditorialResultsList">
   {entries.map((item,index)=>{
    const destination=safeSource(item.url)!;
    const initial=safeSource(item.thumbnailUrl);
    const original=initial&&!failed.includes(initial.toString())?initial:null;
    const recovered=sourced[item.url];
    const secondary=recovered&&safeSource(recovered.src);
    const thumbnail=original||(secondary&&!failed.includes(secondary.toString())?secondary:null);
    const photoHost=thumbnail?(original?destination.hostname:(recovered?.source||new URL(recovered!.page).hostname)):"";
    return <a className="smhEditorialResult" href={destination.toString()} target="_blank"
     rel="noopener noreferrer" key={item.url+"|"+index}
     aria-label={item.title+" — "+destination.hostname+", opens source in new tab"}>
     <span className={"smhEditorialThumb"+(!thumbnail?" smhEditorialThumbEmpty":"")}>
      {thumbnail?<img src={thumbnail.toString()} alt="" loading="lazy"
       decoding="async" referrerPolicy="no-referrer"
       title={"Photo source: "+photoHost}
       onError={()=>setFailed(previous=>previous.includes(thumbnail.toString())?previous:[...previous,thumbnail.toString()])}/>:
       <span className="smhEditorialMonogram" aria-hidden="true">{monogram(item.title)}</span>}
      {thumbnail&&photoHost&&<small className="smhEditorialPhotoCredit" aria-hidden="true">{photoHost.replace(/^www\./,"")}</small>}
     </span>
     <span className="smhEditorialResultBody">
      <strong>{item.title}</strong>
      <span className="smhEditorialSnippet">{description(item)}</span>
      <small>{destination.hostname.replace(/^www\./,"")}{item.kind==="video"?" · Video":item.kind==="news"?" · News":""}</small>
     </span>
     <span className="smhEditorialExternal" aria-hidden="true">↗</span>
    </a>;
   })}
  </div>
 </section>;
}
