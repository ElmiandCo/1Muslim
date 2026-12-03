"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import styles from "./WebSearchPanel.module.css";
import {getPrefetchedMemberResults} from "../lib/member-search-handoff";
import Link from "next/link";

export type GlobalSearchMode="All"|"Web"|"Images"|"Videos"|"News"|"AI Overview";
type Kind="web"|"news"|"video";
type Item={title:string;url:string;description:string;source:string;kind:Kind;score:number;publishedAt?:string;thumbnailUrl?:string};
type SearchData={query:string;results:Item[];total:number;provider:string;partial?:boolean};
type ImageItem={title:string;pageUrl:string;imageUrl:string;thumbnailUrl:string;source:string;width?:number;height?:number};
type ImageData={query:string;results:ImageItem[];total:number;provider:string};
type SummaryData={
 summary:string;
 quranContext?:{lead:string;citations:Array<{ref:string;title:string;url:string}>}|null;
 sources:Array<{number:number;title:string;url:string}>;
 notice?:string;
};
/** Split only the cited, actual generated overview into short pieces.
 * Never synthesize canned labels such as "Stalking" for unrelated queries.
 * These are excerpt controls, not independent factual claims. */
function overviewSentences(value:string):string[]{
 const clean=value.replace(/\s+/g," ").trim();
 if(!clean)return [];
 const parts=clean.split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/u).map(x=>x.trim()).filter(Boolean);
 return (parts.length?parts:[clean]).slice(0,5);
}
function snippetTitle(value:string){
 return value.replace(/^\d+[.)]\s*/,"").replace(/\[\d+\]/g,"").split(/\s+/).slice(0,5).join(" ").replace(/[.,;:!?]+$/,"");
}
const titles:Record<GlobalSearchMode,string>={
  All:"Search the world",Web:"Web results",Images:"Images",Videos:"Videos",News:"Latest news","AI Overview":"HudHud AI Overview"
};

