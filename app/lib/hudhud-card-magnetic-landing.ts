/**
 * Pure magnetic landing geometry for the existing HudHud photo & speech cards.
 * In the red hero zone the speech panel parks EXACTLY where the user drops it
 * without changing the surrounding layout (including a slight tier overlap).
 * Only a release in the lower blue zone reroutes below the membership row.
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
 /** Finger / grip position on pointer release, not center of big speech card. */
 releaseY?:number|null;
};
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
const minGap=10;
/** Only reserve actual spillover, plus a modest 12px margin. */
export const hudHudRequiredBelowSpace=(landedBottom:number,nextFlowTop:number)=>
 Math.max(0,Math.ceil(landedBottom-nextFlowTop+12));
export function hudHudMagneticLanding(input:HudHudLandingInput):HudHudLanding{
 const {kind,desired,current,stage,card,peer}=input;
 const w=Math.max(1,stage.width),h=Math.max(1,stage.height);
 // Translation is relative to stage. Never accumulate an already translated
 // card rectangle when someone drags the same card for the second time.
 const baseLeft=card.left-current.x*w,baseTop=card.top-current.y*h;
 const rowTop=input.row?.top??stage.top+h-64;
 const rowBottom=input.row?.bottom??stage.top+h;
 const minX=(stage.left+6-baseLeft)/w;
 const maxX=(stage.left+w-6-card.width-baseLeft)/w;
 const x=clamp(desired.x,Math.min(minX,maxX),Math.max(minX,maxX));
 const minTop=stage.top+6;
 // The owner's red guide is BELOW Security Access / Unlocked / Pro.
 // The photograph may flex into the tier region while being dragged, but
 // on release its bottom edge settles a few pixels ABOVE that red line.
 // Do not send it far upward or let its bottom disappear under Explore.
 const redGuide=input.row?.bottom??(stage.top+h);
 const maxMediaTop=Math.min(stage.top+h*.60,redGuide-9-card.height);
 const maxCardBottom=stage.top+h+(kind==="text"?h*2.05:20);
 const maxY=(maxCardBottom-card.height-baseTop)/h;
 const minY=(minTop-baseTop)/h;
 let y=clamp(desired.y,minY,kind==="text"?maxY:Math.min(maxY,(maxMediaTop-baseTop)/h));
 let detour=Math.abs(y-desired.y)>0.015||Math.abs(x-desired.x)>0.015;
 let top=baseTop+y*h;
 let dock:"above"|"below"="above";
 if(kind==="text"&&input.membershipButtons!==false){
  // RED = anywhere over the big image, PLUS the first 35% of the
  // Security/Unlocked/Pro row. A card may overlap its upper edge slightly.
  // BLUE begins below that threshold and can extend into Explore.
  const threshold=rowTop+Math.max(0,rowBottom-rowTop)*.35;
  const gripY=input.releaseY??(top+12);
  if(gripY>threshold){
   dock="below";
   const belowTop=Math.max(top,rowBottom+minGap);
   if(Math.abs(belowTop-top)>1){
    top=belowTop;y=(top-baseTop)/h;detour=true;
   }
  }
 }
 // Overlap with the large photo is the intentional cinematic composition.
 // Keep it untouched in the red zone; only prevent newly created near-total
 // obstruction after a lower-zone drag or an image move.
 if(peer&&(kind==="media"||dock==="below")){
  const left=baseLeft+x*w,right=left+card.width,bottom=top+card.height;
  const overlapW=Math.max(0,Math.min(right,peer.left+peer.width)-Math.max(left,peer.left));
  const overlapH=Math.max(0,Math.min(bottom,peer.top+peer.height)-Math.max(top,peer.top));
  const obscure=(overlapW*overlapH)/Math.max(1,Math.min(card.width*card.height,peer.width*peer.height));
  const baseW=Math.max(0,Math.min(baseLeft+card.width,peer.left+peer.width)-Math.max(baseLeft,peer.left));
  const baseH=Math.max(0,Math.min(baseTop+card.height,peer.top+peer.height)-Math.max(baseTop,peer.top));
  const baseline=(baseW*baseH)/Math.max(1,Math.min(card.width*card.height,peer.width*peer.height));
  if(obscure>.90&&obscure>baseline+.10){
   if(kind==="text"){
    top=Math.max(rowBottom+minGap,peer.top+peer.height+minGap);
    y=(top-baseTop)/h;detour=true;
   }else{
    const above=peer.top-minGap-card.height;
    if(above>=minTop){y=(above-baseTop)/h;detour=true}
   }
  }
 }
 return {point:{x,y},detour,dock};
}
