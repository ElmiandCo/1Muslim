import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
test("preserve latest production narration and display only one colorful user transcript",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/HudHudNumberedBeat/);
 assert.match(home,/HudHudSpokenLine/);
 assert.match(home,/\{!\(editorial&&commandCenter\)&&<p dir="auto"/);
 assert.match(home,/editorial&&commandCenter&&<HudHudUserIntentCanvas/);
 assert.match(home,/hudhud-voice-magnetic-upgrade\.css/);
});
test("permanent liquid-glass orb has no bird and follows consented user + HudHud speech",()=>{
 const orb=read("app/components/HudHudNanoOrb.tsx");
 const gpu=read("app/components/HudHudNanoWebGL.tsx");
 const voice=read("app/lib/hudhud-ai-voice-player.ts");
 assert.doesNotMatch(orb,/birdRef|birdPoint|wakeAt|hnOrbBird/);
 assert.doesNotMatch(gpu,/birdTarget|uMorph|birdRef/);
 assert.match(voice,/1muslim:hudhud:audio-bands/);
 assert.match(read("app/search/SearchMemberHome.tsx"),/1muslim:hudhud:user-sound-start/);
 assert.match(read("app/lib/use-hudhud-guest-voice-caption.ts"),/1muslim:hudhud:user-sound-start/);
});
test("no opaque rectangular orb backing; keep sourced photos, color, Qur'an and game stages",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/!heldColorCue&&!directionMode&&!requestedVerseKey/);
 assert.match(home,/data-nano-transparent=\{/);
 assert.doesNotMatch(home,/<HudHudPresentationOrb/);
 assert.match(home,/const techOrbOnly=techOrbVisible&&\(!hasReply\|\|/);
 assert.match(home,/data-nano-transparent=\{techOrbOnly\?"true":"false"\}/);
 assert.match(read("app/search/HudHudNumberedBeat.tsx"),/<HudHudNanoOrb speaking=\{speaking\}/);
 assert.match(read("app/search/search-hudhud-cards.css"),/ORB-ONLY LANDING/);
});
