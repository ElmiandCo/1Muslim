import test from "node:test";
import assert from "node:assert/strict";
import {
 GAME_TOUCH_DOUBLE_TAP_MS,GAME_TOUCH_HOLD_MS,GAME_TOUCH_DRAG_PX,
 GAME_TOUCH_DESCENT_UNITS_PER_SECOND,gameTouchIsSecondTap,
 gameTouchIsHold,gameTouchWasDrag,gameFlightVerticalSpeed
} from "../app/lib/game-touch-flight.ts";

test("double tap is time and position limited; not a random screen drag",()=>{
 const first={at:1000,x:130,y:200};
 assert.equal(gameTouchIsSecondTap(first,1200,136,204),true);
 assert.equal(gameTouchIsSecondTap(first,1000+GAME_TOUCH_DOUBLE_TAP_MS,130,200),true);
 assert.equal(gameTouchIsSecondTap(first,1000+GAME_TOUCH_DOUBLE_TAP_MS+1,130,200),false);
 assert.equal(gameTouchIsSecondTap(first,1180,229,200),false);
 assert.equal(gameTouchIsSecondTap(null,1200,130,200),false);
 assert.equal(gameTouchIsSecondTap(first,900,130,200),false);
});
test("long hold distinguishes climb from a short tap; look drag never triggers takeoff",()=>{
 assert.equal(gameTouchIsHold(1000,1000+GAME_TOUCH_HOLD_MS),true);
 assert.equal(gameTouchIsHold(1000,1000+GAME_TOUCH_HOLD_MS-1),false);
 assert.equal(gameTouchWasDrag(20,30,20+GAME_TOUCH_DRAG_PX+1,30),true);
 assert.equal(gameTouchWasDrag(20,30,22,33),false);
});
test("hover is stationary and all taps use one identical descent velocity",()=>{
 assert.equal(gameFlightVerticalSpeed(false,false,10),0);
 assert.equal(gameFlightVerticalSpeed(false,true,10),-GAME_TOUCH_DESCENT_UNITS_PER_SECOND);
 assert.equal(gameFlightVerticalSpeed(false,true,300),-GAME_TOUCH_DESCENT_UNITS_PER_SECOND);
 assert.equal(gameFlightVerticalSpeed(true,false,10),7);
 assert.equal(gameFlightVerticalSpeed(true,true,400),10.5);
});
