import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gameAvatarPose,drawGameMan} from "../app/lib/game-avatar-rig.ts";
import {NABAWI_CENTER,NABAWI_GATES,NABAWI_SOLIDS,NABAWI_WALLS,
  drawNabawiLandmark,findNabawiGate} from "../app/lib/game-nabawi-landmark.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("adult avatar flight, banking, takeoff, hover, landing and walking poses are distinct and finite",()=>{
 const base={timeMs:1000,moving:0,turning:0,flying:false,boost:false,
  verticalSpeed:0,takeoffProgress:1,landingProgress:1,shooting:false};
 const idle=gameAvatarPose(base),walking=gameAvatarPose({...base,moving:.95});
 const hover=gameAvatarPose({...base,flying:true});
 const flying=gameAvatarPose({...base,flying:true,moving:1,boost:true,verticalSpeed:5,turning:1.5});
 const takeoff=gameAvatarPose({...base,flying:true,takeoffProgress:0,moving:.5});
 const landing=gameAvatarPose({...base,landingProgress:0,moving:.7});
 assert.equal(idle.strideAmount,0);
 assert.ok(walking.strideAmount>0);
 assert.ok(hover.pitch<flying.pitch);
 assert.ok(flying.bank>hover.bank);
 assert.ok(takeoff.kneeBend>hover.kneeBend);
 assert.ok(landing.kneeBend>idle.kneeBend);
 assert.ok(flying.flightTrail>.9);
 for(const pose of [idle,walking,hover,flying,takeoff,landing])
  for(const value of Object.values(pose))
   if(typeof value==="number")assert.ok(Number.isFinite(value));
});
test("the new man is an actual articulated 3D rig with visible face, limbs and mobile LOD",()=>{
 for(const detail of ["full","medium","low"]){
  const spheres=[],limbs=[];
  const callbacks={
   sphere:(...args)=>spheres.push(args),
   limb:(...args)=>limbs.push(args)
  };
  const pose=gameAvatarPose({timeMs:1500,moving:.75,turning:.6,flying:true,boost:true,
   verticalSpeed:3,takeoffProgress:.9,landingProgress:1,shooting:true});
  drawGameMan(callbacks,{x:3,y:10,z:-5,yaw:.67,suitColor:[.1,.55,.4]},pose,1500,detail);
  assert.ok(spheres.length>=17,`missing adult anatomy at ${detail}`);
  assert.ok(limbs.length>=8,`missing articulated arms/legs at ${detail}`);
  assert.ok(spheres.every(a=>a.slice(0,6).every(Number.isFinite)));
  assert.ok(limbs.every(a=>a[0].every(Number.isFinite)&&a[1].every(Number.isFinite)));
 }
});
test("six mosque entrances correspond to actual walkable collision gaps, and near gate labels",()=>{
 assert.equal(NABAWI_GATES.length,6);
 for(const gate of NABAWI_GATES){
  assert.equal(findNabawiGate(gate.x,gate.z,2)?.name,gate.name);
  assert.equal(NABAWI_WALLS.some(s=>Math.abs(gate.x-s.x)<=s.hx+.45&&
    Math.abs(gate.z-s.z)<=s.hz+.45),false,`gate blocked by wall: ${gate.name}`);
 }
 assert.ok(NABAWI_SOLIDS.length>=12);
 assert.equal(findNabawiGate(0,0,2),null);
});
test("architectural illustration is culled at distance and produces structured geometry nearby",()=>{
 const near=[],far=[];
 const draw=(arr)=>(...args)=>arr.push(args);
 drawNabawiLandmark(draw(near),draw(near),NABAWI_CENTER.x,NABAWI_CENTER.z,4000);
 drawNabawiLandmark(draw(far),draw(far),10000,10000,4000);
 assert.ok(near.length>90,"masjid should have many detailed visible elements");
 assert.equal(far.length,0,"far landmarks should not cost GPU draw calls");
 assert.ok(near.every(entry=>entry.slice(0,6).every(Number.isFinite)));
});
test("existing worlds, prayer, non-destructible mosque, visible portal options and explosive FX survive",()=>{
 const src=read("app/components/SharedGameLobby.tsx");
 const css=read("app/components/SharedGameLobby.module.css");
 for(const text of ["drawGameMan(","gameAvatarPose(","drawNabawiLandmark(","NABAWI_SOLIDS",
  "shotFx.current","hitArchitecture(id,shot)","building-","WORLDS.map(w",
  "Time of Moses","Time of Jesus","prayerPosture","jurassicWorldRef","futureWorldRef",
  "onPointerCancel={cancel}"])
  assert.ok(src.includes(text),text);
 assert.match(src,/available:false,description:"World integration in progress"/);
 assert.match(src,/if\(!WORLD_TRAVEL\[world\]\.available\)return/);
 assert.match(src,/Math\.hypot\(local\.current\.x-NABAWI_CENTER\.x,local\.current\.z-NABAWI_CENTER\.z\)<69/);
 assert.match(css,/\.root\[data-embedded="true"\] > :not\(canvas\):not\(\.modal\):not\(\.portalTransition\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
