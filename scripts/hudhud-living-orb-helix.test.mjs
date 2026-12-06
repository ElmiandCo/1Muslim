import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("living HudHud button has a transparent gold ring and a stationary tail beyond its edge",()=>{
 const code=read("app/components/HudHudChatLauncher.tsx");
 assert.match(code,/hh-orb-living-tail/);
 assert.match(code,/overflow:visible!important;border:1\.5px solid rgba\(197,158,73/);
 assert.match(code,/background:transparent!important/);
 assert.match(code,/window\.speechSynthesis\?\.speaking/);
 assert.match(code,/prefers-reduced-motion/);
 assert.doesNotMatch(code,/getUserMedia\(/);
});
test("Search Home retains one double helix and low-contrast, scroll-parallax depth orbs",()=>{
 const jsx=read("app/search/SearchCinematicRipples.tsx"),css=read("app/search/search-cinematic-black.css");
 assert.match(jsx,/smhFormHelix/);
 assert.doesNotMatch(jsx,/smhFormInfinity|smhFormFlower|smhFormOrbit/);
 for(const x of ["Near","Middle","Far"])assert.ok(jsx.includes("smhDepthOrb"+x));
 assert.match(css,/hhHelixPerspective/);
 assert.match(jsx,/requestAnimationFrame/);
 assert.match(css,/prefers-reduced-motion/);
});
