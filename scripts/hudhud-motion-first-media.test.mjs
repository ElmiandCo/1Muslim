import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("four real media providers, G-rated verified GIPHY, no client API keys",()=>{
 const server=read("lib/server/hudhud-public-motion.ts");
 const client=read("app/search/useHudHudPublicMotion.ts");
 for(const provider of ["api.pexels.com/v1/videos/search","pixabay.com/api/videos/",
  "commons.wikimedia.org/w/api.php","api.giphy.com/v1/gifs/search"])
  assert.ok(server.includes(provider),provider);
 for(const key of ["PEXELS_API_KEY","PIXABAY_API_KEY","GIPHY_API_KEY"])
  assert.ok(server.includes("process.env."+key),key);
 assert.match(server,/rating:"g"/);
 assert.match(server,/v\.user\?\.is_verified/);
 assert.match(server,/hudHudSourceMatchesSubject\(item.title,subject\)/);
 assert.match(server,/hudHudNamedBirdCaption\(subject\)/);
 assert.match(server,/exactBird&&!exactBird.test\(item.title\)/);
 assert.match(server,/moderateHudHudPublicImages\(imageInputs\)/);
 assert.match(server,/cachedHudHudPublicMotion/);
 assert.match(client,/useHudHudPublicMotion/);
 assert.doesNotMatch(client,/process\.env|api\.giphy|api\.pexels|pixabay\.com\/api/);
});

test("no private speech, unsafe content or unlicensed Commons sources enter motion",()=>{
 const server=read("lib/server/hudhud-public-motion.ts");
 const route=read("app/api/hudhud/public-motion/route.ts");
 const policy=read("app/lib/hudhud-motion-policy.ts");
 assert.match(policy,/my\|mine\|our\|ours\|private/);
 assert.match(policy,/no\\s\+\(\?:images\?/);
 assert.match(server,/hudHudPublicMotionQuery\(raw:string\)/);
 assert.match(server,/private\|confidential\|password\|passcode/);
 assert.match(server,/horror\|scary\|monster\|demon/);
 assert.match(server,/CC0\|CC BY/);
 assert.match(server,/LicenseShortName/);
 assert.match(server,/!Number\.isFinite\(meta\.size\)/);
 assert.match(server,/25_000_000/);
 assert.match(server,/video\/mp4/);
 assert.match(server,/GIPHY.+/);
 assert.match(route,/claimSearchQuota\(req,"images"\)/);
 assert.doesNotMatch(route,/process\.env|rawTranscription|user\.email|cookies\(/);
});

test("motion-first replacement never moves Home UI or starts a second slideshow",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 const stage=read("app/components/HudHudMotionOverlay.tsx");
 const css=read("app/components/hudhud-motion-overlay.css");
 assert.match(home,/className="shcPhotoFloat"/);
 assert.match(home,/<HudHudMotionOverlay subject=\{motionSubject\}/);
 assert.match(home,/hudHudMayPresentPublicMotion\(question\)/);
 assert.match(layered,/hudHudMayPresentPublicMotion\(question\)/);
 assert.match(home,/!presentationVisible&&galleryPage===0/);
 assert.match(home,/motionEnabled=\{motionAllowed&&presentationVisible\}/);
 assert.match(layered,/hudHudPublicBeatFocus\(scene\?\.narration\|\|""\)\?\.query/);
 assert.match(layered,/activeMotionSubject=syncedCue\?\.query/);
 assert.match(layered,/<HudHudMotionOverlay subject=\{activeMotionSubject\} enabled=\{motionActive\}/);
 assert.match(layered,/!pinnedPhoto&&!browsing&&!mediaExpanded/);
 assert.match(layered,/!showVideo&&!videoPlaying&&!videoMode/);
 assert.match(home,/className="shcTierChooser"/);
 assert.match(home,/className="shcRestoredCommandDock"/);
 assert.match(stage,/muted playsInline autoPlay preload/);
 assert.doesNotMatch(stage,/autoPlay loop/);
 assert.match(stage,/motion\.kind==="gif"\?duration/);
 assert.match(stage,/remaining-1/);
 assert.match(stage,/onPlaying=\{\(\)=>/);
 assert.match(stage,/onEnded=\{finish\}/);
 assert.match(stage,/onError=\{finish\}/);
 assert.match(stage,/prefers-reduced-motion: reduce/);
 assert.match(stage,/visibilitychange/);
 assert.match(css,/position:absolute;inset:0/);
 assert.match(css,/transition:opacity 1000ms/);
 assert.match(css,/data-provider="GIPHY"/);
 assert.doesNotMatch(css,/position:fixed|100vw|100dvh|z-index:9999/);
 assert.doesNotMatch(stage,/new Audio\(|SpeechRecognition|setInterval\(/);
});
