import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const css=readFileSync(new URL("../app/hudhud/hudhud-ambient-motion.css",import.meta.url),"utf8");
const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
const original=readFileSync(new URL("../app/hudhud/hudhud.css",import.meta.url),"utf8");

test("continuous atmosphere is isolated in HudHud without changing app behavior",()=>{
 assert.ok(page.startsWith('"use client";'));
 assert.match(page,/import "\.\/hudhud\.css";\s*import "\.\/hudhud-ambient-motion\.css";/);
 assert.match(page,/<HudHudPresentationAtmosphere\/>/);
 assert.match(page,/<HudHudWelcome\/>/);
 assert.match(page,/<HudHudFocusStage\b/);
 assert.match(css,/\.hudPage \.hudPresentationAtmosphere/);
 assert.doesNotMatch(css,/(?:url\(|@import|<script|position\s*:\s*fixed)/);
});
test("three independent, soft continuous particle and wave depths",()=>{
 for(const selector of [".hudPresentationAura",".hudPresentationOrbit",".hudPresentationWaveFar",
  ".hudPresentationWaveNear",".hudPresentationParticles::before",
  ".hudPresentationParticles>i",".hudPresentationParticles::after"]){
  assert.ok(css.includes(selector),selector);
 }
 for(const key of ["hudAmbientLightDrift","hudAmbientHaloBreathe","hudAmbientOrbitGlide",
  "hudAmbientDistantWave","hudAmbientNearWave","hudAmbientFarDust",
  "hudAmbientFloatingParticle","hudAmbientNearDust"]){
  assert.match(css,new RegExp("@keyframes\\s+"+key+"\\b"),key);
  if(key==="hudAmbientFloatingParticle")assert.match(css,/animation-name:hudAmbientFloatingParticle/);
  else assert.match(css,new RegExp("animation:"+key+"\\s+\\d+s[^;]*infinite\\s+alternate"),key);
 }
 assert.match(page,/animationDuration:\(18\+\(index%5\)\*2\.8\)\+"s"/);
 assert.match(css,/pointer-events:none/);
 assert.match(original,/\.hudPage \.hudFocusContent/);
});
test("reduced motion, slow update and forced-colors disable decoration",()=>{
 assert.match(css,/@media\(prefers-reduced-motion:reduce\),\(update:slow\)/);
 assert.match(css,/animation:none!important/);
 assert.match(css,/will-change:auto!important/);
 assert.match(css,/@media\(forced-colors:active\)/);
 assert.match(css,/display:none!important/);
});
