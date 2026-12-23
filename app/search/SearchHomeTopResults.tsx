"use client";

import Link from "next/link";
import type {MemberWebSearchResults} from "../lib/member-search-handoff";
import {hudHudSupportItems} from "../lib/hudhud-support-items";
import {hudHudProphetVisual} from "../lib/hudhud-prophet-visual";

type Props={query:string;data:MemberWebSearchResults|null;onOpenResults:(query:string)=>void};
const safeSource=(input:string)=>{
 try{const u=new URL(input);return u.protocol==="https:"?u:null}catch{return null}
};
export default function SearchHomeTopResults({query,data,onOpenResults}:Props){
 if(!query||!data?.results?.length)return null;
 const prophetQuery=Boolean(hudHudProphetVisual(query));
 // Keep the existing search provider's order and verified public URLs.
 // The intelligent bottom slot intentionally uses 0, 1 or a few cards,
 // not three irrelevant results after every HudHud utterance.
 const entries=data.results.filter(item=>Boolean(item.title&&safeSource(item.url)));
 const items=hudHudSupportItems(query,entries);
 if(!items.length)return null;
 const title=items.length===1?"Related to your question":
  items.some(item=>item.kind!=="source")?"Explore next":"Top Results";
 return <section className="smhEditorialResults" aria-labelledby="smhEditorialResultsHeading">
  <div className="smhEditorialResultsHeader">
   <h2 id="smhEditorialResultsHeading">{title}</h2>
   <button type="button" className="smhEditorialSeeAll" onClick={()=>onOpenResults(query)}
    aria-label={"See all search results for "+query}>All search results ↗</button>
  </div>
  <div className="smhEditorialResultsList">
   {items.map((item,index)=>{
    const internal=item.kind!=="source";
    const source=internal?null:safeSource(item.href);
    const content=<>
     <span className={"smhEditorialThumb"+(!item.thumbnailUrl||prophetQuery?" smhEditorialThumbEmpty":"")}>
      {item.thumbnailUrl&&!prophetQuery?<img src={item.thumbnailUrl} alt="" loading="lazy"
        referrerPolicy="no-referrer" onError={event=>{event.currentTarget.style.display="none"}}/>:
       <span aria-hidden="true">{item.typeLabel==="Video"?"▶":"↗"}</span>}
     </span>
     <span className="smhEditorialResultBody">
      <strong>{item.title}</strong>
      <span className="smhEditorialSnippet">{item.description}</span>
      <small>{internal?item.typeLabel:(source?.hostname||"").replace(/^www\./,"")+
       (item.typeLabel==="Video"?" · Video":item.typeLabel==="News"?" · News":"")}</small>
     </span>
     <span className="smhEditorialExternal" aria-hidden="true">↗</span>
    </>;
    return internal?
     <Link className="smhEditorialResult" href={item.href} key={item.href+"|"+index}
      aria-label={item.title+" — open within 1Muslim"}>{content}</Link>:
     <a className="smhEditorialResult" href={item.href} target="_blank"
      rel="noopener noreferrer" key={item.href+"|"+index}
      aria-label={item.title+" — "+source?.hostname+", opens source in new tab"}>{content}</a>;
   })}
  </div>
 </section>;
}
