"use client";
import {useCallback,useEffect,useMemo,useRef,useState,type CSSProperties} from "react";
import Link from "next/link";
import "./quran-magazine.css";
import {loadQuranChapter} from "../lib/quran-verses";
import {createClient} from "../../utils/supabase/client";
import QuranRecitationStudio from "../components/QuranRecitationStudio";
import {MAX_QURAN_ZOOM, MIN_QURAN_ZOOM, useQuranTextZoom} from "../elm-tent/quran/useQuranTextZoom";
type Chapter={id:number;name_simple:string;name_arabic:string;verses_count:number;revelation_order?:number;translated_name?:{name:string}};
type Verse={verse_key:string;arabic:string;english?:string};
const API="https://api.quran.com/api/v4";
export default function QuranMagazine(){
 const [chapters,setChapters]=useState<Chapter[]>([]),[search,setSearch]=useState(""),[tab,setTab]=useState<"compiled"|"revealed"|"tafsir">("compiled");
 const [selected,setSelected]=useState<number|null>(null),[verses,setVerses]=useState<Verse[]>([]),[loading,setLoading]=useState(false);
 const [renderLimit,setRenderLimit]=useState(45);
 const [bookmarks,setBookmarks]=useState<string[]>([]);
 const [bookmarkScope,setBookmarkScope]=useState("");
 const [verseNotice,setVerseNotice]=useState("");
 const [playingVerse,setPlayingVerse]=useState<string|null>(null);
 const [audioPaused,setAudioPaused]=useState(false);
 const audioRef=useRef<HTMLAudioElement|null>(null);
 const audioKey=useRef<string|null>(null);
 const audioAttempt=useRef(0);
 const noticeTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const announce=(message:string)=>{setVerseNotice(message);if(noticeTimer.current)clearTimeout(noticeTimer.current);noticeTimer.current=setTimeout(()=>setVerseNotice(""),2300)};
 useEffect(()=>()=>{if(noticeTimer.current)clearTimeout(noticeTimer.current)},[]);
 const stopPlayback=useCallback(()=>{audioAttempt.current++;audioKey.current=null;const audio=audioRef.current;if(audio){audio.pause();audio.removeAttribute("src");audio.load()}setPlayingVerse(null);setAudioPaused(false)},[]);
 useEffect(()=>{window.addEventListener("1muslim:quran-recitation-studio",stopPlayback);return()=>window.removeEventListener("1muslim:quran-recitation-studio",stopPlayback)},[stopPlayback]);
 useEffect(()=>{const audio=audioRef.current;return()=>{audioAttempt.current++;audioKey.current=null;if(audio){audio.pause();audio.removeAttribute("src");audio.load()}}},[selected]);
 useEffect(()=>{setPlayingVerse(null);setAudioPaused(false);setShowScrollProgress(false);if(progressHideTimer.current)clearTimeout(progressHideTimer.current)},[selected]);
 const playVerse=(verse:Verse)=>{
  const audio=audioRef.current;if(!audio)return;
  if(audioKey.current===verse.verse_key&&!audio.paused){audioAttempt.current++;audio.pause();setAudioPaused(true);return}
  const [surah,ayah]=verse.verse_key.split(":").map(Number);
  if(!Number.isInteger(surah)||surah<1||surah>114||!Number.isInteger(ayah)||ayah<1||ayah>286)return;
  const attempt=++audioAttempt.current;
  if(audioKey.current!==verse.verse_key){
   audioKey.current=verse.verse_key;
   audio.src="https://everyayah.com/data/Alafasy_128kbps/"+String(surah).padStart(3,"0")+String(ayah).padStart(3,"0")+".mp3";
  }
  setPlayingVerse(verse.verse_key);setAudioPaused(false);
  void audio.play().catch(()=>{if(attempt===audioAttempt.current){setAudioPaused(true);announce("Recitation could not play. Tap to try again.")}});
 };
 const continueRecitation=()=>{
  const index=verses.findIndex(v=>v.verse_key===audioKey.current);
  if(index<0||index+1>=verses.length){stopPlayback();return}
  const next=verses[index+1];setRenderLimit(n=>Math.max(n,Math.min(verses.length,index+13)));playVerse(next);
 };
 const copyVerse=async(verse:Verse)=>{
  const text=verse.verse_key+"\n"+verse.arabic+(verse.english?"\n"+verse.english:"");
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);announce("Verse "+verse.verse_key+" copied");return}}catch{}
  const field=document.createElement("textarea");field.value=text;field.readOnly=true;field.style.cssText="position:fixed;top:0;left:0;opacity:0;pointer-events:none";document.body.appendChild(field);
  try{field.focus({preventScroll:true});field.select();field.setSelectionRange(0,text.length);if(!document.execCommand("copy"))throw Error("Copy failed");announce("Verse "+verse.verse_key+" copied")}catch{announce("Copy unavailable. Select the verse text to copy.")}finally{field.remove()}
 };
 const [readerTheme,setReaderTheme]=useState<"day"|"night">("night");
 const [showScrollProgress,setShowScrollProgress]=useState(false);
 const progressHideTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{try{if(localStorage.getItem("1muslim:quran-reader-theme")==="day")setReaderTheme("day")}catch{}},[]);
 useEffect(()=>()=>{if(progressHideTimer.current)clearTimeout(progressHideTimer.current)},[]);
 const toggleReaderTheme=()=>setReaderTheme(previous=>{const next=previous==="day"?"night":"day";try{localStorage.setItem("1muslim:quran-reader-theme",next)}catch{}return next});
 const [visited,setVisited]=useState<string[]>([]);
 const [readingEvents,setReadingEvents]=useState<{verse_key:string;read_on:string}[]>([]);
 const [readingUser,setReadingUser]=useState<string|null>(null);
 const [bookmarkIdentity,setBookmarkIdentity]=useState<string|null>(null);
 useEffect(()=>{const db=createClient();const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>setBookmarkIdentity(session?.user.id||"device"));return()=>subscription.unsubscribe()},[]);
 const bookmarkKey=bookmarkIdentity?"1muslim:quran-bookmarks:"+bookmarkIdentity:"";
 useEffect(()=>{let saved:string[]=[];try{const value=JSON.parse((bookmarkKey&&localStorage.getItem(bookmarkKey))||"[]");if(Array.isArray(value))saved=value.filter((v:unknown):v is string=>typeof v==="string"&&/^\d{1,3}:\d{1,3}$/.test(v))}catch{}setBookmarks(saved);setBookmarkScope(bookmarkKey)},[bookmarkKey]);
 const toggleBookmark=(verse:Verse)=>{
  if(!bookmarkKey||bookmarkScope!==bookmarkKey){announce("Bookmarks are loading. Tap again shortly.");return}
  const key=verse.verse_key;const current=bookmarkScope===bookmarkKey?bookmarks:[];
  const saved=current.includes(key),next=saved?current.filter(v=>v!==key):[...current,key];
  try{localStorage.setItem(bookmarkKey,JSON.stringify(next));setBookmarks(next);setBookmarkScope(bookmarkKey);announce(saved?"Bookmark removed":"Verse "+key+" bookmarked")}catch{announce("Bookmark could not be saved on this device.")}
 };
 const [activityStatus,setActivityStatus]=useState("");
 const todayKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
 const [resetScope,setResetScope]=useState<"history"|"progress"|"both">("both");
 const [analyticsView,setAnalyticsView]=useState<"daily"|"calendar"|"cumulative">("daily");
 const [progressOpen,setProgressOpen]=useState(false),[resetConfirm,setResetConfirm]=useState(false);
 const [progressMetric,setProgressMetric]=useState<"verses"|"chapters">("chapters");
 useEffect(()=>{try{if(localStorage.getItem("1muslim:quran-progress-metric")==="verses")setProgressMetric("verses")}catch{}},[]);
 const chooseMetric=(metric:"verses"|"chapters")=>{setProgressMetric(metric);try{localStorage.setItem("1muslim:quran-progress-metric",metric)}catch{}};
 const chapterVisitCounts=useMemo(()=>{const counts=new Map<number,number>();for(const key of visited){const [chapter,verse]=key.split(":").map(Number);if(chapter>=1&&chapter<=114&&verse>=1)counts.set(chapter,(counts.get(chapter)||0)+1)}return counts},[visited]);
 const completedChapters=chapters.filter(c=>(chapterVisitCounts.get(c.id)||0)>=c.verses_count).length;
 const progressNumber=progressMetric==="verses"?visited.length:completedChapters;
 const progressTotal=progressMetric==="verses"?6236:114;
 const resetReadingProgress=async()=>{
  if(resetScope!=="history"){try{localStorage.removeItem("1muslim:quran-library-visited")}catch{}setVisited([])}
  if(resetScope!=="progress"){
   try{localStorage.removeItem("1muslim:quran-reading-events")}catch{}setReadingEvents([]);
   if(readingUser){const {error}=await createClient().from("quran_reading_events").delete().eq("user_id",readingUser);if(error){setActivityStatus("Could not clear cloud history: "+error.message);return}}
  }
  setResetConfirm(false);setProgressOpen(false);
 };
 const dailyCounts=useMemo(()=>{const byDay=new Map<string,Set<string>>();for(const e of readingEvents){if(!byDay.has(e.read_on))byDay.set(e.read_on,new Set());byDay.get(e.read_on)?.add(e.verse_key)}return new Map([...byDay].map(([date,keys])=>[date,keys.size]))},[readingEvents]);
 const dayKeys=useMemo(()=>Array.from({length:180},(_,i)=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-(179-i));return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}),[]);
 const dailySeries=dayKeys.map(date=>({date,count:dailyCounts.get(date)||0}));
 const todayCount=dailyCounts.get(todayKey())||0;
 const yesterdayDate=dayKeys[dayKeys.length-2],yesterdayCount=dailyCounts.get(yesterdayDate)||0;
 const weekCount=dailySeries.slice(-7).reduce((n,d)=>n+d.count,0);
 const monthCount=dailySeries.filter(d=>d.date.slice(0,7)===todayKey().slice(0,7)).reduce((n,d)=>n+d.count,0);
 const activeDays=dailySeries.filter(d=>d.count>0).length;
 const dailyAverage=activeDays?Math.round(dailySeries.reduce((n,d)=>n+d.count,0)/activeDays*10)/10:0;
 const bestDay=dailySeries.reduce((a,b)=>b.count>a.count?b:a,{date:"",count:0});
 const streaks=(()=>{let longest=0,run=0;for(const d of dailySeries){run=d.count?run+1:0;longest=Math.max(longest,run)}let current=0;for(let i=dailySeries.length-1;i>=0;i--){if(i===dailySeries.length-1&&!dailySeries[i].count)continue;if(!dailySeries[i].count)break;current++}return {current,longest}})();
 const mostRead=([...chapterVisitCounts.entries()].sort((a,b)=>b[1]-a[1])[0]||null);
 const maxDaily=Math.max(1,...dailySeries.map(d=>d.count));

 const progressSummary=(context:string)=>progressMetric==="verses"?context+" · "+visited.length.toLocaleString()+"/6,236 verses visited":context+" · "+completedChapters+"/114 chapters completed";

 useEffect(()=>{try{const value=JSON.parse(localStorage.getItem("1muslim:quran-library-visited")||"[]");if(Array.isArray(value))setVisited(value.filter((v:unknown)=>typeof v==="string"&&/^\\d{1,3}:\\d{1,3}$/.test(v as string)))}catch{}},[]);
 useEffect(()=>{try{const stored=JSON.parse(localStorage.getItem("1muslim:quran-reading-events")||"[]");if(Array.isArray(stored))setReadingEvents(stored.filter((v:unknown)=>!!v&&typeof v==="object"&&typeof (v as {verse_key?:unknown}).verse_key==="string"&&typeof (v as {read_on?:unknown}).read_on==="string"))}catch{};let active=true;const db=createClient();db.auth.getUser().then(async({data})=>{const user=data.user;if(!active||!user)return;setReadingUser(user.id);const {data:rows,error}=await db.from("quran_reading_events").select("verse_key,read_on").eq("user_id",user.id).order("read_on",{ascending:false}).limit(10000);if(!active)return;if(error){setActivityStatus("Cloud activity unavailable until the reading-events migration is applied.");return}if(rows){setReadingEvents(prev=>{const combined=[...new Map([...prev,...rows].map(e=>[e.verse_key+"|"+e.read_on,e])).values()];try{localStorage.setItem("1muslim:quran-reading-events",JSON.stringify(combined))}catch{}return combined});setVisited(prev=>{const all=[...new Set([...prev,...rows.map(r=>r.verse_key)])];try{localStorage.setItem("1muslim:quran-library-visited",JSON.stringify(all))}catch{}return all})}});return()=>{active=false}},[]);
 const logReading=(keys:string[])=>{const date=todayKey();setReadingEvents(prev=>{const known=new Set(prev.map(e=>e.verse_key+"|"+e.read_on));const added=keys.filter(k=>!known.has(k+"|"+date));if(!added.length)return prev;const updated=[...prev,...added.map(verse_key=>({verse_key,read_on:date}))];try{localStorage.setItem("1muslim:quran-reading-events",JSON.stringify(updated))}catch{}return updated});if(readingUser){const db=createClient();void db.from("quran_reading_events").upsert(keys.map(verse_key=>({user_id:readingUser,verse_key,read_on:date})),{onConflict:"user_id,verse_key,read_on",ignoreDuplicates:true}).then(({error})=>{if(error)setActivityStatus("Cloud sync pending; activity is saved on this device.")})}};
 useEffect(()=>{if(selected===null||!verses.length)return;const root=reader.current;if(!root)return;const observer=new IntersectionObserver(entries=>{const already=new Set<string>();const newly=entries.filter(e=>e.isIntersecting&&e.intersectionRatio>=.55).map(e=>e.target.getAttribute("data-verse")).filter((v):v is string=>!!v&&!already.has(v)&&!!already.add(v));if(!newly.length)return;logReading(newly);setVisited(previous=>{const combined=[...new Set([...previous,...newly])];if(combined.length===previous.length)return previous;try{localStorage.setItem("1muslim:quran-library-visited",JSON.stringify(combined))}catch{}return combined})},{root,threshold:[.55]});root.querySelectorAll("[data-verse]").forEach(node=>observer.observe(node));return()=>observer.disconnect()},[selected,verses,readingUser,renderLimit]);
 const chapterListRef=useRef<HTMLDivElement|null>(null);
 const browseAtRef=useRef<HTMLSpanElement|null>(null);
 const lastVerse=bookmarkKey&&bookmarkScope===bookmarkKey?bookmarks[bookmarks.length-1]||"":"";
 const [englishFirst,setEnglishFirst]=useState(false),[showEnglish,setShowEnglish]=useState(true),[floating,setFloating]=useState(false);
 const reader=useRef<HTMLDivElement>(null),settle=useRef<ReturnType<typeof setTimeout>|null>(null),land=useRef<ReturnType<typeof setTimeout>|null>(null);
 const pendingLegacyVerse=useRef<string|null>(null);
 useEffect(()=>{let alive=true;fetch(API+"/chapters?language=en").then(r=>r.json()).then(d=>{if(alive)setChapters(d.chapters||[])}).catch(()=>{});return()=>{alive=false}},[]);
 useEffect(()=>{
  if(selected!==null)return;
  const list=chapterListRef.current;
  if(!list)return;
  let frame=0;
  let lastY=window.scrollY;
  let lastTime=performance.now();
  let settleTimer:ReturnType<typeof setTimeout>|null=null;
  let focused:HTMLElement|null=null;
  // One hit-test per animation frame, not 114 bounding-box reads/writes on
  // every scroll. Native iOS momentum scrolling keeps priority at any speed.
  const updateFocus=()=>{
   const listRect=list.getBoundingClientRect();
   const y=Math.min(window.innerHeight*.48,window.innerHeight-110);
   if(listRect.top>y||listRect.bottom<y)return;
   const row=document.elementFromPoint(window.innerWidth/2,y)?.closest<HTMLElement>(".qm-chapter")||null;
   if(!row||!list.contains(row)||row===focused)return;
   if(focused)focused.removeAttribute("data-focus");
   row.setAttribute("data-focus","true");
   focused=row;
   if(browseAtRef.current)browseAtRef.current.textContent="SURAH "+(row.dataset.chapter||"");
  };
  const update=()=>{
   frame=0;
   const y=window.scrollY,now=performance.now();
   const velocity=Math.abs(y-lastY)/Math.max(16,now-lastTime);
   list.dataset.scrollState=velocity>1.35?"fast":"moving";
   lastY=y;lastTime=now;
   updateFocus();
  };
  const onMove=()=>{
   if(!frame)frame=window.requestAnimationFrame(update);
   if(settleTimer)clearTimeout(settleTimer);
   settleTimer=setTimeout(()=>{list.dataset.scrollState="settled";updateFocus()},140);
  };
  list.dataset.scrollState="settled";
  updateFocus();
  window.addEventListener("scroll",onMove,{passive:true});
  window.addEventListener("resize",onMove,{passive:true});
  return()=>{
   window.removeEventListener("scroll",onMove);
   window.removeEventListener("resize",onMove);
   if(frame)cancelAnimationFrame(frame);
   if(settleTimer)clearTimeout(settleTimer);
   if(focused)focused.removeAttribute("data-focus");
  };
 },[selected,chapters.length,tab,search]);
 useEffect(()=>{if(selected===null)return;let alive=true;const controller=new AbortController();setLoading(true);setVerses([]);
 loadQuranChapter(selected,controller.signal,chapters.find(c=>c.id===selected)?.verses_count).then(rows=>{if(alive)setVerses(rows)}).catch(()=>{if(alive)setVerses([])}).finally(()=>{if(alive)setLoading(false)});
 return()=>{alive=false;controller.abort()};
 },[selected,chapters]);
 const open=(id:number,verse?:number)=>{
  setRenderLimit(verse?Math.max(45,verse+12):45);
  pendingLegacyVerse.current=verse?id+":"+verse:null;
  stopPlayback();setSelected(id);setFloating(false);
  try{localStorage.setItem("1muslim:quran-magazine-chapter",String(id))}catch{}
  window.scrollTo({top:0,behavior:"instant"});
 };
 // Every old Studio link now opens the same verse in the supported Qur'an Reader.
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const candidate=params.get("verse")||(params.get("surah")&&params.get("ayah")?params.get("surah")+":"+params.get("ayah"):"");
  const matched=/^([1-9]|[1-9][0-9]|1(?:0[0-9]|1[0-4])):([1-9][0-9]{0,2})$/.exec(candidate);
  if(matched){open(Number(matched[1]),Number(matched[2]));return;}
  const chapter=Number(params.get("chapter")||params.get("surah")||"");
  if(Number.isInteger(chapter)&&chapter>=1&&chapter<=114)open(chapter);
 },[]);
 useEffect(()=>{
  const target=pendingLegacyVerse.current;
  if(!target||selected===null||loading||!verses.length||!reader.current)return;
  const [chapterNumber,ayahNumber]=target.split(":").map(Number);
  if(selected!==chapterNumber)return;
  const index=verses.findIndex(v=>v.verse_key===target);
  if(index<0){pendingLegacyVerse.current=null;return;}
  if(index>=renderLimit){setRenderLimit(index+12);return;}
  const frame=requestAnimationFrame(()=>{
   const root=reader.current;
   const element=document.getElementById("ayah-"+chapterNumber+"-"+ayahNumber);
   if(!root||!element)return;
   const top=element.getBoundingClientRect().top-root.getBoundingClientRect().top+root.scrollTop-12;
   root.scrollTo({top:Math.max(0,top),behavior:"instant"});
   pendingLegacyVerse.current=null;
  });
  return()=>cancelAnimationFrame(frame);
 },[selected,verses,loading,renderLimit]);

 const textZoom=useQuranTextZoom();
 const swipeStart=useRef<{x:number;y:number;time:number}|null>(null);
 const onReaderTouchStart=(e:React.TouchEvent)=>{if(e.touches.length!==1){swipeStart.current=null;return}const t=e.touches[0];swipeStart.current={x:t.clientX,y:t.clientY,time:Date.now()}};
 const onReaderTouchEnd=(e:React.TouchEvent)=>{const start=swipeStart.current;swipeStart.current=null;if(!start||e.changedTouches.length!==1)return;const t=e.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;if(dx>90&&Math.abs(dx)>Math.abs(dy)*1.5&&Date.now()-start.time<900){stopPlayback();setSelected(null);setFloating(false);window.scrollTo({top:0,behavior:"smooth"})}};
 const chapter=chapters.find(c=>c.id===selected);
 const ordered=useMemo(()=>{const s=search.trim().toLowerCase();const verseQuery=s.match(/^(\d{1,3}):(\d{1,3})$/);let list=chapters.filter(c=>!s||(verseQuery?c.id===Number(verseQuery[1]):false)||String(c.id)===s||c.name_simple.toLowerCase().includes(s)||c.name_arabic.includes(s)||(c.translated_name?.name||"").toLowerCase().includes(s));if(tab==="revealed")list=[...list].sort((a,b)=>(a.revelation_order||a.id)-(b.revelation_order||b.id));return list},[chapters,search,tab]);
 const onScroll=()=>{setShowScrollProgress(true);if(progressHideTimer.current)clearTimeout(progressHideTimer.current);progressHideTimer.current=setTimeout(()=>setShowScrollProgress(false),1000);const el=reader.current;if(el&&el.scrollHeight-el.scrollTop-el.clientHeight<Math.max(1100,el.clientHeight*1.5))setRenderLimit(n=>Math.min(verses.length,n+45));setFloating(false);if(settle.current)clearTimeout(settle.current);if(land.current)clearTimeout(land.current);settle.current=setTimeout(()=>{setFloating(true)},100)};
 useEffect(()=>{if(selected===null)return;const el=reader.current;if(!el)return;const t=setTimeout(()=>setFloating(true),100);return()=>{clearTimeout(t);if(settle.current)clearTimeout(settle.current);if(land.current)clearTimeout(land.current)}},[selected,verses.length]);
 return <main className={"qm-page "+(readerTheme==="day"?"qm-day":"qm-night")}><header className="qm-top"><Link href="/" aria-label="Home">← 1Muslim</Link><span>QUR’AN</span><Link href="/elm-tent">Arabic lessons ↗</Link></header>
 {selected===null?<><section className="qm-hero"><div className="qm-hero-eyebrow">1MUSLIM <span aria-hidden="true">✦</span> QUR’AN LIBRARY</div><div className="qm-bismillah" lang="ar" dir="rtl">بِسْمِ <strong className="qm-allah">اللَّهِ</strong> الرَّحْمَٰنِ الرَّحِيمِ</div><h1>THE QUR’AN</h1><p>Words of <strong className="qm-hero-allah-en">Allah</strong> · 114 surahs · A lifetime of reflection</p><label className="qm-search"><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search chapters or verse references (e.g. 2:255)" aria-label="Search the Qur’an" onKeyDown={e=>{if(e.key==="Enter"){const match=search.trim().match(/^(\d{1,3}):(\d{1,3})$/);if(match){const id=Number(match[1]);if(id>=1&&id<=114)open(id,Number(match[2]))}}}}/></label><div className="qmRecitalHomeLinks" role="group" aria-label="Recitation actions">
  <button type="button" onClick={()=>window.dispatchEvent(new CustomEvent("1muslim:quran-recitation-studio",{detail:{chapter:Math.max(1,Number(lastVerse?.split(":")[0])||1)}}))} aria-label="Open audio and Live recitation options"><span aria-hidden="true">◉</span> Record a recitation</button>
  <Link href="/quran-recitals">Listen to the Ummah <span aria-hidden="true">↗</span></Link>
  </div>{lastVerse&&<button className="qm-continue" onClick={()=>{const [id,verse]=lastVerse.split(":").map(Number);if(id>=1&&id<=114)open(id,verse)}}><span className="qm-continue-icon">↗</span><span><small>CONTINUE READING</small><strong>{chapters.find(c=>c.id===Number(lastVerse.split(":")[0]))?.name_simple||"Qur’an"} · Verse {lastVerse.split(":")[1]}</strong></span><span className="qm-continue-arrow">→</span></button>}</section>
 <button type="button" className="qm-progress qm-progress-action" aria-label="Open Qur’an reading progress analytics" aria-haspopup="dialog" onClick={()=>setProgressOpen(true)}><div className="qm-progress-label"><span>{progressSummary("Entire Qur’an")}</span><strong>{Math.round(progressNumber/progressTotal*100)}%</strong></div><div className="qm-progress-track"><span style={{width:(progressNumber/progressTotal*100)+"%"}}/></div></button>
 {progressOpen&&<div className="qm-analytics-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget){setProgressOpen(false);setResetConfirm(false)}}}><section role="dialog" aria-modal="true" aria-labelledby="qm-analytics-title" className="qm-analytics-dialog" onKeyDown={e=>{if(e.key==="Escape"){setProgressOpen(false);setResetConfirm(false)}}}>
 <header className="qm-analytics-header"><div><small>YOUR READING JOURNEY</small><h2 id="qm-analytics-title">Qur’an Analytics</h2></div><button type="button" className="qm-analytics-close" aria-label="Close analytics" onClick={()=>{setProgressOpen(false);setResetConfirm(false)}}>×</button></header>
 <div className="qm-analytics-stats"><div><strong>{visited.length.toLocaleString()}</strong><span>Verses visited</span></div><div><strong>{chapterVisitCounts.size}</strong><span>Chapters started</span></div><div><strong>{completedChapters}</strong><span>Chapters completed</span></div></div>
 <div className="qm-analytics-overall"><span>Entire Qur’an</span><strong>{Math.round(visited.length/6236*100)}%</strong><div className="qm-progress-track"><span style={{width:(visited.length/6236*100)+"%"}}/></div></div>
 <fieldset className="qm-analytics-setting"><legend>Homepage progress metric</legend><div><label><input type="radio" name="quran-progress-metric" checked={progressMetric==="verses"} onChange={()=>chooseMetric("verses")}/> Verses visited</label><label><input type="radio" name="quran-progress-metric" checked={progressMetric==="chapters"} onChange={()=>chooseMetric("chapters")}/> Chapters completed</label></div></fieldset>
 <h3>Reading activity · last 180 days</h3>
 <div className="qm-analytics-stats"><div><strong>{todayCount}</strong><span>Today</span></div><div><strong>{yesterdayCount}</strong><span>Yesterday</span></div><div><strong>{weekCount}</strong><span>Last 7 days</span></div><div><strong>{monthCount}</strong><span>This month</span></div><div><strong>{dailyAverage}</strong><span>Daily active average</span></div><div><strong>{streaks.current}d</strong><span>Current streak</span></div><div><strong>{streaks.longest}d</strong><span>Longest streak</span></div><div><strong>{bestDay.count}</strong><span>Best day</span></div><div><strong>{mostRead?mostRead[0]:"—"}</strong><span>Most visited surah #</span></div></div>
 <div className="qm-analytics-chart-tabs"><button type="button" aria-pressed={analyticsView==="daily"} onClick={()=>setAnalyticsView("daily")}>Daily bars</button><button type="button" aria-pressed={analyticsView==="calendar"} onClick={()=>setAnalyticsView("calendar")}>Calendar</button><button type="button" aria-pressed={analyticsView==="cumulative"} onClick={()=>setAnalyticsView("cumulative")}>Cumulative</button></div>
 {analyticsView==="daily"&&<div className="qm-analytics-bars" aria-label="Verses visited each day in the last 30 days">{dailySeries.slice(-30).map(d=><div key={d.date} title={d.date+": "+d.count+" verses"} style={{height:Math.max(3,d.count/maxDaily*100)+"%"}}/>)}</div>}
 {analyticsView==="calendar"&&<div className="qm-analytics-heatmap" aria-label="180 day reading calendar">{dailySeries.map(d=><span key={d.date} title={d.date+": "+d.count+" verses"} style={{opacity:d.count?Math.max(.25,d.count/maxDaily):.08}}/>)}</div>}
 {analyticsView==="cumulative"&&<div className="qm-analytics-bars" aria-label="Cumulative daily verse visits">{(()=>{let total=0;const points=dailySeries.slice(-30).map(d=>({date:d.date,count:total+=d.count}));const maximum=Math.max(1,total);return points.map(d=><div key={d.date} title={d.date+": "+d.count+" cumulative visits"} style={{height:Math.max(3,d.count/maximum*100)+"%"}}/>)})()}</div>}
 <p className="qm-analytics-note">Daily counts are unique verses visited per day, not verified reading time. Listening is not tracked yet. History begins when this feature is enabled.</p>
 {activityStatus&&<p role="status" className="qm-analytics-note">{activityStatus}</p>}
 <h3>Chapter breakdown</h3><div className="qm-analytics-chapters">{chapters.length?chapters.map(c=>{const count=chapterVisitCounts.get(c.id)||0;const pct=Math.min(100,Math.round(count/c.verses_count*100));return <div className="qm-analytics-chapter" key={c.id}><div><span>{c.id}. {c.name_simple}</span><span>{count}/{c.verses_count} · {pct}%</span></div><div className="qm-progress-track"><span style={{width:pct+"%"}}/></div></div>}):<p>Chapter details are loading…</p>}</div>
 <footer className="qm-analytics-footer">{!resetConfirm?<button type="button" className="qm-analytics-reset" onClick={()=>setResetConfirm(true)} aria-label="Reset reading progress">↺ <span>Reset progress</span></button>:<div className="qm-analytics-confirm" role="group" aria-label="Confirm progress reset"><strong>Are you sure? Choose what to clear. This cannot be undone.</strong><select aria-label="Reset scope" value={resetScope} onChange={e=>setResetScope(e.target.value as "history"|"progress"|"both")}><option value="history">Daily activity history</option><option value="progress">Completion progress</option><option value="both">Both history and progress</option></select><div><button type="button" onClick={()=>setResetConfirm(false)}>Cancel</button><button type="button" className="qm-analytics-danger" onClick={()=>void resetReadingProgress()}>Yes, reset</button></div></div>}</footer>
 <p className="qm-analytics-note">Reading history is saved in this browser.</p>
 </section></div>}
 <nav className="qm-tabs" aria-label="Qur’an order"><button className={tab==="compiled"?"active":""} onClick={()=>setTab("compiled")}>Compiled</button><button className={tab==="revealed"?"active":""} onClick={()=>setTab("revealed")}>Revealed</button><button className={tab==="tafsir"?"active":""} onClick={()=>setTab("tafsir")}>Tafsir</button></nav>
 <div className="qm-section"><div className="qm-heading"><div className="qm-heading-label"><span>{tab==="revealed"?"REVELATION ORDER":tab==="tafsir"?"EXPLORE TAFSIR":"THE 114 CHAPTERS"}</span><small ref={browseAtRef} aria-live="off">{ordered.length} SURAHS</small></div><label className="qm-jump"><span>JUMP TO</span><select aria-label="Jump to a Surah" defaultValue="" onChange={e=>{const id=Number(e.currentTarget.value);if(id>=1&&id<=114){document.getElementById("qm-surah-"+id)?.scrollIntoView({behavior:"auto",block:"center"});e.currentTarget.value=""}}}><option value="">Surah ↗</option>{ordered.map(c=><option key={c.id} value={c.id}>{c.id}. {c.name_simple}</option>)}</select></label></div>
 <div className="qm-list" ref={chapterListRef}>{ordered.map(c=><button id={"qm-surah-"+c.id} data-chapter={c.id} className="qm-chapter" key={c.id} onClick={()=>open(c.id,c.id===Number(lastVerse.split(":")[0])?Number(lastVerse.split(":")[1]):undefined)}>{c.id===Number(lastVerse.split(":")[0])&&<span className="qm-last-read-dot" title="Last read chapter" aria-label="Last read chapter"/>}<span className="qm-number"><span>{c.id}</span></span><span className="qm-name"><strong>{c.name_simple}</strong><small>{c.translated_name?.name||"Surah"}</small></span><span className="qm-arabic"><strong lang="ar">{c.name_arabic}</strong><small>{c.verses_count} Ayahs</small></span><span className={"qm-arrow"+((chapterVisitCounts.get(c.id)||0)>=c.verses_count?" qm-arrow-complete":"")} aria-label={(chapterVisitCounts.get(c.id)||0)>=c.verses_count?"Chapter completed":"Open chapter"}>↗</span></button>)}</div></div></>:
 <><div className="qm-readerbar"><button onClick={()=>{stopPlayback();setSelected(null);setFloating(false)}}>← Chapters</button><strong>{chapter?.name_simple||"Surah "+selected}</strong>{showEnglish&&<button onClick={()=>setEnglishFirst(v=>!v)} title="Choose which language appears first" aria-label={englishFirst?"English first, switch to Arabic first":"Arabic first, switch to English first"} aria-pressed={englishFirst}>{englishFirst?"EN / ARB":"ARB / EN"}</button>}<button onClick={()=>setShowEnglish(v=>!v)}>{showEnglish?"EN On":"EN Off"}</button><button type="button" onClick={toggleReaderTheme} aria-label={readerTheme==="day"?"Switch to night mode":"Switch to day mode"} aria-pressed={readerTheme==="day"}>{readerTheme==="day"?"☾ Night":"☀ Day"}</button>
<button type="button" className="qmReciteLaunch" title="Record a surah or recite Live" aria-label="Record a surah or recite Live" onClick={()=>window.dispatchEvent(new CustomEvent("1muslim:quran-recitation-studio",{detail:{chapter:selected||1}}))}>
  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></svg><span>Recite</span></button></div>
 <div className={"qm-progress qm-progress-chapter qm-scroll-progress"+(showScrollProgress?" qm-scroll-progress-visible":"")} aria-hidden={!showScrollProgress}><div className="qm-progress-label"><span>{chapter?.name_simple||"Surah"} · {visited.filter(key=>key.startsWith(selected+":")).length}/{chapter?.verses_count||verses.length} verses visited</span><strong>{Math.round(visited.filter(key=>key.startsWith(selected+":")).length/(chapter?.verses_count||verses.length||1)*100)}%</strong></div><div className="qm-progress-track"><span style={{width:(visited.filter(key=>key.startsWith(selected+":")).length/(chapter?.verses_count||verses.length||1)*100)+"%"}}/></div><div className="qm-progress-label qm-progress-sub"><span>Entire Qur’an · {visited.length.toLocaleString()}/6,236 verses visited</span><strong>{Math.round(visited.length/6236*100)}%</strong></div><div className="qm-progress-track"><span style={{width:(visited.length/6236*100)+"%"}}/></div></div>
 <div className="qm-reader" ref={reader} onScroll={onScroll}
  style={{"--qm-arabic-scale":textZoom.zoom/100} as CSSProperties}
  onTouchStart={event=>{onReaderTouchStart(event);textZoom.startPinch(event)}}
  onTouchMove={textZoom.movePinch}
  onTouchEnd={event=>{textZoom.finishPinch();onReaderTouchEnd(event)}}
  onTouchCancel={()=>{swipeStart.current=null;textZoom.finishPinch()}}><div className="qm-readerintro"><span>CHAPTER {selected} · {chapter?.verses_count||verses.length} VERSES</span><h1>{chapter?.name_simple}</h1><div className="qm-text-zoom">
  <label htmlFor="qm-text-zoom">Arabic text size</label>
  <input id="qm-text-zoom" type="range" min={MIN_QURAN_ZOOM} max={MAX_QURAN_ZOOM}
   value={textZoom.zoom} aria-valuetext={textZoom.zoom+"%"}
   onChange={event=>textZoom.commitZoom(Number(event.currentTarget.value))}/>
  <span aria-hidden="true">{textZoom.zoom}%</span>
 </div><div lang="ar" dir="rtl" className="qm-bismillah">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div></div>
 {loading?<p className="qm-status">Loading the Qur’an…</p>:verses.length===0?<p className="qm-status">This chapter is temporarily unavailable. Please try again.</p>:verses.slice(0,renderLimit).map(v=><article className={"qm-verse"+(floating?" is-floating":"")} key={v.verse_key} data-verse={v.verse_key} id={"ayah-"+v.verse_key.replace(":","-")}><div className="qm-verse-tools"><span>{v.verse_key}</span><button type="button" className="qm-verse-play" onClick={()=>playVerse(v)} aria-label={(playingVerse===v.verse_key&&!audioPaused?"Pause":"Play")+" verse "+v.verse_key} aria-pressed={playingVerse===v.verse_key&&!audioPaused}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">{playingVerse===v.verse_key&&!audioPaused?<><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></>:<path d="M7 4.8v14.4a.8.8 0 0 0 1.2.7l11-7.2a.8.8 0 0 0 0-1.4l-11-7.2a.8.8 0 0 0-1.2.7z"/>}</svg></button><button type="button" className="qm-verse-bookmark" onClick={()=>toggleBookmark(v)} aria-label={(bookmarkScope===bookmarkKey&&bookmarks.includes(v.verse_key)?"Remove bookmark for verse ":"Bookmark verse ")+v.verse_key} aria-pressed={bookmarkScope===bookmarkKey&&bookmarks.includes(v.verse_key)}>{bookmarkScope===bookmarkKey&&bookmarks.includes(v.verse_key)?"★":"☆"}</button><button type="button" onClick={()=>void copyVerse(v)} aria-label={"Copy verse "+v.verse_key}>⧉</button></div><div className={"qm-verse-content"+(englishFirst?" english-first":"")}><p className="qm-verse-arabic" dir="rtl" lang="ar">{v.arabic}</p>{showEnglish&&v.english&&<p className="qm-verse-english">{v.english}</p>}</div></article>)}
 <footer className="qm-site-footer" aria-label="1Quran footer">
  <div className="qm-site-footer-title">1MUSLIM <span aria-hidden="true">✦</span> 1QURAN</div>
  <nav className="qm-site-footer-links" aria-label="Footer navigation"><Link href="/qibla/studio">EDITORIAL STUDIO</Link><Link href="/qibla/command">COMMAND CENTER</Link><Link href="/qibla/newsroom/apply">CONTRIBUTE</Link><Link href="/">1MUSLIM HOME</Link><Link href="/terms">TERMS &amp; CONDITIONS</Link><Link href="/privacy">PRIVACY POLICY</Link><Link href="/data-policy">DATA POLICY</Link></nav>
  <div className="qm-site-footer-copy">© 2026 1Muslim. All rights reserved.</div>
 </footer>
 </div></>}
 {selected===null && <footer className="qm-site-footer" aria-label="1Quran footer">
  <div className="qm-site-footer-title">1MUSLIM <span aria-hidden="true">✦</span> 1QURAN</div>
  <nav className="qm-site-footer-links" aria-label="Footer navigation"><Link href="/qibla/studio">EDITORIAL STUDIO</Link><Link href="/qibla/command">COMMAND CENTER</Link><Link href="/qibla/newsroom/apply">CONTRIBUTE</Link><Link href="/">1MUSLIM HOME</Link><Link href="/terms">TERMS &amp; CONDITIONS</Link><Link href="/privacy">PRIVACY POLICY</Link><Link href="/data-policy">DATA POLICY</Link></nav>
  <div className="qm-site-footer-copy">© 2026 1Muslim. All rights reserved.</div>
 </footer>}
 <audio ref={audioRef} preload="none" onEnded={continueRecitation} onPlay={()=>setAudioPaused(false)} onPause={()=>{if(audioKey.current)setAudioPaused(true)}} onError={()=>{if(audioKey.current){audioKey.current=null;setAudioPaused(true);announce("Recitation unavailable. Tap to retry.")}}}/>
 {verseNotice&&<div className="qm-verse-notice" role="status">{verseNotice}</div>}
 <QuranRecitationStudio chapters={chapters} initialChapter={selected||1}/>
 </main>;
}
