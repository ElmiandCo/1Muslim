/** Embedded 1Muslim game touch thresholds, isolated from standalone controls. */
export const GAME_TOUCH_DOUBLE_TAP_MS=355;
export const GAME_TOUCH_HOLD_MS=200;
export const GAME_TOUCH_DRAG_PX=13;
export const GAME_TOUCH_DOUBLE_RADIUS_PX=38;
export const GAME_TOUCH_DESCENT_UNITS_PER_SECOND=10;

export type GameTouchTap={at:number;x:number;y:number};
export function gameTouchIsSecondTap(previous:GameTouchTap|null,at:number,x:number,y:number){
 return !!previous&&at>=previous.at&&at-previous.at<=GAME_TOUCH_DOUBLE_TAP_MS&&
  Math.hypot(x-previous.x,y-previous.y)<=GAME_TOUCH_DOUBLE_RADIUS_PX;
}
export function gameTouchWasDrag(x0:number,y0:number,x1:number,y1:number){
 return Math.hypot(x1-x0,y1-y0)>GAME_TOUCH_DRAG_PX;
}
export function gameTouchIsHold(startedAt:number,endedAt:number){
 return endedAt-startedAt>=GAME_TOUCH_HOLD_MS;
}
/** Same controlled descent for any short tap while airborne. Holding later cancels it. */
export function gameFlightVerticalSpeed(ascend:boolean,descend:boolean,altitude:number){
 return ascend?(altitude>85?10.5:7):descend?-GAME_TOUCH_DESCENT_UNITS_PER_SECOND:0;
}
