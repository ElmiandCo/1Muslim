import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HOME_SKY_LINES,HOME_SKY_VECTORS,homeSkyPose,projectHomeSky,homeWaveEnergy,deformHomeStrand} from "../app/search/home-cinematic-sky.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("Night Home rotates real catalog geometry without distorting source positions",()=>{
 assert.ok(HOME_SKY_VECTORS.length>500&&HOME_SKY_VECTORS.length<2000);
 assert.ok(HOME_SKY_LINES.length>89&&HOME_SKY_LINES.every(l=>l.length>=2&&l.every(i=>Number.isInteger(i)&&i>=0&&i<HOME_SKY_VECTORS.length)));
 assert.ok(HOME_SKY_VECTORS.every(v=>Math.abs(Math.hypot(...v)-1)<1e-10));
 const p=homeSkyPose(0,800),q=homeSkyPose(800,800);
 assert.equal(q.yaw-p.yaw,38);assert.ok(q.near<q.middle&&q.middle<q.far);
 const a=projectHomeSky([[1,0,0],[-1,0,0],[0,1,0]],0,0,400,800);
 assert.deepEqual(a[0],{x:200,y:400,visible:true});assert.equal(a[1].visible,false);assert.equal(a[2].visible,false);
 assert.equal(projectHomeSky(HOME_SKY_VECTORS,NaN,0,400,800).length,0);
 const frame=projectHomeSky(HOME_SKY_VECTORS,p.yaw,p.tilt,400,800);
 assert.ok(frame.some(v=>v.visible)&&frame.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)));
});
test("Fluid strands bend locally and settle exactly; transient taps cannot delete the backdrop",()=>{
 const d="M210 0 C590 90 590 210 210 300 S210 510 590 600";
 assert.equal(deformHomeStrand(d,300,150,0),d);
 assert.notEqual(deformHomeStrand(d,300,150,homeWaveEnergy(130)),d);
 assert.equal(deformHomeStrand(d,300,150,homeWaveEnergy(1100)),d);
 assert.equal(deformHomeStrand(d,1e6,1e6,1),d);assert.equal(homeWaveEnergy(-1),0);
 const source=read("app/search/SearchCinematicRipples.tsx"),css=read("app/search/search-cinematic-black.css");
 assert.ok(source.includes("ripples.childElementCount>=4")&&!source.includes("layer.firstElementChild")&&!source.includes("layer.replaceChildren"));
 assert.ok(source.includes("stopBend()")&&source.includes("document.hidden")&&source.includes("window.clearInterval(skyTimer)"));
 assert.ok(source.includes('data-sky-geometry="J2000"')&&source.includes('ref={helixRef}'));
 assert.ok(css.includes("hhAmbientFilament")&&css.includes("data-ambient-paused=true")&&css.includes("prefers-reduced-motion:reduce"));
});
