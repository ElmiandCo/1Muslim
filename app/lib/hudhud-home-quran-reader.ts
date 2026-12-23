import {QURAN_VERSE_COUNTS,type HomeQuranNarrationState} from "./quran-verse-navigation.ts";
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

/** A gesture at a chapter edge is not browsing if the viewport cannot move
 * in that direction. Fractional scroll positions and elastic overscroll are
 * supported; no time-based suppression of genuine scrolling. */
export function canHomeQuranBrowse(scrollTop:number,scrollHeight:number,clientHeight:number,delta:number):boolean{
 if(![scrollTop,scrollHeight,clientHeight,delta].every(Number.isFinite)||clientHeight<=0||scrollHeight<=clientHeight||delta===0)return false;
 return delta<0?scrollTop>0:scrollTop<scrollHeight-clientHeight;
}

/** Safari can emit scroll events for elastic overscroll even when a gesture
 * cannot move the chapter. Compare bounded reading positions, not rubber-band
 * offsets, while preserving fractional movement inside the scroll range. */
export function homeQuranScrollOffset(scrollTop:number,scrollHeight:number,clientHeight:number):number|null{
 if(![scrollTop,scrollHeight,clientHeight].every(Number.isFinite)||clientHeight<=0||scrollHeight<0)return null;
 return Math.max(0,Math.min(scrollTop,Math.max(0,scrollHeight-clientHeight)));
}

/** A scroll event can be delivered twice (e.g. after a programmatic verse jump).
 * Only a changed, non-programmatic position is a manual browse. Do not pause
 * newly started narration for an old/coalesced event at the same position. */
export function homeQuranScrollEvent(previous:number|null,expected:number|null,actual:number):"unchanged"|"programmatic"|"browse"{
 if(!Number.isFinite(actual))return "unchanged";
 if(expected!==null&&Math.abs(actual-expected)<1)return "programmatic";
 return previous===actual?"unchanged":"browse";
}

/** The audio adapter may supply an exact source-text range only when the
 * actual narration boundary corresponds to a displayed source word. An
 * explanation or recap is not scripture and must not be mapped by word index. */
export type HomeQuranSourceBoundary={
 token:number;key:string;sentence:number;word:number;language:"ar"|"en";
 start:number;end:number;text:string;
};
export function homeQuranSourceHighlight(narration:HomeQuranNarrationState,row:HudHudChapterRow,language:"ar"|"en",boundary?:HomeQuranSourceBoundary|null):[string,string,string]|null{
 if(!boundary||narration.phase!=="playing"||narration.recap||narration.word===null||
    narration.visibleKey!==row.key||narration.bookmarkKey!==row.key||boundary.key!==row.key||
    boundary.token!==narration.token||boundary.sentence!==narration.sentence||
    boundary.word!==narration.word||boundary.language!==language)return null;
 const source=language==="ar"?row.arabic:row.english,{start,end,text}=boundary;
 // Fail closed on incomplete words (including split Arabic combining marks),
 // invalid offsets or text that is not an exact source substring.
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end>source.length||
    !text||/\s/u.test(text)||source.slice(start,end)!==text||
    (start>0&&!/\s/u.test(source[start-1]))||
    (end<source.length&&!/\s/u.test(source[end])))return null;
 return [source.slice(0,start),source.slice(start,end),source.slice(end)];
}

/** A viewport reflow (rotation, pane expansion or text zoom) is not a
 * manual verse browse. Compare actual scroll geometry, not elapsed time. */
export type HomeQuranLayout={width:number;height:number;contentHeight:number};
export function homeQuranLayoutChanged(previous:HomeQuranLayout|null,next:HomeQuranLayout):boolean{
 return previous!==null&&[next.width,next.height,next.contentHeight].every(Number.isFinite)&&
 (previous.width!==next.width||previous.height!==next.height||previous.contentHeight!==next.contentHeight);
}

/** Track direction from the most recent significant touch movement, not
 * from the initial touch-down. A user reversing direction at a chapter
 * edge must be able to browse back immediately; tiny jitter stays ignored. */
