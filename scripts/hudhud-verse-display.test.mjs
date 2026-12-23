import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("featured HudHud verse keeps Arabic and translation in separate centered rows",()=>{
 const component=read("app/components/HudHudVerseCard.tsx");
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.match(component,/if\(featured\)return <StoryReader key=\{verseKey\}/);
 assert.match(component,/<HudHudContinuousQuranReader embedded/);
 assert.doesNotMatch(component,/hudVerseHero|hudWordSpoken|spokenChars|arabicOnly/);
 assert.match(reader,/<p lang="ar" dir="rtl".*textAlign:"center".*sourceText\("ar"\)/);
 assert.match(reader,/<p lang="en" dir="ltr".*textAlign:"center".*sourceText\("en"\)/);
 assert.match(reader,/data.translation.credit/);
 assert.match(component,/loaded\?\.key===verseKey/);
 assert.match(component,/reduceHomeQuranNarration\(previous,\{type:"browse",key\}\)/);
});
test("verse references and translator attribution stay accessible, never synthesized",()=>{
 const component=read("app/components/HudHudVerseCard.tsx");
 assert.match(component,/THE QUR’AN · \{verseKey\}/);
 assert.match(component,/English translation: \{visible\.translation\}/);
 assert.match(component,/\/api\/hudhud\/verse\?key=/);
 assert.match(component,/href=\{href\}/);
 assert.doesNotMatch(component,/innerHTML|dangerouslySetInnerHTML/);
});

import {hudHudRequestedVerseKey,hudHudCitedVerseKey} from "../app/lib/hudhud-quran-request.ts";
test("Explicit spoken surah variants route to the exact continuous reader verse",()=>{
 for(const [input,key] of [["Surah Baqarah verse 255","2:255"],["sura Al-Fatiha ayah 7","1:7"],["verse 10 of sura Kahf","18:10"],["Surah Rahman verse 13","55:13"],["Chapter Ikhlas verse 4","112:4"],["Surah Al-Baqarah verse 255","2:255"],["Surah Baqarah,verse 255","2:255"],["verse 10 of Sura Kahf please","18:10"],["Surah Yaseen ayah 12","36:12"]]){
  assert.equal(hudHudRequestedVerseKey(input),key,input);
  assert.equal(hudHudCitedVerseKey(input),key,input);
 }
 for(const input of ["Surah Baqarah verse 287","Surah Unknown verse 1","Baqarah","Surah constructor verse 1","Surah Ikhlas verse 5","Surah Baqarah,verse 287","verse 10 of Sura Unknown please"]){
  assert.equal(hudHudRequestedVerseKey(input),null,input);
  assert.equal(hudHudCitedVerseKey(input),null,input);
 }
});
