import test from "node:test";
import assert from "node:assert/strict";
import {beginMediaScrub} from "../app/search/hudhud-media-scrub.ts";

for(const playing of [false,true]){
 test("a "+(playing?"playing":"paused")+" video seeks once at release and retains its owner",()=>{
  const events=[];
  const player={
   snapshot:()=>({playing}),play:()=>events.push("play"),
   pause:()=>events.push("pause"),seek:t=>events.push(t)
  };
  const state={player,playing:!playing,index:3,count:6,togglePause:()=>assert.fail("narration cannot toggle")};
  const release=beginMediaScrub(state);
  assert.deepEqual(events,playing?["pause"]:[]);
  release(state,7.5);
  assert.deepEqual(events,playing?["pause",7.5,"play"]:[7.5]);
  events.length=0;
  beginMediaScrub(state)({...state,player:null},8);
  assert.deepEqual(events,playing?["pause"]:[]);
 });
 test("a "+(playing?"playing":"paused")+" presentation scrubs to a prepared slide without changing sound preference",()=>{
  const events=[];
  const state={player:null,index:1,count:5,playing,
   togglePause:()=>events.push("toggle"),playFrom:(i,keep)=>events.push(["play",i,keep]),
   select:i=>events.push(["hold",i])};
  beginMediaScrub(state)({...state,playing:false},4.8);
  assert.deepEqual(events,playing?["toggle",["play",4,true]]:[["hold",4]]);
  events.length=0;
  beginMediaScrub(state)(state,null);
  assert.deepEqual(events,playing?["toggle","toggle"]:[]);
  events.length=0;
  beginMediaScrub(state)({...state,index:2},3);
  assert.deepEqual(events,playing?["toggle"]:[]);
 });
}
