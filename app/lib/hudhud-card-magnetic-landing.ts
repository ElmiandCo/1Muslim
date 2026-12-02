/**
 * Pure magnetic landing geometry for the two existing HudHud cards.
 * No layout redesign. Saved offsets are stage-relative so searches and
 * orientation changes retain the user's placement.
 */
export type HudHudPoint={x:number;y:number};
export type HudHudRect={left:number;top:number;width:number;height:number};
export type HudHudLanding={point:HudHudPoint;detour:boolean;dock:"above"|"below"};
export type HudHudLandingInput={
 kind:"media"|"text";
 desired:HudHudPoint;
 current:HudHudPoint;
 stage:HudHudRect;
 card:HudHudRect;
 peer?:HudHudRect|null;
 row?:{top:number;bottom:number}|null;
 membershipButtons?:boolean;
};
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
const minGap=10;
export function hudHudMagneticLanding(input:HudHudLandingInput):HudHudLanding{
 const {kind,desired,current,stage,card,peer}=input;
 const w=Math.max(1,stage.width),h=Math.max(1,stage.height);
 // Undo the current translation so the landing point is independent of
 // pointer-motion frames. The original card size and styling are unchanged.
 const baseLeft=card.left-current.x*w,baseTop=card.top-current.y*h;
 const rowTop=input.membershipButtons===false?Infinity:Math.min(stage.top+h-64,input.row?.top??Infinity);
 // Model the same protected band in both Home states: the three buttons
 // live inside the idle stage and immediately below it during a story.
 const rowBottom=input.membershipButtons===false?-Infinity:Math.max(stage.top+h+76,input.row?.bottom??-Infinity);
 const minX=(stage.left+6-baseLeft)/w;
 const maxX=(stage.left+w-6-card.width-baseLeft)/w;
 const x=clamp(desired.x,Math.min(minX,maxX),Math.max(minX,maxX));
 const minTop=stage.top+6;
 const maxMediaTop=input.membershipButtons===false?stage.top+h*.33:Math.min(stage.top+h*.33,rowTop-minGap-card.height);
 const lowerStageBottom=stage.top+h+(kind==="text"?h*.92:20);
 const maxY=(lowerStageBottom-card.height-baseTop)/h;
 const minY=(minTop-baseTop)/h;
 let y=clamp(desired.y,minY,kind==="text"?maxY:Math.min(maxY,(maxMediaTop-baseTop)/h));
 let detour=Math.abs(y-desired.y)>0.015||Math.abs(x-desired.x)>0.015;
 let top=baseTop+y*h;
 let dock:"above"|"below"="above";
 if(kind==="text"){
  const bandHits=input.membershipButtons!==false&&top+card.height>rowTop-minGap&&top<rowBottom+minGap;
  if(bandHits){
   // Half-point rule: choose nearest side using the center of the dropped
   // card, not the finger's location on its little drag handle.
   const midpoint=(rowTop+rowBottom)/2;
   const lower=top+card.height/2>=midpoint;
   const proposed=lower?rowBottom+minGap:rowTop-minGap-card.height;
   y=(proposed-baseTop)/h;
   top=proposed;
   detour=true;
  }
  dock=input.membershipButtons!==false&&top>=rowBottom-minGap?"below":"above";
 }
 // Keep the two cards from occupying essentially the same resting space.
 // Their original partial cinematic overlap is deliberate and is preserved;
 // only near-total obstruction by a newly dragged card is redirected.
 if(peer){
  const left=baseLeft+x*w,right=left+card.width,bottom=top+card.height;
  const overlapW=Math.max(0,Math.min(right,peer.left+peer.width)-Math.max(left,peer.left));
  const overlapH=Math.max(0,Math.min(bottom,peer.top+peer.height)-Math.max(top,peer.top));
  const obscured=(overlapW*overlapH)/Math.max(1,Math.min(card.width*card.height,peer.width*peer.height));
  // The screenshot's original glass-on-photo composition intentionally
  // overlaps. Never treat its existing overlap as a collision to "fix" by
  // snapping the speech card away from where the visitor released it.
  const baseOverlapW=Math.max(0,Math.min(baseLeft+card.width,peer.left+peer.width)-Math.max(baseLeft,peer.left));
  const baseOverlapH=Math.max(0,Math.min(baseTop+card.height,peer.top+peer.height)-Math.max(baseTop,peer.top));
  const originalObscured=(baseOverlapW*baseOverlapH)/Math.max(1,Math.min(card.width*card.height,peer.width*peer.height));
  if(obscured>.90&&obscured>originalObscured+.10){
   if(kind==="text"){
    top=Math.max(rowBottom+minGap,peer.top+peer.height+minGap);
    y=(top-baseTop)/h;
    dock="below";detour=true;
   }else{
    const above=peer.top-minGap-card.height;
    if(above>=minTop){y=(above-baseTop)/h;detour=true}
   }
  }
 }
 return {point:{x,y},detour,dock};
}
