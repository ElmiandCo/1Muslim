import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 hudHudVisualKeywordCues,hudHudKeywordImageTopics
} from "../app/lib/hudhud-visual-keyword-timeline.ts";
import {HUDHUD_PUBLIC_PHOTO_TOPICS,hudHudPublicBeatFocus,hudHudPublicTopicsInAnswer} from "../app/lib/hudhud-public-scene-topics.ts";

test("Commas and conjunctions trigger only distinct meaningful places",()=>{
 const narration="New York, California, and Texas each has different landmarks.";
 const cues=hudHudVisualKeywordCues("Tell me about these US places",narration);
 assert.deepEqual(cues.map(x=>x.spoken),["New York","California","Texas"]);
 assert.deepEqual(cues.map(x=>x.query),[
  "Statue of Liberty New York","Hollywood Sign California","Texas state map"
 ]);
 assert.ok(cues.every(x=>narration.slice(x.start,x.end)===x.spoken));
 assert.ok(!cues.some(x=>/^(?:and|the|because)$/i.test(x.spoken)));
 assert.deepEqual(hudHudKeywordImageTopics("Tell me about places",narration),cues.map(x=>x.query));
});

test("Each named place is a distinct, tightly verified visual beat",()=>{
 const topics=HUDHUD_PUBLIC_PHOTO_TOPICS.filter(x=>[
  "new-york-landmark","california-landmark","texas-map"
 ].includes(x.id));
 assert.equal(topics.length,3);
 for(const [cue,photo,wrong] of [
  ["New York","Statue of Liberty view from ferry","New York Giants football stadium"],
  ["California","Hollywood Sign above the hills","California sushi rolls"],
  ["Texas","Texas state outline map","Texas Instruments electronics"]
 ]){
  const beat=hudHudPublicBeatFocus(cue);
  assert.ok(beat,cue+" should plan a photo beat");
  assert.equal(beat.caption.test(photo),true,photo);
  assert.equal(beat.caption.test(wrong),false,wrong);
 }
 assert.deepEqual(hudHudPublicTopicsInAnswer("New York, California and Texas")
  .map(x=>x.id),["new-york-landmark","california-landmark","texas-map"]);
});

test("A brand, sport or sushi item does not become a false regional photo",()=>{
 const answer="The New York Giants played the California roll challenge with Texas Instruments.";
 assert.deepEqual(hudHudVisualKeywordCues("What happened in sports and science?",answer),[]);
});

test("Specific landmarks and animals preserve exact contiguous word anchors",()=>{
 const text="The Statue of Liberty stands in New York. Cheetahs run quickly; hyenas do not.";
 const cues=hudHudVisualKeywordCues("Show me the geography and wildlife",text);
 assert.ok(cues.some(x=>x.kind==="landmark"&&x.spoken==="Statue of Liberty"));
 assert.ok(cues.some(x=>x.query==="cheetah wildlife"));
 assert.ok(cues.some(x=>x.query==="hyena wildlife"));
 assert.ok(!cues.some(x=>x.spoken==="do"||x.spoken==="not"));
 for(const cue of cues)assert.equal(text.slice(cue.start,cue.end),cue.spoken);
});

test("No-image, scripture-only, and sensitive queries do not create provider cues",()=>{
 const answer="New York, California and Texas. Cheetahs, lions and bears.";
 for(const question of [
  "No images please","Text-only summary","Without pictures",
  "What is my private address in New York?", "Read my bank account details",
  "Quote a Qur'an verse about patience"
 ])assert.deepEqual(hudHudVisualKeywordCues(question,answer),[],question);
 assert.deepEqual(hudHudVisualKeywordCues("Places","",20),[]);
 assert.deepEqual(hudHudVisualKeywordCues("Places",answer,0),[]);
});

test("Visual program is bounded: no artificial narration timestamps or extra slides",()=>{
 const sample=Array.from({length:50},(_,i)=>i%3===0?"New York":i%3===1?"Texas":"California").join(". ");
 const cues=hudHudVisualKeywordCues("Places",sample,1000);
 assert.ok(cues.length<=20);
 assert.ok(cues.every(x=>typeof x.start==="number"&&typeof x.end==="number"&&!Object.hasOwn(x,"timeMs")));
 const source=readFileSync(new URL("../app/lib/hudhud-media-director.ts",import.meta.url),"utf8");
 assert.match(source,/hudHudVisualKeywordCues\(question,answer,20\)/);
 assert.match(source,/keywordTopics/);
 assert.match(source,/\.\.\.original,\.\.\.openTopics,\.\.\.publicTopics,\.\.\.keywordTopics/);
 assert.match(source,/hudHudOpenPhotoTopics\(question,answer\)/);
 assert.match(source,/noImages\|\|exactVerse\|\|privateInfo/);
});

test("presidential process visuals are grounded in the final civic topic, not incidental words",async()=>{
 const {hudHudCivicCaptionMatches,hudHudCivicVisualTopics}=await import("../app/lib/hudhud-civic-visuals.ts");
 const question="What’s up, um, how do we become president?";
 const answer="The United States Constitution establishes eligibility. Campaign for nomination. Voters cast ballots. The Electoral College votes. The inauguration follows.";
 assert.equal(hudHudCivicCaptionMatches("American beetle",""+question),false);
 assert.equal(hudHudCivicCaptionMatches("United States Constitution at the National Archives",question,"eligibility"),true);
 assert.equal(hudHudCivicCaptionMatches("Presidential campaign rally",question,"eligibility"),false);
 assert.equal(hudHudCivicCaptionMatches("Red beetle", "How do I become president of a company?"),null);
 assert.equal(hudHudCivicVisualTopics(question,answer)[0],"United States presidential election");
 assert.deepEqual(hudHudVisualKeywordCues(question,answer).map(c=>c.query),["United States Constitution","presidential campaign rally","election ballot box","Electoral College vote count","presidential inauguration"]);
});

// Keep the mounted narration backdrop hold/cleanup regression in prebuild.
import "./hudhud-narration-backdrop-controls.test.mjs";
