import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("real Home HudHud voices drive a single integrated pearl orb, no extra microphone",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const orb=read("app/components/HudHudNanoOrb.tsx");
 const gpu=read("app/components/HudHudNanoWebGL.tsx");
 assert.match(home,/transcript=\{liveTranscript\}/);
 assert.match(home,/soundLevel=\{speaking\?audioBands\.peak:0\}/);
 assert.match(orb,/hudHudOrbMotionScene\(/);
 assert.match(orb,/data-voice-mode="idle"/);
 assert.match(orb,/hnOrbVoiceRings/);
 assert.match(gpu,/motion\.current/);
 assert.match(gpu,/uNarrator\.value=hud/);
 assert.match(gpu,/uUser\.value=user/);
 assert.doesNotMatch(orb,/getUserMedia\(/);
});
test("purple user and cyan narrator wave effects arrive, exit and support reduced motion",()=>{
 const css=read("app/components/hudhud-nanotech-orb.css");
 assert.match(css,/data-voice-mode="user"/);
 assert.match(css,/data-voice-mode="hudhud"/);
 assert.match(css,/@keyframes hnUserWave/);
 assert.match(css,/@keyframes hnHudWave/);
 assert.match(css,/transition:opacity \.42s/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/background:transparent!important/);
});
test("preview buttons actually animate incoming user words and narrator audio changes",()=>{
 const preview=read("app/preview/nanotech-qibla/page.tsx");
 assert.match(preview,/queue\(\(\)=>setDemoTranscript\(/);
 assert.match(preview,/window\.setInterval\(\(\)=>\{/);
 assert.match(preview,/transcript=\{userSpeaking\?demoTranscript:""\}/);
 assert.match(preview,/soundLevel=\{hudhudSpeaking\?demoEnergy:0\}/);
 assert.match(preview,/Play full voice exchange/);
 assert.match(preview,/CONVERSATION COMPLETE/);
 assert.match(preview,/aria-live="polite"/);
 assert.match(preview,/clearSequence\(\)/);
});

test("the Home never duplicates the top blue user transcript over editorial typography",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-voice-magnetic-upgrade.css");
 assert.match(home,/\{!\(editorial&&commandCenter\)&&<p dir="auto"/);
 assert.match(home,/editorial&&commandCenter&&<HudHudUserIntentCanvas/);
 assert.match(css,/physically remove old blue transcript/);
 assert.match(css,/padding-top:0!important/);
});
test("permanent orb has no idle bird morph or hidden animal image",()=>{
 const orb=read("app/components/HudHudNanoOrb.tsx");
 const gpu=read("app/components/HudHudNanoWebGL.tsx");
 const motion=read("app/lib/hudhud-orb-motion.mjs");
 assert.doesNotMatch(orb,/birdRef|hnOrbBird|birdPoint|wakeAt/);
 assert.doesNotMatch(gpu,/birdTarget|uMorph|birdRef/);
 assert.doesNotMatch(motion,/bird\s*:/);
 assert.match(orb,/voice-mode="idle"/);
});
