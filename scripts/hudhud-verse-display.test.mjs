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
