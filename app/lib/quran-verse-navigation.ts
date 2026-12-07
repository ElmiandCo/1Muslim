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
