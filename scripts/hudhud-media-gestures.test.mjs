import "./hudhud-pane-exchange.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {dropPane,mediaFit,mediaSeekRatio,quarterTurn,turnDelta} from "../app/search/hudhud-media-gestures.ts";

test("scrub input tracks the rotated local axis in both directions, with bounded ends",()=>{
 const center={x:300,y:400},width=200;
 for(const angle of [0,90,-90,180,45])for(const scale of [1,.8]){
  const radians=angle*Math.PI/180;
  for(const ratio of [-.2,0,.25,.5,.75,1,1.2]){
   const along=(ratio-.5)*width*scale;
   // Off-axis finger motion does not move the playhead.
   const pointer={x:center.x+along*Math.cos(radians)-30*Math.sin(radians),y:center.y+along*Math.sin(radians)+30*Math.cos(radians)};
   assert.ok(Math.abs(mediaSeekRatio(pointer,center,width,angle,scale)-Math.max(0,Math.min(1,ratio)))<1e-8);
  }
 }
});

test("two-finger rotation snaps in either direction, including across the angle seam",()=>{
 assert.equal(turnDelta(179,-176),5);
 assert.equal(turnDelta(-176,179),-5);
 for(const turn of [-360,-270,-180,-90,0,90,180,270,360]){
  for(const delta of [-44,0,44])assert.ok(quarterTurn(turn+delta)===turn);
 }
});

test("quarter turns fill both pane shapes, pan remains within the covered canvas",()=>{
 for(const [width,height] of [[390,368],[844,390],[325,605]]){
  for(const degrees of [0,90,-90,180,270]){
   const swapped=degrees%180!==0;
   const frame=mediaFit(width,height,degrees,1,{x:500,y:-500});
   const drawnWidth=(swapped?height:width)*frame.scale;
   const drawnHeight=(swapped?width:height)*frame.scale;
   assert.ok(drawnWidth>=width-.01&&drawnHeight>=height-.01);
   assert.ok(Math.abs(drawnWidth-width)<.01||Math.abs(drawnHeight-height)<.01);
   assert.ok(Math.abs(frame.x)<=(drawnWidth-width)/2+.01&&Math.abs(frame.y)<=(drawnHeight-height)/2+.01);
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

test("a 45-degree visual covers the inverse viewport corners while text can still fit",()=>{
 for(const [width,height] of [[390,680],[844,390]]){
  const angle=Math.PI/4,c=Math.cos(angle),s=Math.sin(angle);
  for(const offset of [{x:0,y:0},{x:1000,y:-1000}]){
  const frame=mediaFit(width,height,45,1,offset);
  for(const x of [-width/2,width/2])for(const y of [-height/2,height/2]){
   assert.ok(Math.abs((c*(x-frame.x)+s*(y-frame.y))/frame.scale)<=width/2+.01);
   assert.ok(Math.abs((-s*(x-frame.x)+c*(y-frame.y))/frame.scale)<=height/2+.01);
  }
  }
  const text=mediaFit(width,height,90,1,{x:0,y:0},false);
  assert.ok(height*text.scale<=width+.01&&width*text.scale<=height+.01);
 }
});
