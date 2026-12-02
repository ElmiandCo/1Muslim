import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {rankHudHudImageResults}=hudHudMediaTestModules().rank;
import {imageQueryFromHudHud} from "../app/lib/hudhud-presentation.ts";
import {buildHudHudStoryboard} from "../app/lib/hudhud-storyboard.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const photo=(title,source="unsplash.com",width=1900,height=1300)=>({
 title,pageUrl:"https://"+source+"/photos/"+encodeURIComponent(title.replaceAll(" ","-")),
 imageUrl:"https://images."+source+"/photo/"+encodeURIComponent(title.replaceAll(" ","-"))+".jpg",
 thumbnailUrl:"https://images."+source+"/thumb/"+encodeURIComponent(title.replaceAll(" ","-"))+".jpg",
 source,width,height
});

test("real image search ranks topical accuracy over an unrelated gorgeous photo",()=>{
 const wrong=photo("Yellow Mercedes-Benz sports car driving highway","unsplash.com",2800,1900);
 const right=photo("Jerusalem Old City and Dome of the Rock at sunset","commons.wikimedia.org",1800,1200);
 const found=rankHudHudImageResults([wrong,right],"Jerusalem");
 assert.equal(found[0].title,right.title);
 assert.equal(found.some(x=>x.title===wrong.title),false);
 assert.deepEqual(rankHudHudImageResults([wrong],"Jerusalem"),[]);
});

test("specific make/model/year/color are mandatory; wrong luxury car never substitutes",()=>{
 const wrong=photo("Yellow Mercedes AMG 2017");
 const wrongYear=photo("2015 white Range Rover Sport");
 const wrongColor=photo("2017 black Range Rover Sport");
 const correct=photo("2017 white Range Rover Sport front view","commons.wikimedia.org",1400,900);
 const found=rankHudHudImageResults([wrong,wrongYear,wrongColor,correct],"2017 white Range Rover");
 assert.deepEqual(found.map(x=>x.title),[correct.title]);
});
test("a high-quality photo wins over weak thumbnails when both depict the subject",()=>{
 const tiny=photo("Golden retriever dog outdoors","unsplash.com",250,170);
 const sharp=photo("Golden retriever dog portrait","unsplash.com",2300,1600);
 const found=rankHudHudImageResults([tiny,sharp],"dog");
 assert.equal(found[0].title,sharp.title);
 assert.equal(found.length,2);
});
test("voice request phrasing asks for Jerusalem photos without capturing unrelated mention",()=>{
 assert.equal(imageQueryFromHudHud("I was thinking I wanted to see a picture of Jerusalem"),"Jerusalem");
 assert.equal(imageQueryFromHudHud("Could you show me a picture of a dog"),"dog");
 assert.equal(imageQueryFromHudHud("Please do not show me a picture of Jerusalem"),null);
 assert.equal(imageQueryFromHudHud("I saw a picture of Jerusalem yesterday"),null);
});

test("image-only assistant answer is hero photo -> same photo expands -> swipeable other photos",()=>{
 const first=photo("Jerusalem Old City and Dome of the Rock");
 const more=photo("Jerusalem Western Wall");
 const third=photo("Jerusalem City skyline");
 const single=buildHudHudStoryboard({role:"assistant",content:"Let's explore Jerusalem.",
  presentation:{kind:"image",query:"Jerusalem"},images:[first]});
 assert.deepEqual(single.map(s=>s.kind),["image","image-expanded"]);
 assert.equal(single[0].image.imageUrl,single[1].image.imageUrl);
 assert.doesNotMatch(single.map(s=>s.narration).join(" "),/here is (?:an )?image/i);
 const story=buildHudHudStoryboard({role:"assistant",content:"Let's explore Jerusalem.",
  presentation:{kind:"image",query:"Jerusalem"},images:[first,more,third]});
 assert.deepEqual(story.map(s=>s.kind),["image","image-expanded","gallery"]);
 assert.equal(story[1].image.imageUrl,more.imageUrl,"the second source image expands");
 assert.deepEqual(story[2].images.map(x=>x.title),[third.title]);
 assert.equal(story[0].narration,"Here is Jerusalem.");
});
test("full HudHud reuses one image DOM while caption slides away and next gallery enters horizontally",()=>{
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 const css=read("app/hudhud/hudhud-storyboard.css");
 assert.match(stage,/scene.kind==="image"\|\|scene.kind==="image-expanded"/);
 assert.match(stage,/hudStoryHeroExpanded/);
 assert.match(stage,/hudStoryHeroDescription/);
 assert.match(stage,/\?"hero":sceneIndex/);
 assert.match(stage,/\{latest&&visible&&!busy&&<div/);
 assert.match(css,/\.hudStoryHeroExpanded>img/);
 assert.match(css,/height \.78s cubic-bezier/);
 assert.match(css,/\.hudStoryHeroExpanded \.hudStoryHeroDescription/);
 assert.match(css,/transform:translateY\(50px\)/);
 assert.match(css,/@keyframes hudStoryGalleryEnter/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
test("signed-in Search Home gets the exact same sourced slideshow, per-scene audio and swipe gallery",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const provider=read("app/profile/ProfileImmersiveStage.tsx");
 assert.match(home,/playHomeImageStory=\(line:HudHudLine,index:number,startAt=0\)/);
 assert.match(home,/const scenes=buildHudHudStoryboard\(line\)/);
 assert.match(home,/const played=await player\.play\(scene\.narration/);
 assert.doesNotMatch(home,/await player\.playTransitionWhoosh\(\)/);
 assert.match(home,/await wait\(storySceneHoldMs\(scene\)\)/);
 assert.match(home,/onBoundary:char/);
 assert.match(home,/homeSceneWait\.current\?\.\(\)/);
 assert.match(home,/storyboard=\{homeStoryboard\}/);
 assert.match(home,/onStoryboardInterrupt=\{stopAudio\}/);
 assert.match(provider,/onReplyRef\.current\?\.\(assistant\.content,assistant,next\.length-1\)/);
 assert.match(provider,/onStoryboardReplay=\{onStoryboardReplay\}/);
 assert.match(provider,/ai\.images/);
 const route=read("app/api/discover/ask/route.ts");
 assert.match(route,/rankHudHudImageResults\(found\.results,presentation\.query\)/);
 assert.match(route,/const images=ranked\.filter/);
 assert.doesNotMatch(route,/Swipe to see more, or tap one for details/);
});
