import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {BOULEVARD,clampWalk} from "../app/lib/game-boulevard-configuration.ts";
test("daylight boulevard is traversable and bounded",()=>{
 assert.equal(BOULEVARD.daylight,true);
 assert.ok(BOULEVARD.playBounds.minZ<BOULEVARD.mosque.z+30);
 assert.deepEqual(clampWalk(999,-999),{x:BOULEVARD.playBounds.maxX,z:BOULEVARD.playBounds.minZ});
});
test("scene density and DPR are bounded for mobile",()=>{
 assert.ok(BOULEVARD.palmsPerSide>=10&&BOULEVARD.palmsPerSide<=20);
 assert.ok(BOULEVARD.paverRows*BOULEVARD.paverColumns<2100);
 assert.ok(BOULEVARD.phoneDpr<=1.5);
});
test("playable scene uses real geometry, daylight, shadows and controls",()=>{
 const s=readFileSync(new URL("../app/preview/cinematic-boulevard/BoulevardGame.tsx",import.meta.url),"utf8");
 for(const fragment of ["THREE.WebGLRenderer","ACESFilmicToneMapping","HemisphereLight","DirectionalLight","InstancedMesh","shadowMap.enabled=true","createExplorer","palmTree","mosque","createCity","groundVelocity","playCue","requestAnimationFrame(render)"]){assert.ok(s.includes(fragment),fragment)}
});
test("no unlicensed texture/audio downloads or fake static gameplay video",()=>{
 const s=readFileSync(new URL("../app/preview/cinematic-boulevard/BoulevardGame.tsx",import.meta.url),"utf8");
 assert.doesNotMatch(s,/https:\/\/|fetch\(|TextureLoader|\.mp4|\.glb/);
});
