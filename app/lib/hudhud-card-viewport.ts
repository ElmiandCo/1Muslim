/** Pure geometry so touch, keyboard, restored positions and Safari rotation
 * share exactly one screen-edge constraint. No DOM, audio or user data here. */
export type HudHudVisibleRect={left:number;top:number;width:number;height:number};
export type HudHudVisiblePoint={x:number;y:number};
export type HudHudViewport={left:number;top:number;right:number;bottom:number};
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const bound=(desired:number,current:number,start:number,length:number,
 stageLength:number,visibleMin:number,visibleMax:number,edge:number)=>{
 if(!Number.isFinite(stageLength)||stageLength<=0)return desired;
 // getBoundingClientRect already includes the current translated position.
 const base=start-current*stageLength;
 const min=(visibleMin+edge-base)/stageLength;
 const max=(visibleMax-edge-length-base)/stageLength;
 // E.g. zoomed-in Safari: a card wider than the viewport stays centered
 // rather than jumping between impossible left/right constraints.
 if(min>max)return (min+max)/2;
 return clamp(desired,min,max);
};
export function hudHudClampCardToViewport(
 desired:HudHudVisiblePoint,current:HudHudVisiblePoint,
 stage:HudHudVisibleRect,card:HudHudVisibleRect,
 viewport:HudHudViewport,edge=9
):HudHudVisiblePoint{
 if(!card.width||!card.height||!stage.width||!stage.height)return desired;
 return {
  x:bound(desired.x,current.x,card.left,card.width,stage.width,
   viewport.left,viewport.right,edge),
  y:bound(desired.y,current.y,card.top,card.height,stage.height,
   viewport.top,viewport.bottom,edge)
 };
}
export function hudHudShouldDragPhoto(dx:number,dy:number,elapsedMs:number):boolean{
 // Keep ordinary quick horizontal flicks available for gallery/page swipes.
 if(Math.abs(dx)<6&&Math.abs(dy)<6)return false;
 return !(elapsedMs<145&&Math.abs(dx)>Math.abs(dy)*1.35);
}
