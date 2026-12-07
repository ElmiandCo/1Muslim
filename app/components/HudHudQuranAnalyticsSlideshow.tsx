"use client";

import {useEffect,useMemo,useRef,useState,type TouchEvent as ReactTouchEvent} from "react";
import {createClient} from "../../utils/supabase/client";
import {QURAN_SURAH_NAMES,QURAN_TOTAL_VERSES,QURAN_VERSE_COUNTS,type QuranReading} from "../lib/quran-analytics-data";

type Period="7D"|"30D"|"90D"|"1Y"|"ALL";
type JourneyPoint={date:string;count:number;percent:number};
type DayPoint={date:string;visits:number};
const PERIODS:Period[]=["7D","30D","90D","1Y","ALL"];
const number=(value:number)=>value.toLocaleString("en-US");
const dayStamp=(value:number)=>new Date(value).toISOString().slice(0,10);
const utcDay=(date:string)=>Date.parse(date+"T12:00:00Z");
const shiftDay=(date:string,amount:number)=>dayStamp(utcDay(date)+amount*86400000);
const dateLabel=(date:string,weekday=false)=>new Date(utcDay(date)).toLocaleDateString("en-US",weekday?{weekday:"short",timeZone:"UTC"}:{month:"short",day:"numeric",timeZone:"UTC"});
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
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState(false);
 const [slide,setSlide]=useState(0);
 const [period,setPeriod]=useState<Period>("30D");
 const [journeySelection,setJourneySelection]=useState(-1);
 const [rhythmSelection,setRhythmSelection]=useState("");
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const today=dayStamp(Date.now());

 useEffect(()=>{
  let active=true;
  setLoading(true);setError(false);setRows([]);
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
    if(active)setRows(collected);
   }catch{
    if(active){setRows([]);setError(true)}
   }finally{
    if(active)setLoading(false);
   }
  })();
  return()=>{active=false};
 },[userId]);

 const validRows=useMemo(()=>rows.filter(row=>validVerseKey(row.verse_key)&&/^\d{4}-\d{2}-\d{2}$/.test(row.read_on)),[rows]);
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
 const journey=useMemo<JourneyPoint[]>(()=>{
  const first=[...uniqueDates.values()].sort()[0]||shiftDay(today,-29);
  const dayCount=period==="7D"?7:period==="30D"?30:period==="90D"?90:period==="1Y"?365:
   Math.min(3650,Math.max(7,Math.round((utcDay(today)-utcDay(first))/86400000)+1));
  const start=shiftDay(today,-dayCount+1);
  const increments=new Map<string,number>();
  let accumulated=0;
  for(const date of uniqueDates.values()){
   if(date<start)accumulated++;
   else if(date<=today)increments.set(date,(increments.get(date)||0)+1);
  }
  return Array.from({length:dayCount},(_,index)=>{
   const date=shiftDay(start,index);
   accumulated+=increments.get(date)||0;
   return {date,count:accumulated,percent:100*accumulated/QURAN_TOTAL_VERSES};
  });
 },[uniqueDates,period,today]);
 const rhythm=useMemo<DayPoint[]>(()=>{
  const counts=new Map<string,number>();
  for(const row of validRows)counts.set(row.read_on,(counts.get(row.read_on)||0)+1);
  return Array.from({length:14},(_,index)=>{
   const date=shiftDay(today,index-13);
   return {date,visits:counts.get(date)||0};
  });
 },[validRows,today]);
 const maxVisits=Math.max(1,...rhythm.map(day=>day.visits));
 const activeDays=rhythm.filter(day=>day.visits>0).length;
 const selectedDay=rhythm.find(day=>day.date===rhythmSelection)||rhythm[rhythm.length-1];
 const topChapters=[...chapterCounts.entries()].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,5);
 const maxChapterVerses=Math.max(1,...topChapters.map(([,count])=>count));
 const latestJourney=journey[journey.length-1];
 const selectedJourney=journey[journeySelection]||latestJourney;
 const maxPercent=Math.min(100,Math.max(2,Math.ceil((latestJourney?.percent||0.5)*2)/2));
 const journeyCoords=journey.map((point,index)=>{
  const x=20+index/Math.max(1,journey.length-1)*320;
  const y=104-Math.min(maxPercent,point.percent)/maxPercent*78;
  return {x,y};
 });
 const journeyLine=journeyCoords.map((point,index)=>(index?"L":"M")+point.x.toFixed(1)+" "+point.y.toFixed(1)).join(" ");
 const journeyArea=journeyLine+" L 340 108 L 20 108 Z";
 const chosenCoord=journeyCoords[Math.max(0,journeySelection<0?journeyCoords.length-1:journeySelection)];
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
   if(event.key==="ArrowRight"){event.preventDefault();moveSlide(1)}
   if(event.key==="ArrowLeft"){event.preventDefault();moveSlide(-1)}
  }}>
   {loading?<div className="hqaMessage" role="status">Loading your saved reading history…</div>:
    error?<div className="hqaMessage" role="status">Your Qur’an analytics could not load right now.</div>:
    !userId?<div className="hqaMessage" role="status">Sign in to view your saved Qur’an reading history.</div>:
    validRows.length===0?<div className="hqaMessage" role="status">Your reading history will appear here after you save verses in the Qur’an Reader.</div>:
    slide===0?<div className="hqaVisual">
     <div className="hqaMetric"><strong>{completionLabel(currentCompletion)}</strong><span>{number(uniqueDates.size)} of {number(QURAN_TOTAL_VERSES)} unique verses logged</span></div>
     <div className="hqaChartWrap">
      <svg className="hqaJourneyChart" viewBox="0 0 360 124" preserveAspectRatio="none"
       role="img" aria-label={"Qur’an completion over "+period}
       onClick={event=>{
        const rect=event.currentTarget.getBoundingClientRect();
        const ratio=Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width));
        setJourneySelection(Math.round(ratio*(journey.length-1)));
       }}>
       <defs><linearGradient id="hqaArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#dbb45f" stopOpacity=".34"/><stop offset="100%" stopColor="#dbb45f" stopOpacity=".015"/></linearGradient></defs>
       {[0,1,2,3].map(index=><line key={index} x1="18" x2="342" y1={24+index*26} y2={24+index*26} className="hqaGridLine"/>)}
       <path d={journeyArea} fill="url(#hqaArea)"/>
       <path d={journeyLine} className="hqaJourneyLine"/>
       {chosenCoord&&<circle cx={chosenCoord.x} cy={chosenCoord.y} r="5.5" className="hqaJourneyPoint"/>}
      </svg>
      <div className="hqaAxisLabels"><span>{dateLabel(journey[0]?.date||today)}</span><span>{dateLabel(journey[Math.floor(journey.length/2)]?.date||today)}</span><span>{dateLabel(latestJourney?.date||today)}</span></div>
     </div>
     <div className="hqaDetail"><span>{selectedJourney?dateLabel(selectedJourney.date,true):dateLabel(today,true)}</span><strong>{selectedJourney?.percent.toFixed(2)||"0.00"}% complete</strong><span>{number(selectedJourney?.count||0)} unique verses by this date</span></div>
     <div className="hqaPeriod" aria-label="Choose timeline range">{PERIODS.map(option=><button type="button" key={option}
      className={period===option?"isActive":""} onClick={()=>{setPeriod(option);setJourneySelection(-1)}}>{option}</button>)}</div>
    </div>:slide===1?<div className="hqaVisual">
     <div className="hqaMetric"><strong>{selectedDay?.visits||0}</strong><span>verse visits · {selectedDay?dateLabel(selectedDay.date,true):"last 14 days"}</span></div>
     <div className="hqaRhythm" aria-label="Daily verse visits in the last 14 days">{rhythm.map(day=>{
      const height=Math.max(4,Math.round(day.visits/maxVisits*100));
      return <button type="button" key={day.date} className={rhythmSelection===day.date?"isSelected":""}
       aria-label={dateLabel(day.date,true)+": "+day.visits+" verse visits"} onClick={()=>setRhythmSelection(day.date)}>
       <strong>{day.visits||""}</strong><span className="hqaBarTrack"><i style={{height:height+"%"}}/></span><small>{dateLabel(day.date,true)}</small>
      </button>;
     })}</div>
     <div className="hqaDetail"><span>Active days</span><strong>{activeDays} of 14</strong><span>{number(validRows.length)} total verse visits logged</span></div>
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
