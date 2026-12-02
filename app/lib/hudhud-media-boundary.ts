/**
 * Release-only guard for the ORIGINAL draggable HudHud media card.
 * This is intentionally independent of spoken content, narration state,
 * source imagery and the pricing/billing implementation.
 */
export type HudHudMediaPoint={x:number;y:number};
export type HudHudMediaRect={top:number;height:number};
export type HudHudMediaDrop={
 desired:HudHudMediaPoint;
 current:HudHudMediaPoint;
 stage:HudHudMediaRect;
 card:HudHudMediaRect;
 /** The bottom of visible Security Access / Unlocked / Pro row. */
 boundaryY:number;
};
export type HudHudMediaDecision={
 point:HudHudMediaPoint;
 resetToOrigin:boolean;
};
export function hudHudMediaBoundaryDrop(input:HudHudMediaDrop):HudHudMediaDecision{
 const {desired,current,stage,card,boundaryY}=input;
 if(!Number.isFinite(boundaryY)||!Number.isFinite(stage.height)||
   stage.height<=0||!Number.isFinite(card.height)||card.height<=0)
  return {point:desired,resetToOrigin:false};
 // Card rect is already translated by current offsets. Subtract these
 // first; repeatedly dragging the same media must not accumulate drift.
 const originalTop=card.top-current.y*stage.height;
 const desiredBottom=originalTop+desired.y*stage.height+card.height;
 const initialBottom=originalTop+card.height;
 const permittedBottom=Math.max(boundaryY,initialBottom);
 // Crossing the pricing boundary causes a single soft return to the
 // original upper card position; user placements ABOVE remain untouched.
 if(desiredBottom>permittedBottom+3)
  return {point:{x:0,y:0},resetToOrigin:true};
 // A 3px gesture tolerance absorbs rounding at the pricing line.
 const maxY=(permittedBottom-originalTop-card.height)/stage.height;
 return {point:{x:desired.x,y:Math.min(desired.y,maxY)},resetToOrigin:false};
}
