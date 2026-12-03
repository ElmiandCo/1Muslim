/**
 * Stable, stage-relative bottom limit for the existing upper HudHud photo.
 * IMPORTANT: no visualViewport.top/bottom in this calculation. Safari scroll
 * moves BOTH stage and pricing row in screen coordinates; subtracting stage
 * origin makes the result translation-invariant.
 */
export type StageBox={top:number;height:number};
export type MediaBox={top:number;height:number};
export type MediaPoint={x:number;y:number};
export function hudHudHomeMediaBound(
 desired:MediaPoint,current:MediaPoint,stage:StageBox,media:MediaBox,
 pricingBottom?:number|null,gap=9
):{point:MediaPoint;overBoundary:boolean}{
 const height=stage.height;
 if(!Number.isFinite(height)||height<=0||!Number.isFinite(media.height)||media.height<=0)
  return {point:desired,overBoundary:false};
 // getBoundingClientRect() already includes current translation; removing it
 // avoids accumulated drift on repeated drags.
 const origin=media.top-current.y*height;
 const minimum=(stage.top+6-origin)/height;
 const rowBottom=pricingBottom!==null&&pricingBottom!==undefined&&Number.isFinite(pricingBottom)
  ?pricingBottom:stage.top+height;
 const maximum=(Math.min(stage.top+height*.60,rowBottom-gap-media.height)-origin)/height;
 const safeMax=Math.max(minimum,maximum);
 const y=Math.max(minimum,Math.min(safeMax,desired.y));
 return {point:{x:desired.x,y},overBoundary:desired.y>safeMax+Math.max(.009,14/height)};
}
