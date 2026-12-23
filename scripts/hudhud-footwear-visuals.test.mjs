import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {subject,relevance,director,footwear,rank}=hudHudMediaTestModules();
const {hudHudImageSubject,hudHudImageTopics}=subject;
const {hudHudFootwearBrand,hudHudFootwearPhotoMatches,hudHudFootwearQuery}=footwear;
const {hudHudPhotoIsRelevant,hudHudSourceMatchesSubject}=relevance;
const {planHudHudMedia}=director;

test("The user's Adidas sports-shoe question now triggers actual source-photo search",()=>{
 const question="Tell me about sport shoes and specifically Adidas";
 const answer="Track shoes for Adidas sprinters and Adidas tennis shoes for court players.";
 assert.equal(hudHudImageSubject(question,answer),"Adidas sports shoes");
 const topics=hudHudImageTopics(question,answer);
 assert.ok(topics.includes("Adidas track spikes"),topics.join(" | "));
 assert.ok(topics.includes("Adidas tennis shoes"),topics.join(" | "));
 assert.ok(planHudHudMedia(question,answer).photoTarget>=6);
 assert.ok(planHudHudMedia(question,answer).topics.length>=3);
});
test("Brand comparison preserves both sports, never silently chooses a competing brand",()=>{
 const q="Compare Adidas track shoes to Adidas tennis shoes";
 assert.equal(hudHudFootwearBrand(q),"Adidas");
 assert.equal(hudHudImageSubject(q),"Adidas sports shoes");
 const topics=hudHudImageTopics(q,"Track spikes differ from tennis court shoes.");
 assert.deepEqual(topics.slice(0,3),["Adidas sports shoes","Adidas track spikes","Adidas tennis shoes"]);
 assert.equal(hudHudFootwearBrand("Nike and Adidas trainers"),null);
});
test("Track narration cannot substitute tennis shoes or Nike for Adidas",()=>{
 const q="Explain Adidas track shoes and tennis shoes";
 assert.equal(hudHudPhotoIsRelevant("Adidas Adizero Prime SP sprint track spikes",q,"Track shoes grip a running track"),true);
 assert.equal(hudHudPhotoIsRelevant("Adidas Barricade tennis court shoes",q,"Track shoes grip a running track"),false);
 assert.equal(hudHudPhotoIsRelevant("Nike running track spikes",q,"Track shoes grip a running track"),false);
 assert.equal(hudHudPhotoIsRelevant("Adidas Barricade tennis court shoes",q,"Tennis shoes support lateral movement"),true);
 assert.equal(hudHudPhotoIsRelevant("Adidas sprint spikes",q,"Tennis shoes support lateral movement"),false);
});
test("Sourced brand labels must match: generic training photos and competing brands are not evidence",()=>{
 assert.equal(hudHudSourceMatchesSubject("Nike Adidas comparison sneakers","Adidas sports shoes"),false);
 assert.equal(hudHudSourceMatchesSubject("Generic sports shoes on track","Adidas sports shoes"),false);
 assert.equal(hudHudSourceMatchesSubject("Adidas athletic sports sneakers","Adidas sports shoes"),true);
 assert.equal(hudHudSourceMatchesSubject("Puma tennis shoe photo","Adidas tennis shoes"),false);
});
test("Broader sports footwear and historical source angles remain public and bounded",()=>{
 assert.equal(hudHudImageSubject("Explain running shoes and traction"),"running shoes");
 assert.equal(hudHudImageSubject("How do Nike basketball shoes work?"),"Nike basketball shoes");
 assert.equal(hudHudImageSubject("What is the history of Adidas footwear?"),"Adidas sports shoes");
 assert.ok(hudHudImageTopics("What is the history of Adidas footwear?","The Adidas heritage and origins are notable.").includes("Adidas vintage sports shoes"));
 assert.ok(hudHudImageTopics("Compare Adidas track spikes and tennis shoes","Track and tennis shoes").length<=4);
});
test("Private, sensitive and unrelated questions do not transmit hidden details as image queries",()=>{
 for(const q of ["Tell me about my Adidas shoes and account","Show my private Nike purchase","Check Adidas payment history","What is my address?","How is my medical condition?"]){
  assert.equal(hudHudFootwearQuery(q),null,q);
  assert.equal(hudHudImageSubject(q),null,q);
 }
 assert.equal(hudHudImageSubject("Who was the Prophet Muhammad?")!==null,true);
 assert.equal(hudHudImageSubject("Show me cats"),"cats");
 assert.equal(hudHudFootwearQuery("Explain the Nike contract with the NBA"),null);
});
test("Media director is already wired for narration-timed photo holds and safe fades",()=>{
 const layered=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 assert.match(layered,/useHudHudSinglePhotoDirector\(\{/);
 assert.doesNotMatch(layered,/setInterval\(\(\)=>setScenePhotoTick/);
 assert.match(layered,/const mediaKind=/);
 assert.match(layered,/const searchedPhotos=useHudHudTopicImages\(privateConversation\?"private":question,/);
  assert.match(layered,/hudHudConversationNeedsNoWebPhotos\(question\)/);
 assert.match(layered,/const next=perScenePhotos\[visualIndex\+1\]/);
 assert.match(hook,/sourcePhotos\(subject,controller\.signal\)/);
});

test("Provider-backed source ranking refuses a Nike shoe for Adidas, not just the final UI",()=>{
 const photo=(title,url)=>({title,imageUrl:"https://cdn.example.test/"+url+".jpg",
  thumbnailUrl:"https://cdn.example.test/"+url+".jpg",
  pageUrl:"https://example.test/photos/"+url,source:"example.test",width:1200,height:900});
 const items=[
  photo("Nike running track spikes","nike"),
  photo("Adidas Gamecourt tennis shoes","tennis"),
  photo("Adidas Adizero Ambition track spikes","adidas-track"),
  photo("Nike and Adidas comparison track spikes","mixed"),
 ];
 const sports=rank.rankHudHudImageResults(items,"Adidas track spikes");
 assert.deepEqual(sports.map(item=>item.title),["Adidas Adizero Ambition track spikes"]);
});
