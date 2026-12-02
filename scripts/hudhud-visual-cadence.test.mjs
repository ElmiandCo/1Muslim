import assert from "node:assert/strict";
import test from "node:test";
import {HUDHUD_VISUAL_IDLE_MS,HUDHUD_NIGHT_LIGHT_MS,
 hudHudNextImageHoldMs,hudHudNightCueAt,hudHudShouldRotateImages} from "../app/lib/hudhud-visual-cadence.ts";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("visual beats mix storytelling with long undisturbed holds",()=>{
 const beats=Array.from({length:12},(_,index)=>hudHudNextImageHoldMs(index));
 assert.ok(beats.every(ms=>ms>=6000));
 assert.ok(beats.some(ms=>ms>=16000));
 assert.equal(beats[0],beats[6]);
 assert.equal(hudHudNextImageHoldMs(-50),beats[0]);
 assert.equal(HUDHUD_VISUAL_IDLE_MS,60_000);
 assert.equal(HUDHUD_NIGHT_LIGHT_MS,3_000);
});
test("nighttime is based on the visitor's local clock",()=>{
 assert.equal(hudHudNightCueAt(0),true);
 assert.equal(hudHudNightCueAt(5),true);
 assert.equal(hudHudNightCueAt(6),false);
 assert.equal(hudHudNightCueAt(12),false);
 assert.equal(hudHudNightCueAt(19),true);
 assert.equal(hudHudNightCueAt(24),false);
});
test("rotation never takes over manually selected, unsafe, or inaccessible media",()=>{
 const defaultConditions={hasMultipleRelevantImages:true,playing:true,paused:false,
  browsing:false,pinned:false,expanded:false,modalOpen:false,videoActive:false,
  scriptureActive:false,pageHidden:false,reducedMotion:false};
 assert.equal(hudHudShouldRotateImages(defaultConditions),true);
 for(const key of ["browsing","pinned","expanded","modalOpen","videoActive","scriptureActive","pageHidden","reducedMotion","paused"]){
  assert.equal(hudHudShouldRotateImages({...defaultConditions,[key]:true}),false,key);
 }
 assert.equal(hudHudShouldRotateImages({...defaultConditions,playing:false}),false);
 assert.equal(hudHudShouldRotateImages({...defaultConditions,hasMultipleRelevantImages:false}),false);
});
test("live slideshow retains source checks, pinned-photo override and quiet audio ownership",()=>{
 const comp=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 assert.match(comp,/hudHudShouldRotateImages/);
 assert.match(comp,/hudHudPhotoIsRelevant\(item\.title,visualQuestion/);
 assert.match(comp,/hudHudCarBrandMatches\(item\.title/);
 assert.match(comp,/hudHudApprovedPlaceVisual\(src,visualQuestion,line\.content\)/);
 assert.match(comp,/pinnedPhoto&&!blockedPhotos\.has\(pinnedPhoto\.src\)/);
 assert.match(comp,/HUDHUD_VISUAL_IDLE_MS/);
 assert.match(comp,/HUDHUD_NIGHT_LIGHT_MS/);
 assert.match(comp,/onDescribeMedia\("Sorry to interrupt/); // only on explicit button click
 assert.match(comp,/href="\/quran-library"/);
 assert.ok(comp.includes('href="/deepwatch?tab=quran"'),"must open actual Quran chapter video library");
 const deepwatch=read("app/deepwatch/page.tsx");
 assert.match(deepwatch,/requested\?\.toLowerCase\(\)==="quran"/);
 assert.match(deepwatch,/setTab\("Qur’an"\)/);
 assert.match(deepwatch,/tab==="Qur’an"&&<section className="deepwatchSurahLibrary"/);
 assert.match(css,/hldVerifiedPhotoDissolve 1s/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(comp,/new Audio\(.*thunder/i);
});
