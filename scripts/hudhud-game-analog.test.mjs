import test from "node:test";
import assert from "node:assert/strict";
import {gameAnalogVector,GAME_ANALOG_DEAD_ZONE} from "../app/lib/game-analog-motion.ts";

test("analog stick centers without drift or NaN",()=>{
 assert.deepEqual(gameAnalogVector(0,0,45),{x:0,y:0});
 assert.deepEqual(gameAnalogVector(0,-GAME_ANALOG_DEAD_ZONE*45*.9,45),{x:0,y:0});
 assert.deepEqual(gameAnalogVector(Number.NaN,6,45),{x:0,y:0});
 assert.deepEqual(gameAnalogVector(1,1,0),{x:0,y:0});
});
test("full pressure is normalized in all four directions",()=>{
 for(const [dx,dy,x,y] of [[0,-100,0,-1],[100,0,1,0],[0,100,0,1],[-100,0,-1,0]]){
  assert.deepEqual(gameAnalogVector(dx,dy,45),{x,y});
 }
});
test("partial travel scales speed smoothly; diagonal length is clamped",()=>{
 const quarter=gameAnalogVector(0,-12,45);
 const full=gameAnalogVector(0,-45,45);
 assert.ok(quarter.y<0&&quarter.y>-1,"quarter move should be gentle forward");
 assert.ok(full.y<quarter.y,"long drag should produce a faster walk");
 const diagonal=gameAnalogVector(-80,-80,45);
 assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.y)-1)<.0002);
});
