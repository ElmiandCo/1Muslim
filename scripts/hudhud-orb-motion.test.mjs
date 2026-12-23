import "./hudhud-conversation-home.test.mjs";
import test from "node:test";
import "./hudhud-interactive-flight.test.mjs";
import assert from "node:assert/strict";
import {hudHudOrbClamp,hudHudOrbMotionScene,hudHudOrbEase} from "../app/lib/hudhud-orb-motion.mjs";
test("no bird, no timed morph: user speech intensifies the ONE permanent pearl",()=>{
 const idle=hudHudOrbMotionScene({userSpeaking:true,transcript:"",transcriptAgeMs:10});
 assert.equal(idle.mode,"idle");assert.equal(idle.user,0);
 const speaking=hudHudOrbMotionScene({userSpeaking:true,transcript:"show me cats",transcriptAgeMs:120});
 assert.equal(speaking.mode,"user");assert.ok(speaking.user>.5);
 assert.equal("bird" in speaking,false);
 const paused=hudHudOrbMotionScene({userSpeaking:true,transcript:"show me cats",transcriptAgeMs:551});
 assert.equal(paused.mode,"idle");
 assert.equal("bird" in paused,false);
});
test("narrator motion responds to the real PCM meter with safe native-TTS fallback",()=>{
 assert.equal(hudHudOrbMotionScene({speaking:true,soundLevel:.82}).mode,"hudhud");
 assert.ok(hudHudOrbMotionScene({speaking:true,soundLevel:.82}).hud>.8);
 assert.equal(hudHudOrbMotionScene({speaking:false,soundLevel:1}).hud,0);
 assert.equal(hudHudOrbMotionScene({processing:true}).mode,"processing");
 assert.equal(hudHudOrbMotionScene({processing:false}).mode,"idle");
});
test("actual recognized user speech takes priority; waves ease in and out",()=>{
 const both=hudHudOrbMotionScene({userSpeaking:true,transcript:"wait",transcriptAgeMs:50,speaking:true,soundLevel:.9});
 assert.equal(both.mode,"user");assert.equal(both.hud,0);
 assert.ok(hudHudOrbEase(.9,0,16)<.9);
 assert.ok(hudHudOrbEase(.1,1,16)>.1);
 assert.equal(hudHudOrbClamp(NaN),0);
});
test("speech-start events activate visualizer before words, without fake microphone RMS",()=>{
 const speechStart=hudHudOrbMotionScene({soundActive:true,transcript:"",transcriptAgeMs:Infinity});
 assert.equal(speechStart.mode,"user");
 assert.ok(speechStart.user>.4);
 assert.equal("bird" in speechStart,false);
 assert.equal(hudHudOrbMotionScene({soundActive:false,transcript:""}).mode,"idle");
});
