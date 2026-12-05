/** Deterministic touch-stick motion shared by game bridge and smoke tests.
 * Direction and pressure remain continuous; no four separate digital buttons.
 * A small dead zone prevents drift when the player lifts a finger.
 */
export type GameAnalogVector={x:number;y:number};
export const GAME_ANALOG_DEAD_ZONE=0.13;
export function gameAnalogVector(dx:number,dy:number,radius:number):GameAnalogVector{
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||!Number.isFinite(radius)||radius<=0)return {x:0,y:0};
 const distance=Math.hypot(dx,dy);
 const pressure=Math.min(1,distance/radius);
 if(pressure<=GAME_ANALOG_DEAD_ZONE||distance===0)return {x:0,y:0};
 const strength=(pressure-GAME_ANALOG_DEAD_ZONE)/(1-GAME_ANALOG_DEAD_ZONE);
 const gain=strength/distance;
 return {x:Number((dx*gain).toFixed(4)),y:Number((dy*gain).toFixed(4))};
}
