"use client";

import {useEffect,useMemo,useRef,useState,type TouchEvent as ReactTouchEvent} from "react";
import {createClient} from "../../utils/supabase/client";
import QuranAnalyticsChart from "./QuranAnalyticsChart";
import {QURAN_SURAH_NAMES,QURAN_TOTAL_VERSES,QURAN_VERSE_COUNTS,type QuranReading} from "../lib/quran-analytics-data";

const number=(value:number)=>value.toLocaleString("en-US");
const dayStamp=(value:number)=>new Date(value).toISOString().slice(0,10);
const completionLabel=(value:number)=>value.toFixed(value>0&&value<10?2:1)+"%";
function validVerseKey(key:string){
 const match=/^(\d{1,3}):(\d{1,3})$/.exec(key);
 if(!match)return false;
 const chapter=Number(match[1]),ayah=Number(match[2]);
 return chapter>=1&&chapter<=114&&ayah>=1&&ayah<=QURAN_VERSE_COUNTS[chapter-1];
}

export default function HudHudQuranAnalyticsSlideshow({userId,stepRef,expanded=false,onExpandedChange}:{
 stepRef?:{current:((step:number)=>void)|null};userId:string|null;expanded?:boolean;onExpandedChange?:(expanded:boolean)=>void;
}){
 const [rows,setRows]=useState<QuranReading[]>([]);
 const [loadedFor,setLoadedFor]=useState<string|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState(false);
 const [slide,setSlide]=useState(0);
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const today=dayStamp(Date.now());

 useEffect(()=>{
  let active=true;
  setLoading(true);setError(false);setRows([]);setLoadedFor(null);
  if(!userId){setRows([]);setLoading(false);return()=>{active=false}};
  const client=createClient();
  void (async()=>{
   try{
    const collected:QuranReading[]=[];
    for(let offset=0;active;offset+=1000){
     const {data,error:readError}=await client.from("quran_reading_events")
      .select("verse_key,read_on").eq("user_id",userId)
      .order("read_on",{ascending:true}).order("verse_key",{ascending:true}).range(offset,offset+999);
     if(readError)throw readError;
     const batch=(data??[]) as QuranReading[];
     collected.push(...batch);
     if(batch.length<1000)break;
    }
    if(active){setRows(collected);setLoadedFor(userId);}
   }catch{
    if(active){setRows([]);setError(true)}
   }finally{
    if(active)setLoading(false);
   }
  })();
  return()=>{active=false};
 },[userId]);

 const validRows=useMemo(()=>loadedFor===userId?rows.filter(row=>validVerseKey(row.verse_key)&&/^\d{4}-\d{2}-\d{2}$/.test(row.read_on)):[],[rows,loadedFor,userId]);
 const uniqueDates=useMemo(()=>{
  const dates=new Map<string,string>();
  for(const row of validRows){
   const previous=dates.get(row.verse_key);
   if(!previous||row.read_on<previous)dates.set(row.verse_key,row.read_on);
  }
  return dates;
 },[validRows]);
 const chapterCounts=useMemo(()=>{
  const counts=new Map<number,number>();
  for(const key of uniqueDates.keys()){
   const chapter=Number(key.split(":")[0]);
   counts.set(chapter,(counts.get(chapter)||0)+1);
  }
  return counts;
 },[uniqueDates]);
 const completeChapters=[...chapterCounts].filter(([chapter,count])=>count>=QURAN_VERSE_COUNTS[chapter-1]).length;
 const currentCompletion=100*uniqueDates.size/QURAN_TOTAL_VERSES;
 const topChapters=[...chapterCounts.entries()].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,5);
 const maxChapterVerses=Math.max(1,...topChapters.map(([,count])=>count));
 const title=slide===0?"Qur’an Journey":slide===1?"Reading Rhythm":"Chapters Explored";
 const subtitle=slide===0?"Your unique verses logged over time.":slide===1?"Verse visits recorded across the last 14 days.":"Saved verse activity across all 114 chapters.";
 const touchStartHandler=(event:ReactTouchEvent<HTMLDivElement>)=>{
  event.stopPropagation();
  const touch=event.touches[0];
  touchStart.current=touch?{x:touch.clientX,y:touch.clientY}:null;
 };
 const touchEndHandler=(event:ReactTouchEvent<HTMLDivElement>)=>{
  event.stopPropagation();
  const start=touchStart.current,touch=event.changedTouches[0];
  touchStart.current=null;
  if(!start||!touch)return;
  const dx=touch.clientX-start.x,dy=touch.clientY-start.y;
  if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.25)setSlide(current=>Math.max(0,Math.min(2,current+(dx<0?1:-1))));
 };
 const moveSlide=(delta:number)=>setSlide(current=>Math.max(0,Math.min(2,current+delta)));

 useEffect(()=>{
  if(!stepRef)return;
  stepRef.current=delta=>setSlide(current=>Math.max(0,Math.min(2,current+delta)));
  return()=>{stepRef.current=null};
 },[stepRef]);
 return <section className="hqa" role="region" aria-label="Your Qur’an analytics"
  aria-roledescription="carousel" data-expanded={expanded?"true":"false"}
  onTouchStart={touchStartHandler} onTouchEnd={touchEndHandler} onTouchCancel={()=>{touchStart.current=null}}>
  <header className="hqaHeader">
   <span className="hqaKicker">QUR’AN ANALYTICS · {slide+1} OF 3</span>
   <button type="button" className="hqaExpand" onClick={()=>onExpandedChange?.(!expanded)}
    aria-label={expanded?"Shrink analytics visual":"Expand analytics visual"} title={expanded?"Shrink":"Expand"}>
    <span aria-hidden="true">{expanded?"↙":"↗"}</span>
   </button>
   <h2>{title}</h2>
   <p>{subtitle}</p>
  </header>
  <div className="hqaBody" key={slide} onKeyDown={event=>{
   if(event.defaultPrevented||event.target!==event.currentTarget)return;
   if(event.key==="ArrowRight"){event.preventDefault();moveSlide(1)}
   if(event.key==="ArrowLeft"){event.preventDefault();moveSlide(-1)}
  }}>
   {(loading||Boolean(userId&&loadedFor!==userId&&!error))?<div className="hqaMessage" role="status">Loading your saved reading history…</div>:
    error?<div className="hqaMessage" role="status">Your Qur’an analytics could not load right now.</div>:
    !userId?<div className="hqaMessage" role="status">Sign in to view your saved Qur’an reading history.</div>:
    validRows.length===0?<div className="hqaMessage" role="status">Your reading history will appear here after you save verses in the Qur’an Reader.</div>:
    slide===0?<div className="hqaVisual">
     <div className="hqaMetric"><strong>{completionLabel(currentCompletion)}</strong><span>{number(uniqueDates.size)} of {number(QURAN_TOTAL_VERSES)} unique verses logged</span></div>
     <QuranAnalyticsChart readings={validRows} today={today} compact={!expanded}/>
    </div>:slide===1?<div className="hqaVisual">
     <QuranAnalyticsChart readings={validRows} today={today} compact={!expanded} initialMetric="visits" initialPreset="14D"/>
    </div>:<div className="hqaVisual">
     <div className="hqaMetric"><strong>{chapterCounts.size} / 114</strong><span>{completeChapters} fully logged</span></div>
     {topChapters.length?<div className="hqaChapterList">{topChapters.map(([chapter,count])=>
      <div className="hqaChapter" key={chapter}>
       <span className="hqaChapterName"><strong>{String(chapter).padStart(2,"0")}</strong><span>{QURAN_SURAH_NAMES[chapter-1]}</span></span>
       <span className="hqaChapterTrack"><i style={{width:Math.max(3,count/maxChapterVerses*100)+"%"}}/></span>
       <small>{number(count)} / {number(QURAN_VERSE_COUNTS[chapter-1])}</small>
      </div>)}</div>:<div className="hqaMessage">No chapter activity is recorded yet.</div>}
     <div className="hqaDetail"><span>Chapters explored</span><strong>{chapterCounts.size} / 114</strong><span>{number(uniqueDates.size)} unique verses logged</span></div>
    </div>}
  </div>
  <footer className="hqaFooter">
   <button type="button" className="hqaArrow" disabled={slide===0} onClick={()=>moveSlide(-1)} aria-label="Previous Qur’an analytic">‹</button>
   <div className="hqaDots" role="tablist" aria-label="Select Qur’an analytic">{[0,1,2].map(index=>
    <button type="button" key={index} role="tab" aria-selected={slide===index}
     aria-label={["Qur’an Journey","Reading Rhythm","Chapters Explored"][index]}
     className={slide===index?"isActive":""} onClick={()=>setSlide(index)}/>)}</div>
   <span className="hqaCount">{slide+1} / 3</span>
   <button type="button" className="hqaArrow" disabled={slide===2} onClick={()=>moveSlide(1)} aria-label="Next Qur’an analytic">›</button>
  </footer>
 </section>;
}
