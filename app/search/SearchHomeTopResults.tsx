"use client";

import type {MemberWebSearchResults} from "../lib/member-search-handoff";

type Item=MemberWebSearchResults["results"][number];
type Props={query:string;data:MemberWebSearchResults|null;onOpenResults:(query:string)=>void};
const safeSource=(input:string)=>{
 try{const u=new URL(input);return u.protocol==="https:"?u:null}catch{return null}
};
const description=(item:Item)=>item.description?.replace(/\\s+/g," ").trim().slice(0,155)||"Open the source to read more.";
export default function SearchHomeTopResults({query,data,onOpenResults}:Props){
 if(!query||!data?.results?.length)return null;
 const entries=data.results.filter(item=>Boolean(item.title&&safeSource(item.url))).slice(0,3);
 if(!entries.length)return null;
 return <section className="smhEditorialResults" aria-labelledby="smhEditorialResultsHeading">
  <div className="smhEditorialResultsHeader">
   <h2 id="smhEditorialResultsHeading">Top Results</h2>
   <button type="button" className="smhEditorialSeeAll" onClick={()=>onOpenResults(query)}
    aria-label={"See all search results for "+query}>All search results ↗</button>
  </div>
  <div className="smhEditorialResultsList">
   {entries.map((item,index)=>{
    const source=safeSource(item.url)!;
    const thumb=item.thumbnailUrl&&safeSource(item.thumbnailUrl);
    return <a className="smhEditorialResult" href={source.toString()} target="_blank"
     rel="noopener noreferrer" key={source.toString()+"|"+index}
     aria-label={item.title+" — "+source.hostname+", opens source in new tab"}>
     <span className={"smhEditorialThumb"+(!thumb?" smhEditorialThumbEmpty":"")}>
      {thumb?<img src={thumb.toString()} alt="" loading="lazy" referrerPolicy="no-referrer"
        onError={event=>{event.currentTarget.style.display="none"}}/>:
       <span aria-hidden="true">{item.kind==="video"?"▶":item.kind==="news"?"N":"↗"}</span>}
      {item.kind==="video"&&<span className="smhEditorialPlay" aria-hidden="true">▶</span>}
     </span>
     <span className="smhEditorialResultBody">
      <strong>{item.title}</strong>
      <span className="smhEditorialSnippet">{description(item)}</span>
      <small>{source.hostname.replace(/^www\\./,"")}{item.kind==="video"?" · Video":item.kind==="news"?" · News":""}</small>
     </span>
     <span className="smhEditorialExternal" aria-hidden="true">↗</span>
    </a>;
   })}
  </div>
 </section>;
}
