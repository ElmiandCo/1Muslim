import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const gpu=read("app/components/HudHudNanoWebGL.tsx");
const fallback=read("app/components/HudHudNanoOrb.tsx");
const css=read("app/components/hudhud-nanotech-orb.css");
const preview=read("app/preview/nanotech-qibla/page.tsx");
test("Home uses the referenced liquid-glass pearl, not the dark solid planet",()=>{
 assert.match(gpu,/vec3 pearl=vec3\(\.983,\.989,1\.0\)/);
 assert.match(gpu,/Wide, feathered organic color streams/);
 assert.match(gpu,/float center=1\.0-smoothstep/);
 assert.doesNotMatch(gpu,/new THREE\.TorusGeometry|new THREE\.MeshPhysicalMaterial|0x263c99/);
 assert.match(fallback,/Broad, diffused moving gradients/);
 assert.doesNotMatch(fallback,/context\.ellipse\(0,0,radius\*\(\.91/);
 assert.match(css,/iridescent glass/);
});
test("one spherical orb responds instantly to user and HudHud voice with NO bird mode",()=>{
 const motion=read("app/lib/hudhud-orb-motion.mjs");
 assert.match(motion,/transcriptAgeMs<550/);
 assert.match(motion,/mode=userDetected\?"user":speaking\?"hudhud"/);
 assert.match(fallback,/hudHudOrbMotionScene/);
 assert.match(fallback,/hudHudOrbEase/);
 assert.match(gpu,/motion\.current/);
 assert.match(gpu,/uNarrator/);
 assert.match(gpu,/uUser/);
 assert.match(gpu,/onUnavailable/);
 assert.doesNotMatch(gpu,/birdRef|birdTarget|uMorph|targets\.set\(/);
 assert.doesNotMatch(fallback,/birdPoint|hnOrbBird|birdRef|wakeAt/);
 assert.doesNotMatch(motion,/bird\s*:/);
});
test("celebration description matches actual behavior and removes visual clutter",()=>{
 assert.match(preview,/stays a sphere at all times/);
 assert.match(preview,/No bird transformation or idle timeout/);
 assert.match(preview,/reactions=\{\[\]\}/);
});


test("Home idle pearl orb has NO white rectangular backing or border",()=>{
 const stage=read("app/search/SearchHudHudCardStack.tsx");
 const media=read("app/search/search-hudhud-cards.css");
 assert.match(stage,/data-nano-transparent=\{/);
 assert.match(stage,/backgroundColor:"transparent"/);
 assert.match(media,/\.shcPhotoFloat\[data-nano-transparent="true"\]\{/);
 assert.match(media,/background:none!important/);
 assert.match(media,/box-shadow:none!important/);
 assert.match(media,/\.hnOrbStage,/);
 assert.match(media,/\.hnOrbField::before\{/);
 // Explicit color request and answer media keep their own existing surfaces.
 assert.match(stage,/!hasReply&&!heldColorCue&&!directionMode/);
 assert.match(media,/not\(\.shcNanoIdleLayer\)/);
});
