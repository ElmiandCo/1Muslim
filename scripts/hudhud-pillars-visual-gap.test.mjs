import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudPublicMediaSubject} from "../app/lib/hudhud-scene-topics.ts";
import {hudHudPublicTopicsInAnswer,hudHudPublicBeatFocus} from "../app/lib/hudhud-public-scene-topics.ts";
import {hudHudPillarCard} from "../app/lib/hudhud-pillar-card.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("Five Pillars of Islam is a religious lesson, not a movie/character title",()=>{
 for(const q of [
  "Tell me about the Five Pillars of Islam",
  "Explain the pillars of Islam and why they matter today",
  "What is Shahada (Testimony of Faith)?",
  "Islamic pillars for beginners"
 ])assert.equal(hudHudPublicMediaSubject(q),null,q);
 // Don't accidentally destroy real proper-name movie retrieval.
 assert.equal(hudHudPublicMediaSubject("Tell me about Tom and Jerry"),"Tom and Jerry");
});

test("Each spoken pillar has its own public licensed-image subject and caption gate",()=>{
 const answer=[
  "1. Shahada (Testimony of Faith)",
  "2. Salah (Prayer)",
  "3. Zakat (Charity)",
  "4. Sawm (Fasting in Ramadan)",
  "5. Hajj (Pilgrimage to Makkah)"
 ].join(". ");
 const topics=hudHudPublicTopicsInAnswer(answer,12);
 assert.deepEqual(topics.map(x=>x.id),[
  "shahada","salah-prayer","zakat","sawm-ramadan","hajj-kaaba"
 ]);
 const images=[
  ["Shahada (Testimony of Faith)","Shahada Islamic calligraphy","Domestic cat photo"],
  ["Salah (Prayer)","Muslims praying in mosque","Mohamed Salah football player"],
  ["Zakat (Charity)","Zakat charitable giving","Corporate finance office"],
  ["Sawm (Fasting)","Ramadan Iftar meal","Winter breakfast dish"],
  ["Hajj (Pilgrimage)","Hajj pilgrims at Kaaba","Tourists at Niagara Falls"]
 ];
 for(const [narration,correct,wrong] of images){
  const topic=hudHudPublicBeatFocus(narration);
  assert.ok(topic,"Missing keyword photo topic for "+narration);
  assert.ok(topic.caption.test(correct),correct);
  assert.equal(topic.caption.test(wrong),false,wrong);
 }
});

test("When a precise photograph is unavailable, use truthful subject typography",()=>{
 const q="Tell me the five pillars of Islam and why they matter";
 const examples=[
  ["1. Shahada (Testimony of Faith)","Shahada","01 / 05"],
  ["2. Salah (Prayer)","Salah","02 / 05"],
  ["3. Zakat (Charity)","Zakat","03 / 05"],
  ["4. Sawm (Fasting in Ramadan)","Sawm","04 / 05"],
  ["5. Hajj (Pilgrimage to Makkah)","Hajj","05 / 05"]
 ];
 for(const [beat,name,sequence] of examples){
  const stage=hudHudPillarCard(q,beat);
  assert.equal(stage?.title,name);
  assert.equal(stage?.sequence,sequence);
 }
 assert.equal(hudHudPillarCard(q,"A general introduction")?.title,"Five Pillars");
 assert.equal(hudHudPillarCard("Why are cheetahs fast?","Shahada"),null);
 assert.equal(hudHudPillarCard("Text-only: the Five Pillars","Shahada"),null);
 assert.equal(hudHudPillarCard("Give my private account the five pillars","Shahada"),null);
});

test("Both current Home media surfaces show a lesson card only if no source photo is available",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const overlay=read("app/components/HudHudLayeredPresentation.tsx");
 const artwork=read("app/components/HudHudPillarStage.tsx");
 const css=read("app/components/hudhud-pillar-stage.css");
 assert.match(home,/pillarCard=localIdentity\?null:hudHudPillarCard\(question,scene\?\.narration\|\|line\?\.content\|\|""\)/);
 assert.match(home,/imageUrl\?<\>/);
 assert.match(home,/hasReply\|\|preparing\|\|question\.trim\(\)\|\|privateConversation\?<div className="shcPhotoFallback shcSourceUnavailable"/);
 assert.match(home,/pillarCard\?<HudHudPillarStage card=\{pillarCard\}/);
 assert.match(overlay,/pillarCard\?"topic":"none"/);
 assert.match(overlay,/photo&&hasLoadedPicture\?"photo":pillarCard/);
 assert.match(overlay,/pillarCard\?<HudHudPillarStage card=\{pillarCard\}/);
 assert.match(artwork,/EDUCATIONAL TITLE CARD/);
 assert.match(css,/\.hpsPillarStage/);
 assert.doesNotMatch(artwork,/fetch\(|localStorage|Image\(/);
});

test("Answered Search Home removes elastic 700px dead zone below Command Center",()=>{
 const home=read("app/search/search-member-home.css");
 const cmd=read("app/search/search-command-center-resize.css");
 assert.match(home,/\.smhResponseSpace\[data-has-request="true"\]\{\s*flex:0 0 auto!important/);
 assert.match(home,/\.smhSourceDisclosure\{\s*margin-top:8px/);
 assert.match(home,/\.smhPage\.dsPage\.dsHomeMode\s*\{/);
 assert.match(cmd,/--shc-stage-base:clamp\(465px,70svh,665px\)/);
 assert.match(cmd,/shcCommandResizeHandle/);
});
