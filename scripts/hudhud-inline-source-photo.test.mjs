import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {subject,relevance,scene,mediaCopy,rank}=hudHudMediaTestModules();
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("Lamborghinis are searched as the exact car brand, not a Ford Mustang",()=>{
 const q="Show me photos of Lamborghinis";
 assert.equal(subject.hudHudImageSubject(q),"Lamborghini");
 assert.equal(subject.hudHudImageTopics(q,"3. Lamborghini Urus and Lamborghini Aventador.").includes("Lamborghini Urus"),true);
 assert.equal(relevance.hudHudCarBrandMatches("Ford Mustang Shelby on a road",q),false);
 assert.equal(relevance.hudHudPhotoIsRelevant("Ford Mustang Shelby on a road",q,"Lamborghini Urus"),false);
 assert.equal(relevance.hudHudPhotoIsRelevant("Lamborghini Urus parked outdoors",q,"Lamborghini Urus"),true);
 assert.equal(relevance.hudHudCarBrandMatches("Lamborghini Aventador","Lamborghini Urus"),false);
 assert.equal(relevance.hudHudCarBrandMatches("Lamborghini Urus 2024","Lamborghini Urus"),true);
 const items=["Lamborghini Urus parked outdoors","Ford Mustang Shelby on a road"].map((title,index)=>({
  title,imageUrl:"https://example.org/"+index+".jpg",thumbnailUrl:"https://example.org/"+index+".jpg",
  pageUrl:"https://example.org/cars/"+index,source:"example.org",width:1200,height:900
 }));
 const images=rank.rankHudHudImageResults(items,"Lamborghini Urus");
 assert.equal(images.length,1);
 assert.equal(images[0].title,"Lamborghini Urus parked outdoors");
 const selected=scene.selectHudHudScenePhoto(items,"3. Lamborghini Urus",q);
 assert.equal(selected?.title,"Lamborghini Urus parked outdoors");
});

test("Raw image markdown is removed from narration; thumbnails are separate trusted media",()=>{
 const raw="3. ![Lamborghini Urus](https://images.unsplash.com/photo-1517841905240-472988babdf9)\n\nLet me know if you want more details about Lamborghinis!";
 const cleaned=mediaCopy.cleanHudHudPresentationText(raw);
 assert.match(cleaned,/3\. Lamborghini Urus/);
 assert.doesNotMatch(cleaned,/https?:\/\/|!\[/);
 const route=read("app/api/discover/ask/route.ts");
 assert.match(route,/answer=cleanHudHudPresentationText\(text\.trim\(\)\)/);
});

test("Inline image tap promotes photo into existing hero without navigation or card remount",()=>{
 const component=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 assert.match(component,/const \[pinnedPhoto,setPinnedPhoto\]/);
 assert.match(component,/useHudHudSinglePhotoDirector\(\{/);
 assert.match(component,/pinned:pinnedPhoto&&!blockedPhotos\.has\(pinnedPhoto\.src\)/);
 assert.match(component,/className=\{"hldInlinePhoto"/);
 assert.match(component,/setPinnedPhoto\(\{\s*src:original/);
 assert.match(component,/setPinnedPhoto\(null\)/);
 assert.match(component,/Resume auto photos/);
 assert.match(component,/hldPhotoCrossfade/);
 assert.match(css,/\.hldInlinePhotoRow/);
 assert.match(css,/\.hldDeck\[data-media="none"\] \.hldMedia\{display:none\}/);
 assert.doesNotMatch(component,/\|\|"Your story"/);
});

test("Unverified scene imagery never replaces a named car with a different one",()=>{
 const component=read("app/components/HudHudLayeredPresentation.tsx");
 const tier=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(component,/hudHudCarBrandMatches\(item\.title,beat\)/);
 assert.match(component,/const lastRelevantPhoto=currentNamedPlace\|\|currentBrand\|\|activeBeatCategory==="unmatched"\?null/);
 assert.match(tier,/HOME_AMBIENT_PHOTOS\.filter\(photo=>/);
 assert.doesNotMatch(tier,/useHomeInterestReel\(/);
  assert.match(tier,/const basePhotoUrl=displayedPreview\?/);
  assert.match(tier,/hasReply\?\(manualPhoto\?photoUrl:directedUrl\|\|photoUrl\):\s*preparing\|\|question\.trim\(\)\|\|privateConversation\|\|rapidPhotoSubject\?null:galleryPhoto\.imageUrl/);
});
