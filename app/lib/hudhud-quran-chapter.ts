/** Source-only bilingual rows for HudHud Home's same-surah reader.
 * No text is generated or paired by array position without verifying verse IDs.
 * The new full-chapter reader uses a separately licensed English edition.
 * Existing single-verse and other Qur'an routes are unchanged.
 */
import {QURAN_VERSE_COUNTS,quranGlobalAyah} from "./quran-verse-navigation.ts";

export const HUDHUD_CHAPTER_EDITIONS=["ar.alafasy","en.itani"] as const;
export const HUDHUD_CHAPTER_ATTRIBUTION={edition:"en.itani",translator:"Talal Itani",credit:"Translation by Talal Itani, ClearQuran.com",publisherUrl:"https://clearquran.com",licenseUrl:"https://clearquran.com/download/"} as const;
export type HudHudChapterRow={key:string;arabic:string;english:string;translation:string;source:string};

function record(value:unknown):Record<string,unknown>{
 if(typeof value!=="object"||value===null||Array.isArray(value))throw Error("Invalid Qur'an source object");
 return value as Record<string,unknown>;
}
function editionRows(payload:unknown,chapter:number,count:number,edition:string):Map<number,string>{
 const root=record(payload);
 const data=record(root.data);
 if(root.code!==200||data.number!==chapter||data.numberOfAyahs!==count||
    record(data.edition).identifier!==edition||!Array.isArray(data.ayahs)||data.ayahs.length!==count){
  throw Error("Incorrect or incomplete Qur'an chapter");
 }
 const rows=new Map<number,string>();
 for(const raw of data.ayahs){
  const row=record(raw),number=row.numberInSurah;
  if(typeof number!=="number"||!Number.isInteger(number)||number<1||number>count||
     row.number!==quranGlobalAyah(chapter+":"+number)||rows.has(number)||typeof row.text!=="string"||!row.text.trim()){
   throw Error("Invalid or duplicate Qur'an verse");
  }
  // Validate emptiness without rewriting the publisher’s text.
  rows.set(number,row.text);
 }
 return rows;
}
export function verifiedHudHudChapter(arabic:unknown,english:unknown,chapter:number,count:number):HudHudChapterRow[]{
 if(!Number.isInteger(chapter)||chapter<1||chapter>114||count!==QURAN_VERSE_COUNTS[chapter-1]){
  throw Error("Invalid Qur'an chapter reference");
 }
 const ar=editionRows(arabic,chapter,count,HUDHUD_CHAPTER_EDITIONS[0]);
 const en=editionRows(english,chapter,count,HUDHUD_CHAPTER_EDITIONS[1]);
 return Array.from({length:count},(_,i)=>{
  const verse=i+1,a=ar.get(verse),e=en.get(verse);
  if(!a||!e)throw Error("Incomplete Qur'an verse");
  return {key:chapter+":"+verse,arabic:a,english:e,translation:HUDHUD_CHAPTER_ATTRIBUTION.translator,source:"AlQuran Cloud"};
 });
}
