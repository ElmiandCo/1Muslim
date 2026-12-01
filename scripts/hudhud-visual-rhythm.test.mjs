import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 chooseHudHudVisualRhythm,hudHudNoImageRequest,hudHudSafeIllustrationTopic
} from "../app/lib/hudhud-visual-rhythm.ts";

const read=(name)=>readFileSync(new URL("../"+name,import.meta.url),"utf8");

test("One answer can vary media-first, compact-photo, and split-story scenes",()=>{
 const sequence=[0,1,2,3,4,5].map(index=>chooseHudHudVisualRhythm("passage",index,6,true,240));
 assert.deepEqual(sequence,["cinematic","compact","split","cinematic","compact","split"]);
 assert.equal(chooseHudHudVisualRhythm("answer",1,3,true,80),"compact");
 assert.equal(chooseHudHudVisualRhythm("hadith",3,6,true,300),"compact");
 assert.equal(chooseHudHudVisualRhythm("verse",2,6,true,80),"reader");
 assert.equal(chooseHudHudVisualRhythm("results",2,6,true,80),"reader");
});

test("Explicit picture and gallery scenes retain source visuals",()=>{
 for(const kind of ["image","image-expanded","gallery","video","profile-avatar"])
  assert.equal(chooseHudHudVisualRhythm(kind,2,6,true,200),"cinematic");
 assert.equal(chooseHudHudVisualRhythm("passage",3,6,false,200),"reader");
 assert.equal(chooseHudHudVisualRhythm("passage",3,1,true,200),"compact");
 assert.equal(chooseHudHudVisualRhythm("passage",3,1,true,20),"cinematic");
});

test("Never use generic location, mosque or wildlife filler as a specific photo",()=>{
 for(const t of ["faith","unmatched","revelation","history","community","animals","sheba"])
  assert.equal(hudHudSafeIllustrationTopic(t,true,false),false,t);
 for(const t of ["cats","dogs","technology","sun","travel"])
  assert.equal(hudHudSafeIllustrationTopic(t,true,false),true,t);
 assert.equal(hudHudSafeIllustrationTopic("cats",false,false),false);
 assert.equal(hudHudSafeIllustrationTopic("cats",true,true),false);
});

test("No-photo commands suppress additional illustrative photo fallbacks",()=>{
 for(const q of ["No images, please","Text only","Without photos","Don't show pictures","Do not include visuals"])
  assert.equal(hudHudNoImageRequest(q),true,q);
 assert.equal(hudHudNoImageRequest("Show me a small cat photo"),false);
});

test("Search Home rhythm is driven by live storyboard without resetting speech",()=>{
 const code=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-visual-rhythm.css");
 assert.match(code,/const scenePosition=Math\.max\(0,Math\.min\(scenes\.length-1,storyboard\?\.sceneIndex\?\?0\)\)/);
 assert.match(code,/data-rhythm=\{rhythm\}/);
 assert.match(code,/chooseHudHudVisualRhythm\(/);
 assert.match(code,/hudHudSafeIllustrationTopic\(/);
 assert.match(code,/fallbackPhoto=\{presentationFallback\}/);
 assert.match(code,/onPause=\{onPause\} onPlayFrom=\{onPlayFrom\}/);
 assert.match(css,/\[data-rhythm="compact"\]/);
 assert.match(css,/\[data-rhythm="split"\]/);
 assert.match(css,/\[data-rhythm="reader"\]/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/\:has\(\.hldVerse\)/);
 assert.doesNotMatch(code,/images\.unsplash\.com\/photo-/);
});
