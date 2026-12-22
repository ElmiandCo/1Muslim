"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import QuranAnalyticsChart from "./QuranAnalyticsChart";
import styles from "./QuranIntelligenceDashboard.module.css";
import {QURAN_SURAH_NAMES as SURAHS,QURAN_TOTAL_VERSES as TOTAL,QURAN_VERSE_COUNTS as VERSES,type QuranReading} from "../lib/quran-analytics-data";
export type {QuranReading} from "../lib/quran-analytics-data";

type Insight={headline:string;message:string;nextStep:string;source:"ai"|"local"};

const number=(v:number)=>Number.isFinite(v)?v.toLocaleString("en-US"):"0";
const percent=(n:number)=>n.toFixed(n>0&&n<10?2:1)+"%";
const valid=(key:string)=>{
 const match=/^([1-9]|[1-9]\d|1(?:0\d|1[0-4])):([1-9]\d{0,2})$/.exec(key);
 if(!match)return null;const chapter=Number(match[1]),ayah=Number(match[2]);
 return ayah<=VERSES[chapter-1]?{chapter,ayah}:null;
};
const utc=(date:string)=>Date.parse(date+"T12:00:00Z");
const iso=(timestamp:number)=>new Date(timestamp).toISOString().slice(0,10);
const shift=(date:string,n:number)=>iso(utc(date)+n*86400000);
const labelDate=(date:string,weekday=false)=>new Date(utc(date)).toLocaleDateString("en-US",weekday?{weekday:"short",timeZone:"UTC"}:{month:"short",day:"numeric",timeZone:"UTC"});
const formatReadVerses=(keys:string[])=>{
 if(!keys.length)return "";
 const numbers=keys.map(key=>Number(key.split(":")[1])).sort((a,b)=>a-b);
 const groups:string[]=[];let a=numbers[0],b=a;
 const push=()=>{groups.push(a===b?String(a):String(a)+"–"+String(b));};
 for(const n of numbers.slice(1)){if(n===b+1)b=n;else{push();a=n;b=n;}}
 push();return groups.slice(0,18).join(", ")+(groups.length>18?" + more":"");
};
type Indexed={unique:Map<string,string>;byDate:Map<string,Set<string>>;chapterKeys:Map<number,string[]>;latest:string|null;activeDays:Set<string>};
function indexReadings(readings:QuranReading[]):Indexed{
 const unique=new Map<string,string>(),byDate=new Map<string,Set<string>>();
 let latest:string|null=null,latestDay="";
 for(const r of readings){
  if(!valid(r.verse_key)||!/^\d{4}-\d{2}-\d{2}$/.test(r.read_on)||!Number.isFinite(utc(r.read_on)))continue;
  const prev=unique.get(r.verse_key);
  if(!prev||r.read_on<prev)unique.set(r.verse_key,r.read_on);
  let at=byDate.get(r.read_on);if(!at){at=new Set();byDate.set(r.read_on,at);}at.add(r.verse_key);
  if(!latest||r.read_on>latestDay){latest=r.verse_key;latestDay=r.read_on;}
 }
 const chapterKeys=new Map<number,string[]>();
 for(const key of unique.keys()){const c=Number(key.split(":")[0]);const keys=chapterKeys.get(c)||[];keys.push(key);chapterKeys.set(c,keys);}
 for(const keys of chapterKeys.values())keys.sort((a,b)=>Number(a.split(":")[1])-Number(b.split(":")[1]));
 return {unique,byDate,chapterKeys,latest,activeDays:new Set(byDate.keys())};
}
function computeStreak(days:Set<string>,today:string){
 let key=days.has(today)?today:shift(today,-1),count=0;
 while(days.has(key)&&count<5000){count++;key=shift(key,-1);}
 return count;
}
function InsightGraphic(){return <span className={styles.aiSpark} aria-hidden="true">✦</span>}
function Confidence({readings,loading,userId}:{readings:QuranReading[];loading:boolean;userId?:string}){
 const [showChapters,setShowChapters]=useState<"started"|"all"|"finished">("started");
 const [chartExpanded,setChartExpanded]=useState(true);
 const [selectedChapter,setSelectedChapter]=useState<number|null>(null),[filter,setFilter]=useState(""),[showAllVerses,setShowAllVerses]=useState(false);
 const [saved,setSaved]=useState<string[]>([]),[starsReady,setStarsReady]=useState(false);
 const [inspiration,setInspiration]=useState<{key:string;text:string}|null>(null),[inspirationBusy,setInspirationBusy]=useState(false);
 const [insight,setInsight]=useState<Insight|null>(null),[insightBusy,setInsightBusy]=useState(false),[insightError,setInsightError]=useState("");
 const today=new Date().getFullYear()+"-"+String(new Date().getMonth()+1).padStart(2,"0")+"-"+String(new Date().getDate()).padStart(2,"0");
 const indexed=useMemo(()=>indexReadings(readings),[readings]);
 const totalRead=indexed.unique.size,completed=totalRead/TOTAL*100,started=indexed.chapterKeys.size,finished=[...indexed.chapterKeys].filter(([ch,keys])=>keys.length>=VERSES[ch-1]).length;
 const streak=computeStreak(indexed.activeDays,today);
 const thisWeek=Array.from({length:7},(_,i)=>shift(today,i-6));
 const weeklyVisits=thisWeek.reduce((n,d)=>n+(indexed.byDate.get(d)?.size||0),0);
 const lastWeek=thisWeek.reduce((n,d)=>n+(indexed.byDate.get(shift(d,-7))?.size||0),0);
 const weeks=Array.from({length:14},(_,i)=>shift(today,i-13));
 const maxVisits=Math.max(1,...weeks.map(d=>indexed.byDate.get(d)?.size||0));
 const chapters=VERSES.map((total,i)=>{
  const keys=indexed.chapterKeys.get(i+1)||[];
  return {id:i+1,name:SURAHS[i]||"Surah "+(i+1),total,count:keys.length,keys};
 });
 const visibleChapters=chapters.filter(c=>(showChapters==="all"||showChapters==="started"&&c.count>0||showChapters==="finished"&&c.count===c.total)&&(!filter.trim()||c.name.toLowerCase().includes(filter.trim().toLowerCase())||String(c.id)===filter.trim()));
 const starKey="1muslim:quran-starred-verses-v1:"+String(userId||"self");
 useEffect(()=>{try{const data=JSON.parse(localStorage.getItem(starKey)||"[]") as unknown;setSaved(Array.isArray(data)?data.filter((k):k is string=>typeof k==="string"&&valid(k)!==null).slice(0,300):[]);}catch{setSaved([]);}setStarsReady(true);},[starKey]);
 const toggleSaved=(key:string)=>{
  if(!valid(key))return;
  setSaved(previous=>{
   const next=previous.includes(key)?previous.filter(x=>x!==key):[key,...previous].slice(0,300);
   try{localStorage.setItem(starKey,JSON.stringify(next));}catch{}return next;
  });
 };
 const preferred=useMemo(()=>saved.find(k=>indexed.unique.has(k))||indexed.latest,[saved,indexed]);
 useEffect(()=>{
  let live=true;
  if(!preferred){setInspiration(null);return()=>{live=false;};}
  setInspiration(null);setInspirationBusy(true);
  const controller=new AbortController();
  fetch("https://api.alquran.cloud/v1/ayah/"+encodeURIComponent(preferred)+"/en.sahih",{signal:controller.signal})
   .then(r=>r.ok?r.json():Promise.reject(new Error("Verse unavailable")))
   .then(data=>{if(live&&typeof data?.data?.text==="string"&&data.data.text.trim())setInspiration({key:preferred,text:data.data.text.replace(/<[^>]*>/g,"").slice(0,800)});})
   .catch(()=>{}).finally(()=>{if(live)setInspirationBusy(false);});
  return()=>{live=false;controller.abort();};
 },[preferred]);
 const localMessage=totalRead?{
  headline:"Your journey is taking shape",
  message:"You've logged "+number(totalRead)+" unique verses across "+started+" chapter"+(started===1?"":"s")+". "+(weeklyVisits?"Your last 7 days included "+number(weeklyVisits)+" verse visits. ":"")+"Steady reflection matters more than a perfect streak.",
  nextStep:preferred?"Revisit Qur'an "+preferred+" and reflect on what stands out today.":"Choose one verse to revisit and reflect on today.",
  source:"local" as const
 }:{
  headline:"Every journey begins with one verse",
  message:"Your first recorded verse will begin building a personal reading timeline, chapter map and reminders from the Qur'an.",
  nextStep:"Open the Qur'an reader and log your first verse.",
  source:"local" as const
 };
 const getInsight=async()=>{
  if(insightBusy)return;
  setInsightBusy(true);setInsightError("");
  try{
   const response=await fetch("/api/quran/analytics-insight",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({favoriteVerse:preferred||null})});
   const json=await response.json().catch(()=>({}));
   if(!response.ok||!json||typeof json.headline!=="string"||typeof json.message!=="string")throw Error(typeof json.error==="string"?json.error:"AI overview couldn't load. Your reading statistics are still available.");
   setInsight({headline:json.headline,message:json.message,nextStep:json.nextStep||"",source:json.source==="ai"?"ai":"local"});
   if(json.source!=="ai"&&typeof json.notice==="string")setInsightError(json.notice);
  }catch(error){setInsightError(error instanceof Error?error.message:"AI summary unavailable. Try again.");}
  finally{setInsightBusy(false);}
 };
 return <div className={styles.dashboard}>
  <section className={styles.hero}>
   <div className={styles.heroTop}><span className={styles.eyebrow}><span className={styles.liveDot}/> QUR'AN INTELLIGENCE · PERSONAL READING DATA</span><span className={styles.synced}>✧ Cloud-synced verse history</span></div>
   <div className={styles.heroStats}>
    <div className={styles.heroMain}><span>Qur'an journey completed</span><strong>{percent(completed)}</strong><small>{number(totalRead)} of {number(TOTAL)} unique verses logged</small><div className={styles.heroProgress}><span style={{width:completed+"%"}}/></div></div>
    <div className={styles.stat}><span>Chapters explored</span><strong>{started}<small> / 114</small></strong><small>{finished} fully logged</small></div>
    <div className={styles.stat}><span>Current reading streak</span><strong>{streak}<small> days</small></strong><small>From saved daily activity</small></div>
    <div className={styles.stat}><span>Last 7 days</span><strong>{number(weeklyVisits)}</strong><small>{lastWeek?weeklyVisits>=lastWeek?"↑ "+Math.round((weeklyVisits-lastWeek)/lastWeek*100)+"% vs prior week":"↓ "+Math.round((lastWeek-weeklyVisits)/lastWeek*100)+"% vs prior week":"Verse visits logged"}</small></div>
   </div>
  </section>
  <section className={styles.market}>
   <div className={styles.marketHeader}>
    <div><span className={styles.eyebrow}>YOUR READING TIMELINE · LIVE HISTORY</span><h3>Qur'an completion over time</h3><p>Follow your saved verses as a real journey. Tap or scrub the chart to inspect each day.</p></div>
    <div className={styles.marketHeaderActions}>
     <span className={styles.marketBadge}>REAL DATA</span>
     <button type="button" className={styles.chartToggle} onClick={()=>setChartExpanded(open=>!open)} aria-controls="quran-reading-progress-chart" aria-expanded={chartExpanded} aria-label={chartExpanded?"Collapse Qur’an completion chart":"Expand Qur’an completion chart"}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={chartExpanded?"M5 15l7-7 7 7":"M5 9l7 7 7-7"}/></svg>{chartExpanded?"Collapse":"Expand"}
     </button>
    </div>
   </div>
   {chartExpanded&&<div id="quran-reading-progress-chart"><QuranAnalyticsChart readings={readings} today={today} loading={loading}/></div>}
  </section>
  <section className={styles.aiCard} aria-label="Reading AI reflection">
   <div className={styles.aiOrb}><InsightGraphic/></div><div className={styles.aiBody}>
    <span className={styles.eyebrow}>{insight?.source==="ai"?"HUDHUD AI · YOUR PERSONAL READING OVERVIEW":"PERSONAL READING INSIGHT · HUDHUD AI AVAILABLE"}</span>
    <h3>{(insight||localMessage).headline}</h3><p>{(insight||localMessage).message}</p>
    <p className={styles.nextStep}>✧ {(insight||localMessage).nextStep}</p>
    <div className={styles.aiFooter}><button type="button" onClick={()=>void getInsight()} disabled={insightBusy||loading}>{insightBusy?"✦ Reflecting on your activity…":insight?"✦ Refresh AI overview":"✦ Generate AI overview"}</button><small>Generated on request · your private reading counts are analyzed only when you tap.</small></div>
    {insightError&&<p className={styles.aiError} role="status">{insightError}</p>}
   </div>
  </section>
  <div className={styles.lowerGrid}>
   <section className={styles.activity}><div className={styles.sectionHead}><div><span className={styles.eyebrow}>YOUR READING RHYTHM</span><h3>Last 14 days</h3></div><span>{number(weeklyVisits)} visits · 7D</span></div>
    <div className={styles.activityGrid} aria-label="Verse visits during the last fourteen calendar days">{weeks.map(date=>{const count=indexed.byDate.get(date)?.size||0;return <div key={date} className={styles.activitySlot} title={labelDate(date)+": "+number(count)+" verses logged"}><b>{count||"·"}</b><div><i style={{height:Math.max(3,Math.round(count/maxVisits*100))+"%"}}/></div><small>{labelDate(date,true)}</small></div>})}</div>
    <p className={styles.muted}>Each bar represents verse visits recorded on that day. The main completion graph counts each distinct verse only once.</p>
   </section>
   <section className={styles.inspiration}><div className={styles.sectionHead}><div><span className={styles.eyebrow}>A VERSE TO REVISIT</span><h3>{saved.includes(preferred||"")?"⭐ From your saved verses":"From your reading history"}</h3></div><span>QUR'AN</span></div>
    {preferred?<>{inspiration?<blockquote>“{inspiration.text}”</blockquote>:<p className={styles.muted}>{inspirationBusy?"Loading verified translation…":"Open this verse to reflect on its meaning."}</p>}
     <div className={styles.verseActions}><Link href={"/elm-tent/quran?verse="+encodeURIComponent(preferred)}>Qur'an {preferred} ↗</Link>{starsReady&&<button type="button" aria-pressed={saved.includes(preferred)} onClick={()=>toggleSaved(preferred)}>{saved.includes(preferred)?"★ Saved":"☆ Save verse"}</button>}</div>
     <small>Translation: Sahih International via AlQuran Cloud. Saved stars on this device.</small></>:<><p className={styles.muted}>Your recent or starred verse will appear here when your reading activity begins.</p><Link className={styles.smallLink} href="/elm-tent/quran">Open the Qur'an ↗</Link></>}
   </section>
  </div>
  <section className={styles.chapters} aria-label="Chapter-by-chapter reading intelligence">
   <div className={styles.sectionHead}><div><span className={styles.eyebrow}>DEEP DIVE · 114 SURAHS</span><h3>Chapter intelligence</h3><p>Tap a chapter to inspect exact verses you've logged, or reopen a verse in Qur'an Studio.</p></div><span>{started} of 114 explored</span></div>
   <div className={styles.chapterFilters}><div role="group" aria-label="Filter chapters">{(["started","all","finished"] as const).map(mode=><button type="button" key={mode} aria-pressed={showChapters===mode} onClick={()=>setShowChapters(mode)}>{mode==="started"?"Read":mode==="finished"?"Completed":"All 114"}</button>)}</div><input value={filter} onChange={event=>setFilter(event.target.value)} placeholder="Find a surah or number…" aria-label="Filter chapters by name or number"/></div>
   <div className={styles.chapterList}>{visibleChapters.length?visibleChapters.map(ch=>{
    const opened=ch.id===selectedChapter,completion=ch.count/ch.total*100;
    return <div className={styles.chapterBlock} key={ch.id}><button type="button" className={styles.chapterRow} aria-expanded={opened} onClick={()=>{setSelectedChapter(opened?null:ch.id);setShowAllVerses(false);}}>
      <span className={styles.chapterNumber}>{String(ch.id).padStart(2,"0")}</span><span className={styles.chapterInfo}><strong>{ch.name}</strong><span><i style={{width:completion+"%"}}/></span></span><span className={styles.chapterCount}><b>{number(ch.count)} <small>/ {ch.total}</small></b><small>{percent(completion)} · {ch.count===0?"Not started":completion===100?"Complete":"In progress"}</small></span><span className={styles.chevron}>{opened?"⌃":"⌄"}</span>
     </button>{opened&&<div className={styles.chapterOpen}>
      <p>{ch.count?formatReadVerses(ch.keys):"No verse history in this chapter yet."} {ch.count?"· Tap the exact verse numbers below.":""}</p>
      <div className={styles.verseGrid}>{(showAllVerses?ch.keys:ch.keys.slice(0,24)).map(key=><div className={styles.verseChip} key={key}><Link href={"/elm-tent/quran?verse="+encodeURIComponent(key)} aria-label={"Open Qur'an verse "+key}>{key}</Link><button type="button" aria-label={saved.includes(key)?"Remove "+key+" from saved verses":"Save "+key} aria-pressed={saved.includes(key)} onClick={()=>toggleSaved(key)}>{saved.includes(key)?"★":"☆"}</button></div>)}</div>
      {ch.keys.length>24&&<button className={styles.moreVerses} type="button" onClick={()=>setShowAllVerses(v=>!v)}>{showAllVerses?"Show fewer verses":"Show all "+number(ch.keys.length)+" read verses"}</button>}
      <div className={styles.chapterFoot}><span>Unique logged verses: {number(ch.count)} · Remaining: {number(ch.total-ch.count)}</span><Link href={"/elm-tent/quran?chapter="+ch.id}>Open Surah ↗</Link></div>
     </div>}</div>;
   }):<div className={styles.empty}>No chapters match this view. Select “All 114” or try another search.</div>}</div>
   <p className={styles.muted}>Chapter totals are based on validated unique verse keys, not time spent. ⭐ Stars save locally to this device for now; reading activity remains synchronized across devices.</p>
  </section>
 </div>;
}
export default function QuranIntelligenceDashboard(props:{readings:QuranReading[];loading:boolean;userId?:string}){return <Confidence {...props}/>;}