export default function WebSearchPanel({query,mode="All"}:{query:string;mode?:GlobalSearchMode}){
  const [data,setData]=useState<SearchData|null>(null);
  const [images,setImages]=useState<ImageData|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [summary,setSummary]=useState<SummaryData|null>(null);
  const [summaryBusy,setSummaryBusy]=useState(false);
  const [summaryError,setSummaryError]=useState("");
  const lastSummaryQuery=useRef("");
  const summaryRequestId=useRef(0);
  const [overviewExpanded,setOverviewExpanded]=useState(false);
  const [activePoint,setActivePoint]=useState(0);
  const [overviewImage,setOverviewImage]=useState<ImageItem|null>(null);
  const [imageFailed,setImageFailed]=useState(false);
  const [videoImageFailed,setVideoImageFailed]=useState(false);
  const isImages=mode==="Images";
  const vertical=mode==="News"?"news":mode==="Videos"?"video":mode==="Web"||mode==="AI Overview"?"web":"all";

  useEffect(()=>{
    summaryRequestId.current+=1;setSummary(null);setSummaryError("");setOverviewExpanded(false);setActivePoint(0);setOverviewImage(null);setImageFailed(false);setVideoImageFailed(false);lastSummaryQuery.current="";
  },[query]);
  useEffect(()=>{
    if(query.trim().length<2||isImages){setData(null);return;}
    const controller=new AbortController();
    setBusy(true);setError("");setData(null);
    const preloaded=vertical==="all"?getPrefetchedMemberResults(query):null;
    void (async()=>{
      // A member may have already loaded these sources while viewing HudHud's
      // answer on Home. Reuse that exact completed or in-flight result.
      const warm=preloaded?await preloaded:null;
      if(warm)return warm as SearchData;
      const response=await fetch("/api/web-search?q="+encodeURIComponent(query)+"&type="+vertical,{cache:"no-store",signal:controller.signal});
      const json=await response.json();
      if(!response.ok)throw Error(json?.error||"Web search is unavailable.");
      return json as SearchData;
    })()
      .then(json=>{if(!controller.signal.aborted)setData(json);})
      .catch(reason=>{if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:"Unable to search");})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return()=>controller.abort();
  },[query,vertical,isImages]);
  useEffect(()=>{
    if(query.trim().length<2||!isImages)return;
    const controller=new AbortController();
    setBusy(true);setError("");setImages(null);
    void fetch("/api/web-search/images?q="+encodeURIComponent(query),{cache:"no-store",signal:controller.signal})
      .then(async response=>{const json=await response.json();if(!response.ok)throw Error(json?.error||"Image search unavailable.");return json as ImageData;})
      .then(json=>{if(!controller.signal.aborted)setImages(json);})
      .catch(reason=>{if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:"Unable to find images");})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return()=>controller.abort();
  },[query,isImages]);

  const summarize=useCallback(async()=>{
    const requestId=++summaryRequestId.current;
    setSummaryBusy(true);setSummaryError("");setSummary(null);setOverviewExpanded(false);
    try{
      const response=await fetch("/api/web-search/summary",{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query}),cache:"no-store"
      });
      const json=await response.json();
      if(!response.ok)throw Error(json?.error||"AI overview unavailable");
      if(summaryRequestId.current===requestId)setSummary(json as SummaryData);
    }catch(reason){
      if(summaryRequestId.current===requestId)setSummaryError(reason instanceof Error?reason.message:"AI overview unavailable");
    }finally{if(summaryRequestId.current===requestId)setSummaryBusy(false);}
  },[query]);
  useEffect(()=>{
    // Search engines place the overview above results. Run once per COMMITTED query
    // only when real web sources have loaded, not for every search-box keystroke.
    if((mode!=="All"&&mode!=="AI Overview")||!data?.total||
       data.query.trim().toLowerCase()!==query.trim().toLowerCase()||
       lastSummaryQuery.current===query)return;
    lastSummaryQuery.current=query;void summarize();
  },[mode,data,query,summarize]);

  // Source-backed visual for the overview only. This uses the EXISTING
  // SafeSearch-backed image endpoint; it is optional and never blocks web
  // results or AI text when a provider is slow or unavailable.
  useEffect(()=>{
    if((mode!=="All"&&mode!=="AI Overview")||!summary?.summary||summary.quranContext)return;
    const controller=new AbortController();
    setOverviewImage(null);setImageFailed(false);setVideoImageFailed(false);
    void fetch("/api/web-search/images?q="+encodeURIComponent(query),{
      cache:"no-store",signal:controller.signal
    }).then(async res=>{
      if(!res.ok)throw Error("Image unavailable");
      return await res.json() as ImageData;
    }).then(body=>{
      if(controller.signal.aborted)return;
      const valid=body.results.find(item=>item.thumbnailUrl&&item.pageUrl&&item.title);
      setOverviewImage(valid||null);
    }).catch(()=>{/* Real web search remains usable without an image. */});
    return()=>controller.abort();
  },[mode,query,summary?.summary,summary?.quranContext]);
  const overviewPoints=useMemo(()=>overviewSentences(summary?.summary||""),[summary?.summary]);
  const visiblePoint=overviewPoints[Math.min(activePoint,Math.max(0,overviewPoints.length-1))]||"";
  const imageSource=overviewImage?.thumbnailUrl||overviewImage?.imageUrl||"";
  const videoSource=(data?.results||[]).find(item=>item.kind==="video"&&item.thumbnailUrl);
  const useSourceImage=Boolean(imageSource&&!imageFailed);
  const heroSrc=useSourceImage?imageSource:!videoImageFailed?videoSource?.thumbnailUrl||"":"";
  const heroCredit=useSourceImage?overviewImage?.source:videoSource?.source;
  const heroLink=useSourceImage?overviewImage?.pageUrl:videoSource?.url;
  const heroTitle=useSourceImage?overviewImage?.title:videoSource?.title;
  const overviewHasMore=Boolean(summary?.summary&&overviewPoints.length>1);

  if(query.trim().length<2)return null;
  const results=data?.results||[];
  const overviewVisible=mode==="All"||mode==="AI Overview";
  const relatedVideos=mode==="All"?results.filter(item=>item.kind==="video"&&item.thumbnailUrl).slice(0,3):[];
  const regularResults=mode==="All"&&relatedVideos.length?
    results.filter(item=>!relatedVideos.some(video=>video.url===item.url)):results;
  return <section className={styles.section} aria-label={titles[mode]}>
    {busy&&<div className={styles.status} role="status">{isImages?"Finding images…":"Searching the web…"}</div>}
    {error&&<div className={styles.warning} role="status"><strong>Web results temporarily unavailable</strong><p>{error}</p><small>1Muslim community results remain available below.</small></div>}
    {isImages ? (images&&<div>
      <div className={styles.metaLine}><span>{images.total} image results</span><span>Brave Search · SafeSearch on</span></div>
      <div className={styles.imageGrid}>
        {images.results.map((item,index)=><a key={item.imageUrl+"|"+index} href={item.pageUrl} target="_blank" rel="noopener noreferrer" className={styles.imageCard} aria-label={"View source for "+item.title}>
          <span className={styles.imageCanvas}><img src={item.thumbnailUrl} alt={item.title} loading="lazy" referrerPolicy="no-referrer"/></span>
          <span className={styles.imageInfo}><strong>{item.title}</strong><small>{item.source} ↗</small></span>
        </a>)}
      </div>
      {images.total===0&&<p className={styles.empty}>No safe images were found for this query.</p>}
    </div>) : (data&&<div>
      <div className={styles.metaLine}>
        <span>{data.total} {data.total===1?"result":"results"} from the open web</span>
        <span>Powered by {data.provider||"Brave Search"}</span>
      </div>

      {overviewVisible&&<section className={styles.overview} aria-label="HudHud AI Overview">
        <div className={styles.overviewHeading}>
          <span className={styles.aiSpark} aria-hidden="true">✦</span>
          <h2>HudHud AI Overview</h2>
          <span className={styles.aiCaption}>{summary?.quranContext?"Qur’an and web sources":"Based on web sources"}</span>
          <Link href={"/hudhud?q="+encodeURIComponent(query)} className={styles.askHudHud} aria-label="Explore this search with HudHud">Ask HudHud <span aria-hidden="true">↗</span></Link>
        </div>
        {summaryBusy&&<div className={styles.overviewLoading} role="status"><span>Reading sources and preparing an overview…</span><i/><i/><i/></div>}
        {summary&&<div className={styles.overviewBody}>
          {summary.quranContext&&<div className={styles.quranContext} aria-label="Qur’an perspective">
            <p>{summary.quranContext.lead}</p>
            <div className={styles.quranReferences} aria-label="Qur’an references">
              {summary.quranContext.citations.map(item=><a key={item.ref} href={item.url} target="_blank" rel="noopener noreferrer">{item.title} ↗</a>)}
            </div>
          </div>}
          {!!summary.summary&&<>
            <div className={styles.overviewFeature}>
              {heroSrc&&<a className={styles.overviewHero} href={heroLink} target="_blank" rel="noopener noreferrer"
                aria-label={"View source for "+(heroTitle||query)}>
                <img src={heroSrc} alt={heroTitle||"Relevant search image"} loading="lazy"
                 referrerPolicy="no-referrer" onError={()=>useSourceImage?setImageFailed(true):setVideoImageFailed(true)}/>
                <span className={styles.overviewHeroCredit}>{heroCredit||"Source image"} ↗</span>
              </a>}
              <div className={styles.takeaway}>
                <span className={styles.takeawayLabel}><span aria-hidden="true">✓</span> Key takeaway</span>
                <p>{overviewPoints[0]||summary.summary}</p>
                <span className={styles.takeawaySupport}>Summary grounded in the linked web sources</span>
              </div>
            </div>
            {overviewHasMore&&<div className={styles.factRail} role="group" aria-label="Explore key points in this overview">
              {overviewPoints.map((point,index)=><button type="button" key={index} className={index===activePoint?styles.factActive:styles.fact}
               aria-pressed={index===activePoint} onClick={()=>setActivePoint(index)}>
                <span className={styles.factNumber}>{String(index+1).padStart(2,"0")}</span>
                <span>{snippetTitle(point)}</span>
              </button>)}
            </div>}
            {overviewHasMore&&activePoint>0&&<p className={styles.activeFact} aria-live="polite">{visiblePoint}</p>}
            {overviewExpanded&&<div className={styles.overviewTextExpanded}><p>{summary.summary}</p></div>}
          </>}
          {summary.notice&&<p className={styles.overviewNote}>{summary.notice}</p>}
          {!!summary.sources.length&&<div className={styles.citationSection}>
            <div className={styles.sourceHeading}><strong>Linked web sources</strong><span>{summary.sources.length} links</span></div>
            <div className={styles.citations} aria-label="Web sources for this AI overview">
              {(overviewExpanded?summary.sources:summary.sources.slice(0,2)).map(item=>
               <a href={item.url} key={item.number} target="_blank" rel="noopener noreferrer">[{item.number}] {item.title} <span aria-hidden="true">↗</span></a>)}
            </div>
          </div>}
          {(summary.summary.length>200||summary.sources.length>2)&&<button type="button" className={styles.showMore}
             onClick={()=>setOverviewExpanded(open=>!open)} aria-expanded={overviewExpanded}>
            {overviewExpanded?"Show less":"Show more & sources"} <span aria-hidden="true">{overviewExpanded?"⌃":"⌄"}</span>
          </button>}
          <small className={styles.overviewNote}>AI-generated overview based on linked sources. Check important details. Qur’an references, when present, are identified separately.</small>
        </div>}
        {!summaryBusy&&summaryError&&<div className={styles.overviewUnavailable}>
          <p>HudHud AI Overview isn’t available for this search.</p>
          {mode==="AI Overview"&&<button type="button" onClick={()=>void summarize()}>Retry overview</button>}
        </div>}
      </section>}
      {mode==="All"&&relatedVideos.length>0&&<section className={styles.videoGroup} aria-label="Videos from the web">
        <div className={styles.resultGroupHeading}><h2><span aria-hidden="true">▶</span> Videos</h2><span>From the open web</span></div><div className={styles.videoGroupRail}>{relatedVideos.map(item=><a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer" className={styles.videoGroupCard}>
          <span className={styles.videoGroupThumbnail}><img src={item.thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer"/><b aria-hidden="true">▶</b></span>
          <strong>{item.title}</strong><small>{item.source}</small>
        </a>)}</div>
      </section>}
      {mode!=="AI Overview"&&<div className={styles.results} aria-label="Worldwide results">
        {regularResults.length>0&&<div className={styles.resultGroupHeading}><h2>Web results</h2><span>Independent search links ↗</span></div>}
        {regularResults.map(item=><article className={styles.result} key={item.kind+item.url}>
          <div className={styles.site}><span className={styles.globe} aria-hidden="true">{item.kind==="video"?"▶":item.kind==="news"?"◷":"◉"}</span>
            <span>{item.source}<small>{item.url.length>100?item.url.slice(0,100)+"…":item.url}</small></span>{item.kind!=="web"&&<b>{item.kind}</b>}</div>
          {item.kind==="video"&&item.thumbnailUrl&&<a className={styles.videoThumbnail} href={item.url} target="_blank" rel="noopener noreferrer" aria-label={"Play "+item.title}>
            <img src={item.thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer"/><span aria-hidden="true">▶</span>
          </a>}
          <h3><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a></h3>
          {item.description&&<p>{item.description}</p>}
          {item.publishedAt&&<small className={styles.age}>{item.publishedAt}</small>}
        </article>)}
        {!results.length&&<p className={styles.empty}>No results were found. Try a different query.</p>}
      </div>}
    </div>)}
  </section>;
}
