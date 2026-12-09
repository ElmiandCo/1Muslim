import {verifiedHudHudChapter,HUDHUD_CHAPTER_ATTRIBUTION} from "../app/lib/hudhud-quran-chapter.ts";
import {QURAN_VERSE_COUNTS,createHomeQuranNarration,reduceHomeQuranNarration} from "../app/lib/quran-verse-navigation.ts";
import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudAllahQuestionGuidance} from "../lib/server/hudhud-allah-question.ts";
const source=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("Allah questions receive a Qur'an-grounded Muslim monotheism answer on every account",()=>{
 for(const q of ["Tell me about Allah","Is God real?","Who is God?","Why worship the Creator?",
  "Explain the Most High in Deuteronomy 32:8","What is Eloah?","What does tawhid mean?",
  "Did Jesus call God Allah?","Al-A'la and Allah"]) {
  const guidance=hudHudAllahQuestionGuidance(q);
  assert.ok(guidance.length>100,q);
  assert.match(guidance,/Qur'an 112:1-4/,q);
  assert.match(guidance,/only One worthy of worship/,q);
  assert.match(guidance,/Muslim standpoint|Islamic conviction/,q);
 }
});

test("No uninvited religious script for unrelated questions, images or tech phrases",()=>{
 for(const q of ["Tell me about Toyota Supra","Show me hyenas and elephants",
  "weather in Minneapolis","How can I learn Power Apps?","banana surfing Hawaii",
  "Tell me about God mode in Windows 11","Godzilla movie trailers",
  "God of War gameplay","How can I prepare an invoice?","What is a content creator?",
  "Who is the creator of Python?","Who created Minecraft?","What does creator mode mean?",
  "Which creator made the Toyota Supra?"]){
  assert.equal(hudHudAllahQuestionGuidance(q),"",q);
 }
});

test("Distinguish the Hebrew Most High title from Arabic Allah and compare Jesus accurately",()=>{
 const prompt=hudHudAllahQuestionGuidance("Why Allah? Deuteronomy 32:8 and Jesus in Aramaic");
 assert.match(prompt,/HEBREW Elyon \(Most High\)/);
 assert.match(prompt,/32:9 uses YHWH/);
 assert.match(prompt,/neither verse literally spells Arabic 'Allah'/);
 assert.match(prompt,/not a Greek word/);
 assert.match(prompt,/Arabic 'al-A'la' is a title/);
 assert.match(prompt,/Hebrew Eloah, Aramaic\/Syriac Alaha and Arabic Allah/);
 assert.match(prompt,/Mark 15:34/);
 assert.match(prompt,/not a recorded utterance of the Arabic word 'Allah'/);
 assert.match(prompt,/Jews and Christians do not generally recognize Muhammad as a prophet/);
});

test("Faithful but nonhuman HudHud bird joke respects Qur'an and doesn't claim a soul",()=>{
 const p=hudHudAllahQuestionGuidance("Does Allah receive me and you? And Sulayman had a hudhud bird?");
 assert.match(p,/Qur'an 29:57 and 28:88/);
 assert.match(p,/Qur'an 27:20-28/);
 assert.match(p,/HudHud is an AI assistant, not a human/);
 assert.match(p,/NOT assert that this software or its photons are a living soul/);
 assert.match(p,/a playful brief joke about a hoopoe bird/);
});

test("Live HudHud member, guest, premium and web-search routes use same checked prompt",()=>{
 const discover=source("app/api/discover/ask/route.ts");
 const premium=source("app/api/hudhud-premium/route.ts");
 const web=source("app/api/web-search/summary/route.ts");
 assert.match(discover,/const allahQuestionGuidance=hudHudAllahQuestionGuidance\(message\)/);
 assert.match(discover,/\s+allahQuestionGuidance,/);
 assert.match(premium,/hudHudAllahQuestionGuidance\(message\)/);
 assert.match(premium,/allahQuestionGuidance\?\[\{role:"system"/);
 assert.match(web,/hudHudAllahQuestionGuidance\(query\)/);
 assert.match(web,/Use only supplied cited web excerpts for independent historical\/linguistic claims/);
});

test("HudHud Home chapter source pairs every verse by identity and emits ascending same-surah keys",()=>{
 for(const [i,count] of QURAN_VERSE_COUNTS.entries()){
  const chapter=i+1;
  const offset=QURAN_VERSE_COUNTS.slice(0,i).reduce((sum,n)=>sum+n,0);
  const fixture=edition=>({code:200,data:{number:chapter,numberOfAyahs:count,edition:{identifier:edition},ayahs:Array.from({length:count},(_,n)=>({number:offset+n+1,numberInSurah:n+1,text:edition+" fixture "+(n+1)}))}});
  const ar=fixture("ar.alafasy"),en=fixture("en.itani");
  en.data.ayahs.reverse();
  const rows=verifiedHudHudChapter(ar,en,chapter,count);
  assert.equal(rows.length,count);
  for(const [n,row] of rows.entries()){
   assert.deepEqual(row,{key:chapter+":"+(n+1),arabic:"ar.alafasy fixture "+(n+1),english:"en.itani fixture "+(n+1),translation:"Talal Itani",source:"AlQuran Cloud"});
  }
 }
});
test("HudHud Home rejects missing, duplicate, wrong-edition and mismatched surah source data",()=>{
 const fixture=edition=>({code:200,data:{number:114,numberOfAyahs:6,edition:{identifier:edition},ayahs:Array.from({length:6},(_,n)=>({number:6231+n,numberInSurah:n+1,text:"fixture "+(n+1)}))}});
 for(const mutate of [
  x=>x.data.ayahs.pop(),
  x=>x.data.ayahs[5].numberInSurah=1,
  x=>x.data.ayahs[5].numberInSurah=7,
  x=>x.data.ayahs[5].number=6231,
  x=>delete x.data.ayahs[5].number,
  x=>x.data.ayahs[5].number="6236",
  x=>x.data.ayahs[5].text=" ",
  x=>x.data.ayahs[5].text={unexpected:true},
  x=>x.data.edition.identifier="en.other",
  x=>x.data.edition.identifier="en.asad",
  x=>x.data.number=113,
  x=>x.data.numberOfAyahs=5,
  x=>x.code=503
 ]){
  const en=fixture("en.itani");mutate(en);
  assert.throws(()=>verifiedHudHudChapter(fixture("ar.alafasy"),en,114,6));
 }
 assert.throws(()=>verifiedHudHudChapter(null,fixture("en.itani"),114,6));
 assert.throws(()=>verifiedHudHudChapter(fixture("ar.alafasy"),fixture("en.itani"),115,6));
 assert.throws(()=>verifiedHudHudChapter(fixture("ar.alafasy"),fixture("en.itani"),114,5));
 const ar=fixture("ar.alafasy"),en=fixture("en.itani");
 ar.data.ayahs[0].text="  original Arabic fixture  ";
 en.data.ayahs[0].text=" original English fixture\n";
 const rows=verifiedHudHudChapter(ar,en,114,6);
 assert.equal(rows[0].arabic,ar.data.ayahs[0].text);
 assert.equal(rows[0].english,en.data.ayahs[0].text);
});
test("Chapter source route uses only the canonical surah and explicitly selected licensed edition, fails closed",()=>{
 const route=source("app/api/hudhud/quran-chapter/route.ts");
 assert.equal(HUDHUD_CHAPTER_ATTRIBUTION.edition,"en.itani");
 assert.equal(HUDHUD_CHAPTER_ATTRIBUTION.credit,"Translation by Talal Itani, ClearQuran.com");
 assert.equal(HUDHUD_CHAPTER_ATTRIBUTION.licenseUrl,"https://clearquran.com/download/");
 assert.match(route,/searchParams\.get\("translation"\)!==HUDHUD_CHAPTER_ATTRIBUTION\.edition/);
 assert.match(route,/\{chapter,verses,translation:HUDHUD_CHAPTER_ATTRIBUTION\}/);
 assert.match(route,/QURAN_VERSE_COUNTS\[chapter-1\]/);
 assert.match(route,/HUDHUD_CHAPTER_EDITIONS\.map/);
 assert.match(route,/verifiedHudHudChapter\(arabic,english,chapter,count\)/);
 assert.match(route,/status:503,headers:noStore/);
 assert.match(route,/status:400,headers:noStore/);
 assert.match(route,/AbortSignal\.timeout\(4800\)/);
 assert.doesNotMatch(route,/getUserMedia|transcript.*searchParams|authorization.*headers/i);
});

test("Home Qur'an narration keeps a real playback bookmark when scrolling and rejects stale audio events",()=>{
 const create=createHomeQuranNarration, step=reduceHomeQuranNarration;
 let s=create("002:227");
 assert.equal(s.visibleKey,"2:227");
 assert.equal(create("2:287"),null);
 s=step(s,{type:"play"});
 const first=s.token;
 assert.equal(s.phase,"starting");
 assert.equal(step(s,{type:"boundary",key:"2:227",token:first,sentence:0,word:1}),s);
 s=step(s,{type:"started",key:"2:227",token:first});
 s=step(s,{type:"boundary",key:"2:227",token:first,sentence:3,word:7});
 assert.equal(s.word,7);
 s=step(s,{type:"browse",key:"2:229"});
 assert.equal(s.phase,"playing");
 assert.equal(s.token,first);
 assert.equal(s.word,7);
 const next=step(s,{type:"ended",key:"2:227",token:first});
 assert.equal(next.visibleKey,"2:229");
 assert.equal(next.bookmarkKey,"2:228");
 assert.equal(next.phase,"starting");
 s=step(s,{type:"pause"});
 assert.equal(s.phase,"paused");
 assert.equal(s.visibleKey,"2:229");
 assert.equal(s.bookmarkKey,"2:227");
 assert.equal(s.sentence,3);
 assert.equal(s.word,null);
 assert.equal(step(s,{type:"ended",key:"2:227",token:first}),s);
 assert.equal(step(s,{type:"browse",key:"3:1"}),s);
 s=step(s,{type:"play"});
 assert.equal(s.visibleKey,"2:227");
 assert.equal(s.recap,true);
 assert.equal(s.word,null);
 assert.equal(step(s,{type:"started",key:"2:227",token:first}),s);
 const resumed=s.token;
 s=step(s,{type:"started",key:"2:227",token:resumed});
 assert.equal(step(s,{type:"boundary",key:"2:227",token:resumed,sentence:2,word:0}),s);
 s=step(s,{type:"boundary",key:"2:227",token:resumed,sentence:3,word:0});
 assert.equal(s.recap,false);
 s=step(s,{type:"ended",key:"2:227",token:resumed});
 assert.equal(s.visibleKey,"2:228");
 assert.equal(s.phase,"starting");
 assert.equal(s.word,null);
 assert.equal(step(s,{type:"ended",key:"2:227",token:resumed}),s);
 s=step(s,{type:"failed",key:"2:228",token:s.token});
 assert.equal(s.phase,"paused");
});
test("Home Qur'an playback completes at each surah boundary and only offers a new overview",()=>{
 for(const [i,count] of QURAN_VERSE_COUNTS.entries()){
  const key=(i+1)+":"+count;
  let s=createHomeQuranNarration(key);
  s=reduceHomeQuranNarration(s,{type:"play"});
  s=reduceHomeQuranNarration(s,{type:"started",key,token:s.token});
  s=reduceHomeQuranNarration(s,{type:"ended",key,token:s.token});
  assert.equal(s.phase,"completed");
  assert.equal(s.visibleKey,key);
  assert.equal(s.word,null);
  s=reduceHomeQuranNarration(s,{type:"play"});
  assert.equal(s.phase,"overview-offer");
  s=reduceHomeQuranNarration(s,{type:"accept-overview"});
  assert.equal(s.phase,"starting");
  assert.equal(s.bookmarkKey,key);
 }
});