export function homeQuranTouchStep(origin:{x:number;y:number},next:{x:number;y:number}):{anchor:{x:number;y:number};delta:number}|null{
 const dx=next.x-origin.x,dy=next.y-origin.y;
 if(![dx,dy].every(Number.isFinite)||Math.max(Math.abs(dx),Math.abs(dy))<=4)return null;
 return {anchor:next,delta:isHomeQuranBrowseGesture(dx,dy,4)?-dy:0};
}

/** Reveal only an actual source word that falls outside the reading viewport.
 * Use the minimum bounded scroll movement, never fight elastic overscroll,
 * and avoid jitter when a large or partially clipped word is already visible. */
export function homeQuranRevealOffset(scrollTop:number,scrollHeight:number,clientHeight:number,viewportTop:number,markTop:number,markBottom:number):number|null{
 const current=homeQuranScrollOffset(scrollTop,scrollHeight,clientHeight);
 if(current===null||current!==scrollTop||![viewportTop,markTop,markBottom].every(Number.isFinite)||markBottom<=markTop)return null;
 const viewportBottom=viewportTop+clientHeight;
 let delta=0;
 if(markBottom-markTop>=clientHeight){
  if(markBottom<=viewportTop||markTop>=viewportBottom)delta=markTop-viewportTop;
 }else if(markTop<viewportTop)delta=markTop-viewportTop;
 else if(markBottom>viewportBottom)delta=markBottom-viewportBottom;
 const target=homeQuranScrollOffset(current+delta,scrollHeight,clientHeight);
 return target!==null&&Math.abs(target-current)>=1?target:null;
}

/** A hidden or collapsed Home pane has no meaningful verse geometry. Defer
 * initial positioning until the chapter viewport and target row are laid out.
 * Do not record a successful verse jump at a zero-sized viewport. */
export function homeQuranAlignmentOffset(scrollTop:number,scrollHeight:number,clientWidth:number,clientHeight:number,viewportTop:number,rowTop:number,rowBottom:number):number|null{
 if(![scrollTop,scrollHeight,clientWidth,clientHeight,viewportTop,rowTop,rowBottom].every(Number.isFinite)||
    clientWidth<=0||clientHeight<=0||scrollHeight<clientHeight||rowBottom<=rowTop)return null;
 return homeQuranScrollOffset(scrollTop+rowTop-viewportTop,scrollHeight,clientHeight);
}

/** Map a genuine audio character boundary to the displayed, verified verse.
 * The caller must pass the exact spoken source segment and its explicit
 * offset in that verse, captured with the playback token. Do not search for
 * matching phrases in explanations, guess word timings from cloud progress,
 * or normalize Arabic / translation text. No exact boundary means no mark.
 */
export function homeQuranBoundaryFromUtterance(
 row:HudHudChapterRow,
 identity:Pick<HomeQuranSourceBoundary,"token"|"key"|"sentence"|"word"|"language">,
 segment:{kind:"source"|"recap"|"explanation";utterance:string;sourceStart:number},
 charIndex:number,
):HomeQuranSourceBoundary|null{
 if(segment.kind!=="source"||identity.key!==row.key||
    ![identity.token,identity.sentence,identity.word,segment.sourceStart,charIndex].every(v=>Number.isSafeInteger(v)&&v>=0))return null;
 const source=identity.language==="ar"?row.arabic:identity.language==="en"?row.english:null;
 if(source===null)return null;
 const {utterance,sourceStart}=segment;
 const sourceEnd=sourceStart+utterance.length;
 if(!utterance||charIndex>=utterance.length||sourceEnd>source.length||
    source.slice(sourceStart,sourceEnd)!==utterance||
    (sourceStart>0&&!/\s/u.test(source[sourceStart-1]))||
    (sourceEnd<source.length&&!/\s/u.test(source[sourceEnd])))return null;
 const start=sourceStart+charIndex;
 if(/\s/u.test(source[start])||(start>0&&!/\s/u.test(source[start-1])))return null;
 let end=start;
 while(end<sourceEnd&&!/\s/u.test(source[end]))end++;
 return {...identity,start,end,text:source.slice(start,end)};
}
