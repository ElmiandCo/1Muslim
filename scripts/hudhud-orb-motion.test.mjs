import test from "node:test";
import assert from "node:assert/strict";
import {hudHudOrbClamp,hudHudOrbMotionScene,hudHudOrbEase} from "../app/lib/hudhud-orb-motion.mjs";
test("recognition words create user motion; no words means no fake audio activity",()=>{
 const idle=hudHudOrbMotionScene({userSpeaking:true,transcript:"",transcriptAgeMs:10});
 assert.equal(idle.mode,"idle");assert.equal(idle.user,0);
 const speaking=hudHudOrbMotionScene({userSpeaking:true,transcript:"show me cats",transcriptAgeMs:120});
 assert.equal(speaking.mode,"user");assert.ok(speaking.user>.5);assert.equal(speaking.bird,1);
 const paused=hudHudOrbMotionScene({userSpeaking:true,transcript:"show me cats",transcriptAgeMs:501});
 assert.equal(paused.mode,"idle");assert.equal(paused.bird,0);
});
test("narrator motion is driven by real voice level, with explicit status and safe fallback",()=>{
 assert.equal(hudHudOrbMotionScene({speaking:true,soundLevel:.82}).mode,"hudhud");
 assert.ok(hudHudOrbMotionScene({speaking:true,soundLevel:.82}).hud>.8);
 assert.equal(hudHudOrbMotionScene({speaking:false,soundLevel:1}).hud,0);
 assert.equal(hudHudOrbMotionScene({processing:true}).mode,"processing");
 assert.equal(hudHudOrbMotionScene({processing:false}).mode,"idle");
});
test("user speech takes visual priority while HudHud yields; energy exits smoothly",()=>{
 const both=hudHudOrbMotionScene({userSpeaking:true,transcript:"wait",transcriptAgeMs:50,speaking:true,soundLevel:.9});
 assert.equal(both.mode,"user");assert.equal(both.hud,0);
 assert.ok(hudHudOrbEase(.9,0,16)<.9);
 assert.ok(hudHudOrbEase(.1,1,16)>.1);
 assert.equal(hudHudOrbClamp(NaN),0);
});


test("browser-detected speech creates a subtle user wave before words without showing an invented bird",()=>{
 const speechStart=hudHudOrbMotionScene({soundActive:true,transcript:"",transcriptAgeMs:Infinity,listening:true});
 assert.equal(speechStart.mode,"user");
 assert.ok(speechStart.user>.2);
 assert.equal(speechStart.bird,0);
 assert.equal(hudHudOrbMotionScene({soundActive:false,transcript:""}).mode,"idle");
});
