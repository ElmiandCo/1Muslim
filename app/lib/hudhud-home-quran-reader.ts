import {QURAN_VERSE_COUNTS} from "./quran-verse-navigation.ts";
import {HUDHUD_CHAPTER_ATTRIBUTION,type HudHudChapterRow} from "./hudhud-quran-chapter.ts";

export type HomeQuranChapter={chapter:number;verses:HudHudChapterRow[];translation:typeof HUDHUD_CHAPTER_ATTRIBUTION};
function object(value:unknown):Record<string,unknown>|null{
 return typeof value==="object"&&value!==null&&!Array.isArray(value)?value as Record<string,unknown>:null;
}

/** Defense in depth at the reader boundary. Never render partial, mixed-edition
 * or previous-chapter data; keep the source text exactly as received. */
export function parseHomeQuranChapter(payload:unknown,chapter:number):HomeQuranChapter|null{
 const root=object(payload),credit=object(root?.translation);
 if(!Number.isInteger(chapter)||chapter<1||chapter>114||root?.chapter!==chapter||
    !credit||Object.entries(HUDHUD_CHAPTER_ATTRIBUTION).some(([key,value])=>credit[key]!==value)||
    !Array.isArray(root.verses)||root.verses.length!==QURAN_VERSE_COUNTS[chapter-1])return null;
 const verses:HudHudChapterRow[]=[];
 for(const [i,raw] of root.verses.entries()){
  const row=object(raw);
  if(!row||row.key!==chapter+":"+(i+1)||typeof row.arabic!=="string"||!row.arabic.trim()||
     typeof row.english!=="string"||!row.english.trim()||
     row.translation!==HUDHUD_CHAPTER_ATTRIBUTION.translator||row.source!=="AlQuran Cloud")return null;
  verses.push({key:row.key,arabic:row.arabic,english:row.english,translation:row.translation,source:row.source});
 }
 return {chapter,verses,translation:HUDHUD_CHAPTER_ATTRIBUTION};
}

/** Select the row crossing the top reading line. Geometry is in viewport
 * coordinates; no verse is inferred from duration or audio progress. */
export function homeQuranVisibleKey(rows:readonly {key:string;top:number;bottom:number}[],readingLine:number):string|null{
 return homeQuranVisibleKeyAt(rows.length,index=>rows[index],readingLine);
}

/** Ordered chapter rows have monotonically increasing bottoms. Read only
 * O(log n) layout rectangles during scroll, not all 286 ayahs. A missing or
 * invalid DOM row means layout is not ready; do not guess the visible ayah. */
export function homeQuranVisibleKeyAt(count:number,read:(index:number)=>{key:string;bottom:number}|null|undefined,readingLine:number):string|null{
 if(!Number.isSafeInteger(count)||count<=0||!Number.isFinite(readingLine))return null;
 let low=0,high=count;
 while(low<high){
  const mid=low+Math.floor((high-low)/2);
  const row=read(mid);
  if(!row||!Number.isFinite(row.bottom))return null;
  if(row.bottom>readingLine)high=mid;
  else low=mid+1;
 }
 const row=read(Math.min(low,count-1));
 return row&&Number.isFinite(row.bottom)?row.key:null;
}

/** Only unmodified, predominantly vertical single-pointer gestures browse the
 * chapter. Pinch/trackpad zoom and horizontal pane gestures are not narration
 * pause requests. Actual scrollbar/keyboard scrolling remains supported. */
export function isHomeQuranBrowseGesture(dx:number,dy:number,minimum=0):boolean{
 return Number.isFinite(dx)&&Number.isFinite(dy)&&Math.abs(dy)>Math.max(minimum,Math.abs(dx));
}

/** A scroll event can be delivered twice (e.g. after a programmatic verse jump).
 * Only a changed, non-programmatic position is a manual browse. Do not pause
 * newly started narration for an old/coalesced event at the same position. */
export function homeQuranScrollEvent(previous:number|null,expected:number|null,actual:number):"unchanged"|"programmatic"|"browse"{
 if(!Number.isFinite(actual))return "unchanged";
 if(expected!==null&&Math.abs(actual-expected)<1)return "programmatic";
 return previous===actual?"unchanged":"browse";
}
