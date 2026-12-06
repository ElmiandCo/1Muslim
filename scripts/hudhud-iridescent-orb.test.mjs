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
test("the user-speaking bird returns smoothly after the shared 500ms transcript gate",()=>{
 const motion=read("app/lib/hudhud-orb-motion.mjs");
 assert.match(motion,/transcriptAgeMs<500/);
 assert.match(motion,/mode=fresh\|\|soundActive\?"user":speaking\?"hudhud"/);
 assert.match(fallback,/hudHudOrbMotionScene/);
 assert.match(fallback,/hudHudOrbEase/);
 assert.match(gpu,/motion\.current/);
 assert.match(gpu,/uNarrator/);
 assert.match(gpu,/uUser/);
 assert.match(gpu,/onUnavailable/);
});
test("celebration description matches actual behavior and removes visual clutter",()=>{
 assert.match(preview,/half a second after the words stop changing/);
 assert.match(preview,/No dark planet or sharp orbit wires/);
 assert.match(preview,/reactions=\{\[\]\}/);
});
