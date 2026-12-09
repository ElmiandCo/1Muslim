// The same 114-surah verse counts used by ProfileQuranCanvas and the audio manifest.
export const QURAN_VERSE_COUNTS=[7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6] as const;

export function quranVerseKey(chapter:number,verse:number):string|null{
 return Number.isInteger(chapter)&&chapter>=1&&chapter<=QURAN_VERSE_COUNTS.length&&
  Number.isInteger(verse)&&verse>=1&&verse<=QURAN_VERSE_COUNTS[chapter-1]?`${chapter}:${verse}`:null;
}
export function parseQuranVerseKey(key:string|null|undefined){
 const match=/^(\d{1,3}):(\d{1,3})$/.exec(key||"");
 if(!match)return null;
 const chapter=Number(match[1]),verse=Number(match[2]);
 return quranVerseKey(chapter,verse)?{chapter,verse}:null;
}
export function adjacentQuranVerseKey(key:string|null,direction:1|-1):string|null{
 const ref=parseQuranVerseKey(key);
 if(!ref)return null;
 let {chapter,verse}=ref;
 verse+=direction;
 if(verse>QURAN_VERSE_COUNTS[chapter-1]){chapter++;verse=1}
 else if(verse<1){chapter--;verse=QURAN_VERSE_COUNTS[chapter-1]||0}
 return quranVerseKey(chapter,verse);
}
export function quranGlobalAyah(key:string|null):number|null{
 const ref=parseQuranVerseKey(key);
 return ref?QURAN_VERSE_COUNTS.slice(0,ref.chapter-1).reduce((sum:number,count)=>sum+count,0)+ref.verse:null;
}
// A vertical gesture reads forward/up or backward/down; horizontal motions
// belong to the rest of Home. Long verses keep their ordinary local scrolling.
export function quranSwipeDirection(dx:number,dy:number,atTop:boolean,atBottom:boolean):1|-1|null{
 if(Math.abs(dy)<52||Math.abs(dy)<Math.abs(dx)*1.3)return null;
 return dy<0&&atBottom?1:dy>0&&atTop?-1:null;
}

// Home browsing never leaves the requested surah. Full-reader navigation
// intentionally retains adjacentQuranVerseKey's cross-surah behavior.
export function adjacentHomeQuranVerseKey(key:string|null,direction:1|-1):string|null{
 const ref=parseQuranVerseKey(key);
 return ref?quranVerseKey(ref.chapter,ref.verse+direction):null;
}
// Canonical ordered keys for the Home viewport; callers fetch verified text
// separately and may window this list without changing the chapter boundary.
export function homeQuranVerseKeys(key:string|null):string[]{
 const ref=parseQuranVerseKey(key);
 return ref?Array.from({length:QURAN_VERSE_COUNTS[ref.chapter-1]},(_,i)=>`${ref.chapter}:${i+1}`):[];
}

/** Home narration state is independent of the visible scroll position.
 * The playback adapter must use the returned token for every real audio event.
 * Never derive highlights or advancement from a timer or a scroll event.
 */
export type HomeQuranNarrationState={
 visibleKey:string;
 browsing?:boolean;
 bookmarkKey:string;
 sentence:number;
 word:number|null;
 token:number;
 phase:"idle"|"starting"|"playing"|"paused"|"completed"|"overview-offer";
 recap:boolean;
};
export type HomeQuranNarrationEvent=
 | {type:"browse";key:string}
 | {type:"play"|"pause"|"accept-overview"}
 | {type:"started"|"ended"|"failed";token:number;key:string}
 | {type:"sentence";token:number;key:string;sentence:number}
 | {type:"boundary";token:number;key:string;sentence:number;word:number};

export function createHomeQuranNarration(key:string):HomeQuranNarrationState|null{
 const ref=parseQuranVerseKey(key);
 if(!ref)return null;
 const canonical=quranVerseKey(ref.chapter,ref.verse)!;
 return {visibleKey:canonical,bookmarkKey:canonical,sentence:0,word:null,token:0,phase:"idle",recap:false};
}

export function reduceHomeQuranNarration(s:HomeQuranNarrationState,e:HomeQuranNarrationEvent):HomeQuranNarrationState{
 switch(e.type){
  case "browse":{
   const ref=parseQuranVerseKey(e.key),current=parseQuranVerseKey(s.bookmarkKey);
   if(!ref||!current||ref.chapter!==current.chapter)return s;
   const key=quranVerseKey(ref.chapter,ref.verse)!;
   // Scrolling detaches the viewport, never the live audio callbacks.
   // This also covers scrolling within one long verse before playback advances.
   if(s.phase==="starting"||s.phase==="playing"||s.phase==="paused"){
    return key===s.visibleKey&&s.browsing?s:{...s,visibleKey:key,browsing:true};
   }
   if(key===s.visibleKey)return s;
   return {...s,visibleKey:key,bookmarkKey:key,sentence:0,word:null,token:s.token+1,phase:"idle",recap:false};
  }
  case "play":
   if(s.phase==="completed")return {...s,phase:"overview-offer"};
   if(s.phase!=="idle"&&s.phase!=="paused")return s;
   return {...s,browsing:false,visibleKey:s.bookmarkKey,phase:"starting",word:null,token:s.token+1,recap:s.phase==="paused"};
  case "accept-overview":
   if(s.phase!=="overview-offer")return s;
   return {...s,bookmarkKey:s.visibleKey,sentence:0,word:null,phase:"starting",token:s.token+1,recap:false};
  case "pause":
   return s.phase==="playing"||s.phase==="starting"?{...s,phase:"paused",word:null,token:s.token+1,recap:true}:s;
  case "started":
   return s.phase==="starting"&&e.token===s.token&&e.key===s.bookmarkKey?{...s,phase:"playing",word:null}:s;
  case "sentence":
   // An audible sentence start is a bookmark, never a word timing.
   if(s.phase!=="playing"||e.token!==s.token||e.key!==s.bookmarkKey||
     !Number.isSafeInteger(e.sentence)||e.sentence<s.sentence)return s;
   return {...s,sentence:e.sentence,word:null,recap:false};
  case "boundary":
   if(s.phase!=="playing"||e.token!==s.token||e.key!==s.bookmarkKey||
      !Number.isSafeInteger(e.sentence)||!Number.isSafeInteger(e.word)||e.sentence<s.sentence||e.word<0||
      (e.sentence===s.sentence&&s.word!==null&&e.word<s.word))return s;
   return {...s,sentence:e.sentence,word:e.word,recap:false};
  case "ended":{
   if(s.phase!=="playing"||e.token!==s.token||e.key!==s.bookmarkKey)return s;
   const next=adjacentHomeQuranVerseKey(s.bookmarkKey,1);
   if(!next)return {...s,phase:"completed",word:null,token:s.token+1,recap:false};
   return {...s,visibleKey:s.browsing?s.visibleKey:next,bookmarkKey:next,sentence:0,word:null,phase:"starting",token:s.token+1,recap:false};
  }
  case "failed":
   return (s.phase==="starting"||s.phase==="playing")&&e.token===s.token&&e.key===s.bookmarkKey?
    {...s,phase:"paused",word:null,token:s.token+1,recap:true}:s;
  default:return s;
 }
}
