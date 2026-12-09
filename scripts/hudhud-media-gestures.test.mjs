import "./hudhud-pane-exchange.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {dropPane,mediaFit,quarterTurn,turnDelta} from "../app/search/hudhud-media-gestures.ts";

test("two-finger rotation snaps in either direction, including across the angle seam",()=>{
 assert.equal(turnDelta(179,-176),5);
 assert.equal(turnDelta(-176,179),-5);
 for(const turn of [-360,-270,-180,-90,0,90,180,270,360]){
  for(const delta of [-44,0,44])assert.ok(quarterTurn(turn+delta)===turn);
 }
});

test("quarter turns fit both pane shapes, pan stays bounded, zoom-out recenters",()=>{
 for(const [width,height] of [[390,368],[844,390],[325,605]]){
  for(const degrees of [0,90,-90,180,270]){
   const swapped=degrees%180!==0;
   const frame=mediaFit(width,height,degrees,1,{x:500,y:-500});
   const drawnWidth=(swapped?height:width)*frame.scale;
   const drawnHeight=(swapped?width:height)*frame.scale;
   assert.ok(drawnWidth<=width+.01&&drawnHeight<=height+.01);
   assert.ok(Math.abs(drawnWidth-width)<.01||Math.abs(drawnHeight-height)<.01);
   assert.ok(Math.abs(frame.x)<.01&&Math.abs(frame.y)<.01);
  }
  const panned=mediaFit(width,height,0,2,{x:1e4,y:-1e4});
  assert.equal(panned.x,width/2);
  assert.equal(panned.y,-height/2);
 }
});

test("deliberate throws can cross the pane midpoint, light drags stay under the finger",()=>{
 assert.equal(dropPane(240,.25,300),"top");
 assert.equal(dropPane(240,.9,300),"bottom");
 assert.equal(dropPane(380,-.3,300),"bottom");
 assert.equal(dropPane(380,-1.1,300),"top");
});
