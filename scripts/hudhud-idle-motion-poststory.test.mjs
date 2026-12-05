import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudIdleMotionSubject,hudHudIsCuratedIdleMotionSubject,
 HUDHUD_IDLE_MOTION_SUBJECTS} from "../app/lib/hudhud-idle-motion-deck.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("idle deck is varied, curated, public, and never uses speech history",()=>{
 assert.ok(Object.keys(HUDHUD_IDLE_MOTION_SUBJECTS).length>=12);
 assert.equal(hudHudIdleMotionSubject("Mountain landscapes"),"mountain landscape");
 assert.equal(hudHudIdleMotionSubject("Architecture and Qibla stories"),"mosque architecture");
 assert.equal(hudHudIdleMotionSubject("unknown personal prompt"),null);
 assert.equal(hudHudIsCuratedIdleMotionSubject("ocean waves"),true);
 assert.equal(hudHudIsCuratedIdleMotionSubject("my phone number"),false);
 assert.equal(hudHudIsCuratedIdleMotionSubject("private email"),false);
});

test("landing has real immediate visual movement, not a brand film",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-idle-motion.css");
 assert.match(home,/data-idle-motion=\{idleMotionActive\?"true":"false"\}/);
 assert.match(home,/shcIdleMotionBackdrop/);
 assert.match(home,/hudHudIdleMotionSubject\(galleryPhoto\.title\)/);
 assert.match(home,/idleMode=\{idleMotionActive\}/);
 assert.match(home,/idleClipStarted\.current\|\|Date\.now\(\)-shownAt<18000/);
 assert.match(home,/onComplete=\{idleMotionActive\?\(\)=>\{if\(!document\.hidden\)cycleIdlePhoto\(1\)\}/);
 assert.match(css,/@keyframes hudHudIdleMotionDrift/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(home,/!hasReply&&!question\.trim\(\)&&!liveTranscript\.trim\(\)&&<SearchLandingVideoIntro/);
});

test("one full narrated completion -> six-second original hold -> ad once -> idle",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const ad=read("app/search/SearchLandingVideoIntro.tsx");
 assert.match(home,/lastBrandedStory\.current!==completedPresentation\.at/);
 assert.match(home,/setPostStoryAdAt\(completedPresentation\.at\)/);
 assert.match(home,/HUDHUD_COMPLETED_STORY_HOLD_MS/);
 assert.match(home,/requestPresentationReset\(\)/);
 assert.match(home,/postStoryAdAt!==null&&!hasReply&&!preparing&&!question\.trim\(\)/);
 assert.match(home,/SearchLandingVideoIntro key=\{postStoryAdAt\}/);
 assert.match(home,/onComplete=\{\(\)=>setPostStoryAdAt\(null\)\}/);
 assert.match(home,/postStoryAdAt===null/);
 assert.match(ad,/const INTRO_MS=5000/);
 assert.match(ad,/onEnded=\{finish\}/);
 assert.match(ad,/complete\.current\?\.\(\)/);
});

test("GIF/video has no loop; fades one second BEFORE natural end and never freezes",()=>{
 const clip=read("app/components/HudHudMotionOverlay.tsx");
 const css=read("app/components/hudhud-motion-overlay.css");
 assert.doesNotMatch(clip,/(?:autoPlay|playsInline)\s+loop/);
 assert.doesNotMatch(clip,/\sloop\s/);
 assert.match(clip,/motion\.kind==="gif"\?duration/);
 assert.match(clip,/remaining-1/);
 assert.match(clip,/onTimeUpdate=\{event=>/);
 assert.match(clip,/onEnded=\{finish\}/);
 assert.match(clip,/onStalled=\{\(\)=>/);
 assert.match(clip,/onCompleteRef\.current\?\.\(\)/);
 assert.match(css,/data-active="fading"/);
 assert.match(css,/transition:opacity 1000ms/);
});

test("curated idle never burns search quota, but user queries still do",()=>{
 const route=read("app/api/hudhud/public-motion/route.ts");
 const hook=read("app/search/useHudHudPublicMotion.ts");
 assert.match(route,/req\.nextUrl\.searchParams\.get\("idle"\)==="1"/);
 assert.match(route,/hudHudIsCuratedIdleMotionSubject\(topic\)/);
 assert.match(route,/if\(!curatedIdle\)\{/);
 assert.match(route,/claimSearchQuota\(req,"images"\)/);
 assert.match(hook,/idleMode\?"&idle=1":""/);
});

test("membership controls, mic and speech shelf still belong to existing Home",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/HudHudSpeechShelf/);
 assert.match(home,/shcSpeechWindow/);
 assert.match(home,/className="shcTierChooser"/);
 assert.match(home,/onMessengerMicrophone/);
 assert.match(home,/onCommandCenterTap/);
 assert.match(home,/className="shcPhotoFloat"/);
});
