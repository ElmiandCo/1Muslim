"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import type {MemberWebSearchResults} from "../lib/member-search-handoff";
import {hudHudSocialOnlyQuery,hudHudSupportItems} from "../lib/hudhud-support-items";
import {hudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import "./hudhud-home-answers-links.css";

type Props={
 query:string;
 data:MemberWebSearchResults|null;
 /** The actual settled HudHud answer from the SAME existing conversation turn. */
 answer?:string;
 onOpenResults:(query:string)=>void;
};

const safeSource=(input:string)=>{
 try{
  const u=new URL(input);
  if(u.protocol!=="https:"||u.username||u.password||!u.hostname||
    /^(?:localhost|127\.|10\.|192\.168\.|169\.254\.)/i.test(u.hostname)||
    /\.local$|\.internal$/i.test(u.hostname))return null;
  return u;
 }catch{return null}
};

/** One real Brave-ranked result beside the actual spoken/typed answer.
 * Upper photo/stage, voice/audio timing and current-query image selection
 * belong to SearchHudHudCardStack and SearchFeatureRails; do not duplicate
 * their fetching, create a new presenter or claim a source when none arrived.
 */
export default function SearchHomeTopResults({query,data,answer="",onOpenResults}:Props){
 const [showFullAnswer,setShowFullAnswer]=useState(false);
 useEffect(()=>setShowFullAnswer(false),[query]);
 if(!query||hudHudSocialOnlyQuery(query))return null;
 const prophetQuery=Boolean(hudHudProphetVisual(query));
 const entries=(data?.results||[]).filter(item=>Boolean(item.title&&safeSource(item.url)));
 const items=hudHudSupportItems(query,entries);
 const sources=items.filter(item=>item.kind==="source");
 const firstParty=items.filter(item=>item.kind!=="source");
 const actualAnswer=typeof answer==="string"?answer.trim():"";
 if(!actualAnswer&&!items.length)return null;
 const mayCollapse=actualAnswer.length>450;
 return <section className="smhEditorialResults smhInlineAnswerAndLinks" aria-labelledby="smhEditorialResultsHeading">
  {actualAnswer&&<div className="smhInlineHudHudResponse">
   <div className="smhInlineHudHudLabel"><span className="smhInlineHudHudMark" aria-hidden="true">✧</span>
    <span>HudHud responds</span>
   </div>
   <p className={showFullAnswer?"smhInlineHudHudText isExpanded":"smhInlineHudHudText"}>{actualAnswer}</p>
   {mayCollapse&&<button type="button" className="smhInlineReadMore"
    aria-expanded={showFullAnswer} onClick={()=>setShowFullAnswer(old=>!old)}>
    {showFullAnswer?"Show less":"Read full response"} <span aria-hidden="true">{showFullAnswer?"↑":"↓"}</span>
   </button>}
  </div>}
  <div className="smhEditorialResultsHeader smhRelatedLinksHeader">
   <div><span className="smhRelatedLinksEyebrow">SOURCE-BACKED DISCOVERY</span>
    <h2 id="smhEditorialResultsHeading">{sources.length?"Related links":"Explore more"}</h2>
   </div>
   <button type="button" className="smhEditorialSeeAll smhViewAllLinks" onClick={()=>onOpenResults(query)}
    aria-label={"View all web links and search results for "+query}>View links <span aria-hidden="true">↗</span></button>
  </div>
  {items.length>0&&<div className="smhEditorialResultsList smhRelatedLinksList">
   {sources.map((item,index)=>{
    const source=safeSource(item.href);
    if(!source)return null;
    const thumbnail=item.thumbnailUrl?safeSource(item.thumbnailUrl):null;
    const hostname=source.hostname.replace(/^www\./i,"");
    return <article className="smhEditorialResult smhRelatedLinkCard" key={item.href+"|"+index}
      style={{animationDelay:Math.min(index*95,350)+"ms"}}>
     <span className={"smhEditorialThumb smhRelatedLinkThumb"+(!thumbnail||prophetQuery?" smhEditorialThumbEmpty":"")}>
      {thumbnail&&!prophetQuery?<img src={thumbnail.href} alt="" loading="lazy" referrerPolicy="no-referrer"
       onError={event=>{event.currentTarget.style.display="none"}}/>:
       <span className="smhRelatedLinkFallback" aria-hidden="true">↗</span>}
     </span>
     <span className="smhEditorialResultBody smhRelatedLinkBody">
      <small className="smhRelatedLinkDomain">{hostname} · {item.typeLabel}</small>
      <strong>{item.title}</strong>
      {item.description&&<span className="smhEditorialSnippet">{item.description}</span>}
     </span>
     <a className="smhVisitSite" href={source.href} target="_blank" rel="noopener noreferrer"
      referrerPolicy="no-referrer" aria-label={"Visit "+hostname+": "+item.title}>
      Visit site <span aria-hidden="true">↗</span>
     </a>
    </article>;
   })}
   {firstParty.map((item,index)=><Link className="smhEditorialResult smhRelatedLinkCard smhInternalSuggestion"
     href={item.href} key={item.href+"|"+index} style={{animationDelay:Math.min((index+1)*95,350)+"ms"}}>
    <span className="smhEditorialThumb smhRelatedLinkThumb">
     {item.thumbnailUrl?<img src={item.thumbnailUrl} alt="" loading="lazy" onError={event=>{event.currentTarget.style.display="none"}}/>:
      <span className="smhRelatedLinkFallback" aria-hidden="true">✧</span>}
    </span>
    <span className="smhEditorialResultBody smhRelatedLinkBody">
     <small className="smhRelatedLinkDomain">{item.typeLabel}</small><strong>{item.title}</strong>
     <span className="smhEditorialSnippet">{item.description}</span>
    </span>
    <span className="smhVisitSite smhVisitInternal" aria-hidden="true">Open ↗</span>
   </Link>)}
  </div>}
  {sources.length>0&&<span className="smhRelatedLinksNote">Links come from existing search results. The full browser shows more sources.</span>}
 </section>;
}
