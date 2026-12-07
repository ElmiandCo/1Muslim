"use client";
import Link from "next/link";
import {QURAN_VERSE_COUNTS,adjacentHomeQuranVerseKey,parseQuranVerseKey,quranVerseKey} from "../lib/quran-verse-navigation";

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
  <button type="button" aria-label={playing?"Pause recitation":"Play recitation"} disabled={!ready} onClick={onPlay} style={{background:"transparent",border:0,minWidth:48,minHeight:48,fontSize:26}}>{playing?"Ⅱ":"▶"}</button>
  <span style={{fontSize:12,whiteSpace:"nowrap"}}>Surah {ref.chapter}</span>
  <label>Ayah <select aria-label="Ayah" value={ref.verse} onChange={event=>{const key=quranVerseKey(ref.chapter,Number(event.target.value));if(key)onSelect(key)}}>
   {Array.from({length:QURAN_VERSE_COUNTS[ref.chapter-1]},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
  </select></label>
  <button type="button" aria-label="Next verse" disabled={!next} onClick={()=>{if(next)onSelect(next,1)}}>›</button>
  <Link href={"/quran-library?verse="+encodeURIComponent(verseKey)} aria-label="Open current verse in Qur’an Library" title="Open Qur’an Library" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",minWidth:44,minHeight:44,fontSize:23,color:"inherit",textDecoration:"none",marginLeft:"auto"}}>↗</Link>
 </div>;
}
