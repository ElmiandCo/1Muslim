"use client";
import {QURAN_VERSE_COUNTS,adjacentQuranVerseKey,parseQuranVerseKey,quranVerseKey} from "../lib/quran-verse-navigation";

// Home's compact version of the existing Profile Qur'an player. The Arabic
// and English remain in their dedicated, synchronized Home reading areas.
export default function HudHudQuranPlayerControls({verseKey,playing,ready,onPlay,onSelect}:{
 verseKey:string;playing:boolean;ready:boolean;onPlay:()=>void;onSelect:(key:string,direction?:1|-1)=>void;
}){
 const ref=parseQuranVerseKey(verseKey);
 if(!ref)return null;
 const previous=adjacentQuranVerseKey(verseKey,-1),next=adjacentQuranVerseKey(verseKey,1);
 return <div className="shcQuranPlayer" role="group" aria-label="Qur’an verse player" onClick={event=>event.stopPropagation()}>
  <button type="button" aria-label="Previous verse" disabled={!previous} onClick={()=>{if(previous)onSelect(previous,-1)}}>‹</button>
  <button type="button" aria-label={playing?"Pause recitation":"Play recitation"} disabled={!ready} onClick={onPlay}>{playing?"Ⅱ":"▶"}</button>
  <label>Surah <select aria-label="Surah" value={ref.chapter} onChange={event=>{const key=quranVerseKey(Number(event.target.value),1);if(key)onSelect(key)}}>
   {QURAN_VERSE_COUNTS.map((_,i)=><option key={i} value={i+1}>{i+1}</option>)}
  </select></label>
  <label>Ayah <select aria-label="Ayah" value={ref.verse} onChange={event=>{const key=quranVerseKey(ref.chapter,Number(event.target.value));if(key)onSelect(key)}}>
   {Array.from({length:QURAN_VERSE_COUNTS[ref.chapter-1]},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
  </select></label>
  <button type="button" aria-label="Next verse" disabled={!next} onClick={()=>{if(next)onSelect(next,1)}}>›</button>
 </div>;
}
