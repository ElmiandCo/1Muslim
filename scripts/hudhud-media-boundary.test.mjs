import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudMediaBoundaryDrop} from "../app/lib/hudhud-media-boundary.ts";
const input=({x=0,y=0,curX=0,curY=0,top=100,height=400,cardTop=115,cardHeight=270,rowBottom=500}={})=>({
 desired:{x,y},current:{x:curX,y:curY},
 stage:{top,height},card:{top:cardTop,height:cardHeight},boundaryY:rowBottom
});

test("photo stays where released in the open zone, close to pricing",()=>{
 const original=hudHudMediaBoundaryDrop(input({x:.15,y:.12}));
 assert.equal(original.resetToOrigin,false);
 assert.deepEqual(original.point,{x:.15,y:.12});
 const near=hudHudMediaBoundaryDrop(input({x:-.1,y:.28}));
 assert.equal(near.resetToOrigin,false);
 assert.equal(near.point.y,.28);
});
test("photo thrown past the pricing LOWER edge returns exactly to its ORIGINAL upper position",()=>{
 const beyond=hudHudMediaBoundaryDrop(input({x:.31,y:.31,cardTop:110,cardHeight:270}));
 assert.equal(beyond.resetToOrigin,true);
 assert.deepEqual(beyond.point,{x:0,y:0});
});
test("large previously translated media uses baseline rather than accumulating drag offsets",()=>{
 // Card is currently 70px down; new additional offset of 20px is still legal.
 const keep=hudHudMediaBoundaryDrop(input({y:.22,curY:.17,cardTop:183}));
 assert.equal(keep.resetToOrigin,false);
 assert.equal(keep.point.y,.22);
 const crossing=hudHudMediaBoundaryDrop(input({y:.32,curY:.17,cardTop:183}));
 assert.equal(crossing.resetToOrigin,true);
});
test("no visible row or invalid geometry cannot throw or wipe the user's placement",()=>{
 const value=input({x:.3,y:.4});
 value.boundaryY=Number.NaN;
 assert.deepEqual(hudHudMediaBoundaryDrop(value),{point:value.desired,resetToOrigin:false});
});
test("shared drag engine handles both grip and touch-surface drop; only media resets",()=>{
 const script=readFileSync(new URL("../app/components/useHudHudCardPositions.ts",import.meta.url),"utf8");
 assert.match(script,/if\(kind==="media"&&stageIsHome\)/);
 assert.match(script,/hudHudMediaBoundaryDrop\(/);
 assert.match(script,/boundaryY:boundary\?boundary\.top\+boundary\.height/);
 assert.match(script,/resetMedia:true/);
 assert.match(script,/target\.resetMedia\?target\.point:onScreen\(kind,target\.point\)/);
 assert.match(script,/target\.resetMedia\?\{x:0,y:0\}:hudHudClampCardToViewport/);
 assert.match(script,/glide\("media",target\.detour\)/);
 assert.match(script,/setLanding\(old=>\(\{\.\.\.old,\[kind\]:rerouted\?"reroute":"normal"\}\)\)/);
 assert.match(script,/if\(kind==="text"\)\{setTextDock/);
});
