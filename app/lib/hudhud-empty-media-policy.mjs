/** Pure Home empty-media policy. Scope keys must be opaque, ephemeral identifiers.
 * The mounted stage owns verification, decode, paint and same-subject revalidation.
 * This helper does not load media, move the orb, or change playback/consent.
 */
function validScope(s){return Boolean(s&&["turn","subject","scene"].every(k=>typeof s[k]==="string"&&s[k].length>0))}
function sameScope(a,b){return validScope(a)&&validScope(b)&&a.turn===b.turn&&a.subject===b.subject&&a.scene===b.scene}
export function resolveEmptyMedia({scope,eligible,current,retained}){
 if(eligible!==true||!validScope(scope))return "inactive";
 if(current?.verified===true&&current.decoded===true&&current.readyToPaint===true&&sameScope(current.scope,scope))return "current";
 // Retention is a separate, explicitly revalidated already-painted frame.
 // A late decode cannot designate itself a retained frame.
 if(retained?.verified===true&&retained.decoded===true&&retained.painted===true&&validScope(retained.scope)&&retained.scope.subject===scope.subject&&sameScope(retained.validatedFor,scope))return "retained";
 return "center";
}
export function emptyMediaCenter({mode,media,visible,radius,elapsedMs=0,reducedMotion=false,placementAllowed=false,blocked=[]}){
 if(mode!=="center"||placementAllowed!==true||!Number.isFinite(radius)||radius<0)return null;
 const valid=b=>Boolean(b&&[b.left,b.right,b.top,b.bottom].every(Number.isFinite)&&b.left<b.right&&b.top<b.bottom);
 if(!valid(media)||!valid(visible))return null;
 const x=(media.left+media.right)/2,y=(media.top+media.bottom)/2;
 const bounds={left:Math.max(media.left,visible.left),right:Math.min(media.right,visible.right),top:Math.max(media.top,visible.top),bottom:Math.min(media.bottom,visible.bottom)};
 // If the center cannot fit, preserve the user's accessible ordinary flight
 // rather than forcing the orb outside the viewport or on top of a control.
 const gap=Math.min(x-bounds.left,bounds.right-x,y-bounds.top,bounds.bottom-y)-radius;
 if(gap<0||!Number.isFinite(gap))return null;
 const clearance=b=>Math.hypot(Math.max(b.left-x,x-b.right,0),Math.max(b.top-y,y-b.bottom,0));
 for(const b of blocked)if(valid(b)&&clearance(b)<radius)return null;
 const t=Number.isFinite(elapsedMs)?elapsedMs/1000:0;
 const amplitude=reducedMotion?0:Math.max(0,Math.min(4,gap,...blocked.filter(valid).map(b=>clearance(b)-radius)));
 return {x:x+amplitude*Math.sin(t*.8),y:y+amplitude*.65*Math.cos(t*.63)};
}

/** Advance the single existing flight position toward a scoped empty-pane
 * target. Retarget pane swaps from the actual position; never teleport or
 * advance through background-tab time. The stage, not this controller, owns
 * verified media readiness and the eventual reveal. */
export function advanceEmptyMediaFlight(previous,position,target,elapsedMs,reducedMotion=false){
 if(!target)return null;
 const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 if(!valid(position)||!valid(target))return null;
 const delta=Number.isFinite(elapsedMs)?Math.max(0,Math.min(50,elapsedMs)):0;
 const changed=!previous||Math.hypot(previous.target.x-target.x,previous.target.y-target.y)>12;
 const leg=changed?{from:{...position},target:{...target},ms:0}:previous;
 const ms=reducedMotion?700:Math.min(700,leg.ms+delta);
 const t=ms/700,ease=t*t*(3-2*t);
 return {from:leg.from,target:leg.target,ms,position:{x:leg.from.x+(target.x-leg.from.x)*ease,y:leg.from.y+(target.y-leg.from.y)*ease}};
}
