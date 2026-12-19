import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {groundVelocity} from "../app/lib/game-ground-motion.ts";
import {cadence,cueShape,playCue} from "../app/lib/game-audio-cues.ts";
test("walking accelerates and slows without teleporting",()=>{
 const a=groundVelocity({x:0,z:0},{x:5.5,z:0},1/60);
 assert.ok(a.x>0&&a.x<5.5);
 let v={x:5.5,z:0};for(let i=0;i<40;i++)v=groundVelocity(v,{x:0,z:0},1/60);
 assert.deepEqual(v,{x:0,z:0});
});
test("reverse movement brakes before switching directions",()=>{
 const v=groundVelocity({x:5,z:0},{x:-5,z:0},1/60);
 assert.ok(v.x>0&&v.x<5);
});
test("frame delta is clamped and invalid delta is harmless",()=>{
 assert.deepEqual(groundVelocity({x:0,z:0},{x:20,z:0},5),groundVelocity({x:0,z:0},{x:20,z:0},.05));
 assert.deepEqual(groundVelocity({x:3,z:0},{x:20,z:0},NaN),{x:3,z:0});
});
test("faster gait has shorter, bounded step interval",()=>{
 assert.ok(cadence(15)<cadence(5));assert.ok(cadence(50)>=225);
});
test("different materials and actions have different quiet sound envelopes",()=>{
 assert.notEqual(cueShape("step","stone").from,cueShape("step","earth").from);
 for(const kind of ["step","jump","land"]){const c=cueShape(kind);assert.ok(c.gain>0&&c.gain<.15&&c.duration<=.2)}
});
test("sound never autoplays on suspended or missing audio context",()=>{
 assert.equal(playCue(null,"step"),false);assert.equal(playCue({state:"suspended"},"step"),false);
});
test("procedural cue schedules and ends one oscillator",()=>{
 let start=0,stop=0;
 const oscillator={frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start(){start++},stop(){stop++}};
 const gain={gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};
 const ctx={state:"running",currentTime:0,createOscillator:()=>oscillator,createGain:()=>gain,destination:{}};
 assert.equal(playCue(ctx,"land"),true);assert.equal(start,1);assert.equal(stop,1);
});
test("game movement, visuals and sfx are wired while original touch flight stays",()=>{
 const s=readFileSync(new URL("../app/components/SharedGameLobby.tsx",import.meta.url),"utf8");
 for(const term of ["approachGroundVelocity(","playCue(","setAtmosphere(","gameFlightVerticalSpeed","drawGameMan"]) assert.ok(s.includes(term),term);
});
