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
 if(!Number.isFinite(readingLine))return null;
 for(const row of rows){
  if(row.bottom>readingLine)return row.key;
 }
 return rows.at(-1)?.key??null;
}
