import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {subject,relevance,rank}=hudHudMediaTestModules();
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const result=(title,index=0)=>({
 title,pageUrl:"https://example.org/gallery/"+index,
 imageUrl:"https://example.org/media/"+index+".jpg",
 thumbnailUrl:"https://example.org/thumb/"+index+".jpg",
 source:"example.org",width:1400,height:900
});

test("public spoken objects, exact car model and modifiers are preserved in image keywords",()=>{
 assert.equal(subject.hudHudImageSubject("How fast is the Toyota Supra?"),"Toyota Supra");
 assert.equal(subject.hudHudImageSubject("What is the top speed of a car?"),"sports car");
 assert.ok(subject.hudHudImageTopics("How fast can cars go?","The Toyota Supra and Porsche 911 are sports cars.").includes("Toyota Supra"));
 assert.ok(subject.hudHudImageTopics("How fast can cars go?","The Toyota Supra and Porsche 911 are sports cars.").includes("Porsche 911"));
 assert.equal(subject.hudHudImageSubject("Show me photos of purple mango watermelon"),"purple mango watermelon");
 assert.equal(subject.hudHudImageSubject("banana surfing Hawaii"),"banana surfing Hawaii");
 assert.equal(subject.hudHudImageSubject("Show me photos of Lamborghinis"),"Lamborghini");
 assert.equal(subject.hudHudImageSubject("Where is my private address?"),null);
});

test("bat narration always supplies a real bat image subject, even after a vague voice follow-up",()=>{
 const answer="**Bats are unique mammals**—they are the only mammals capable of true flight.";
 assert.equal(subject.hudHudImageSubject("Tell me about bats",answer),"bats");
 assert.equal(subject.hudHudImageSubject("Here",answer),"bats");
 assert.ok(subject.hudHudImageTopics("Here",answer).includes("bats"));
 assert.equal(subject.hudHudImageSubject("Where is my private address?",answer),null);
 assert.equal(subject.hudHudImageSubject("Compare baseball bats and gloves",answer),"baseball bat");
 assert.equal(relevance.hudHudPhotoIsRelevant("Bat flying over a cave","Here",answer),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Flying fox fruit bat roosting","Here",answer),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Elephant herd on savannah","Here",answer),false);
 assert.equal(relevance.hudHudPhotoIsRelevant("Wooden baseball bat and ball","Here",answer),false);
 const ranked=rank.rankHudHudImageResults([
  result("Wooden baseball bat",0),result("Bats in a cave at dusk",1),
  result("Fruit bat hanging upside down",2)
 ],"bats");
 assert.deepEqual(ranked.map(p=>p.title).sort(),["Bats in a cave at dusk","Fruit bat hanging upside down"].sort());
});

test("Toyota Supra images match the spoken Supra beat, not merely its brand",()=>{
 const q="How fast can sports cars go?";
 const beat="For example, a Toyota Supra can reach 155 mph.";
 assert.equal(relevance.hudHudPhotoIsRelevant("2024 Toyota Supra sports car",q,beat),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("2024 Toyota Corolla",q,beat),false);
 assert.equal(relevance.hudHudCarBrandMatches("Toyota Corolla Sedan","Toyota Supra"),false);
 assert.equal(relevance.hudHudSourceMatchesSubject("2024 Toyota Supra sports car","Toyota Supra"),true);
 const ranked=rank.rankHudHudImageResults([result("Toyota Corolla",0),result("Toyota Supra",1),result("Supra accessories",2)],"Toyota Supra");
 assert.deepEqual(ranked.map(item=>item.title),["Toyota Supra"]);
});

test("composite fruit/action queries never substitute an unrelated partial-match photo",()=>{
 const mix=rank.rankHudHudImageResults([
  result("Purple mango",0),result("Purple mango watermelon art",1),
  result("Yellow watermelon",2)
 ],"purple mango watermelon");
 assert.deepEqual(mix.map(item=>item.title),["Purple mango watermelon art"]);
 const location=rank.rankHudHudImageResults([
  result("Surfer on the ocean",0),result("Banana surfboard in Hawaii surfing contest",1)
 ],"banana surfing Hawaii");
 assert.deepEqual(location.map(item=>item.title),["Banana surfboard in Hawaii surfing contest"]);
});

test("real photos hydrate concurrently, but a blank source is never a huge full screen waiting slide",()=>{
 const hook=read("app/search/useHudHudTopicImages.ts");
 const component=read("app/components/HudHudLayeredPresentation.tsx");
 const homeCss=read("app/search/search-magnetic-home.css");
 const css=read("app/components/hudhud-layered-presentation.css");
 const imageRoute=read("app/api/web-search/images/route.ts");
 const askRoute=read("app/api/discover/ask/route.ts");
 const provider=read("lib/server/one-muslim-image-search.ts");
 assert.match(imageRoute,/const cached=cachedSearchImages\(query\)/);
 assert.match(askRoute,/const cached=cachedSearchImages\(presentation\.query\)/);
 assert.match(askRoute,/const found=cached\|\|await searchImages\(presentation\.query\)/);
 assert.ok(imageRoute.indexOf("const cached=cachedSearchImages(query)")<imageRoute.indexOf('claimSearchQuota(req,"images")'));
 assert.match(provider,/export function cachedSearchImages\(query:string\):ImageSearchResponse\|null/);
 assert.match(provider,/expires:Date\.now\(\)\+180_000/);
 assert.match(hook,/const inflight=new Map/);
 assert.match(hook,/if\(running\)return running/);
 assert.match(hook,/decision\.topics\.slice\(0,10\)/);
 assert.match(hook,/Math\.min\(3,subjects\.length\)/);
 assert.match(hook,/encodeURIComponent\(subject\)/);
 assert.doesNotMatch(hook,/encodeURIComponent\(question\)/);
 assert.match(component,/\.\.\.hudHudImageTopics\(question,line\.content\)\.slice\(1\)/);
 assert.match(component,/const hasLoadedPicture=Boolean\(photo&&/);
 assert.match(component,/photo&&hasLoadedPicture\?"photo":"none"/);
 assert.match(component,/img\.decode\(\)\.then\(ready\)/);
 assert.doesNotMatch(component,/Waiting for a matching sourced photo/);
 assert.match(homeCss,/During an answer, the photograph stays above membership/);
 assert.match(css,/\.hldDeck\[data-media="none"\] \.hldMedia\{display:none\}/);
 assert.match(css,/transition:opacity 1150ms/);
 assert.match(component,/HUDHUD_NARRATED_PHOTO_HOLD_MS/);
});
