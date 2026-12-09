"use client";
import Link from "next/link";
import {QURAN_VERSE_COUNTS,adjacentHomeQuranVerseKey,parseQuranVerseKey,quranVerseKey} from "../lib/quran-verse-navigation";

export function QuranLibraryIcon(){
 return <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  <path d="M5 19 19 5M7 5h12v12"/>
 </svg>;
}

export function QuranLanguageButton({language,playing,paused,disabled,onClick}:{
 language:"English"|"Arabic";playing:boolean;paused?:boolean;disabled:boolean;onClick:()=>void;
}){
 const action=playing?"Pause":paused?"Resume":"Play";
 return <button type="button" className="hhLanguagePlay" disabled={disabled} onClick={onClick}
  aria-label={action+" "+language+(language==="English"?" narration":" recitation")}>
  <svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor" aria-hidden="true">
   {playing?<path d="M6 4h4v16H6zm8 0h4v16h-4z"/>:<path d="M6 4.6a1.4 1.4 0 0 1 2.1-1.2l12 7.4a1.4 1.4 0 0 1 0 2.4l-12 7.4A1.4 1.4 0 0 1 6 19.4Z"/>}
  </svg>
  <svg viewBox="0 0 14 6" width="14" height="6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 1 4 3 4-3"/></svg>
  <span>{language}</span>
 </button>;
}

export function QuranReturnButton({running,embedded,onReturn}:{running:boolean;embedded:boolean;onReturn:()=>void}){
 const label=embedded?(running?"Back to presentation":"Continue presentation"):"Back to Home";
 return <button type="button" className="hhReturnPresentation" onClick={onReturn}>
  <svg viewBox="0 0 48 48" width={embedded&&!running?52:28} height={embedded&&!running?52:28} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
   <circle cx="24" cy="24" r="21"/>
   {embedded&&!running?<path d="M20 15.5 33 24l-13 8.5Z" strokeLinejoin="round" fill="currentColor"/>:
    <path d="M33 24H15m8-8-8 8 8 8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>}
  </svg>
  <span>{label}</span>
 </button>;
}

// Home's compact version of the existing Profile Qur'an player. The Arabic
// and English remain in their dedicated, synchronized Home reading areas.
export default function HudHudQuranPlayerControls({verseKey,playing,ready,onPlay,onSelect}:{
 verseKey:string;playing:boolean;ready:boolean;onPlay:()=>void;onSelect:(key:string,direction?:1|-1)=>void;
}){
 const ref=parseQuranVerseKey(verseKey);
 if(!ref)return null;
 const previous=adjacentHomeQuranVerseKey(verseKey,-1),next=adjacentHomeQuranVerseKey(verseKey,1);
 return <div className="shcQuranPlayer" role="group" aria-label="Qur’an verse player" onClick={event=>event.stopPropagation()}>
  <button type="button" aria-label="Previous verse" disabled={!previous} onClick={()=>{if(previous)onSelect(previous,-1)}}>‹</button>
  <QuranLanguageButton language="Arabic" playing={playing} disabled={!ready} onClick={onPlay}/>
  <span style={{fontSize:12,whiteSpace:"nowrap"}}>Surah {ref.chapter}</span>
  <label>Ayah <select aria-label="Ayah" value={ref.verse} onChange={event=>{const key=quranVerseKey(ref.chapter,Number(event.target.value));if(key)onSelect(key)}}>
   {Array.from({length:QURAN_VERSE_COUNTS[ref.chapter-1]},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
  </select></label>
  <button type="button" aria-label="Next verse" disabled={!next} onClick={()=>{if(next)onSelect(next,1)}}>›</button>
  <Link href={"/quran-library?verse="+encodeURIComponent(verseKey)} aria-label="Open current verse in Qur’an Library" title="Open Qur’an Library" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",minWidth:44,minHeight:44,fontSize:23,color:"inherit",textDecoration:"none",marginLeft:"auto"}}><QuranLibraryIcon/></Link>
 </div>;
}
