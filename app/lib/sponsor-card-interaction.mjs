// Display and gesture helpers only: never modify or grant an account entitlement.
export function parseSponsorIntent(value){return value==="receive"?"receive":"give"}
export function canClaimSponsoredAccess(pool){
 return pool?.enabled===true&&Number.isSafeInteger(pool.available)&&pool.available>0;
}
export function sponsorDragPose(dx,dy,width){
 const span=Math.max(160,Number.isFinite(width)?width:300);
 // Saturating resistance: normal drags cannot accidentally turn the card over.
 return {yaw:78*Math.tanh(dx/(span*.48)),pitch:-14*Math.tanh(dy/100)};
}
export function sponsorReleaseTarget(anchor,dx,velocity,width){
 const span=Math.max(160,Number.isFinite(width)?width:300);
 const direction=Math.sign(Math.abs(velocity)>.45?velocity:dx)||1;
 const strong=(Math.abs(dx)>=span*.76)||(Math.abs(dx)>=48&&Math.abs(velocity)>=.72);
 if(strong){
  // Travel a complete rotation in the flick direction, ending face-forward.
  return direction>0?Math.ceil((anchor+360)/360)*360:Math.floor((anchor-360)/360)*360;
 }
 return Math.round((anchor+sponsorDragPose(dx,0,span).yaw)/360)*360;
}
export function stepSponsorSpring(state,target,elapsedMs){
 let position=state.position,velocity=state.velocity;
 let left=Math.max(0,Math.min(40,elapsedMs))/1000;
 while(left>0){
  const dt=Math.min(left,1/120);
  velocity+=((target-position)*168-velocity*23)*dt;
  position+=velocity*dt;
  left-=dt;
 }
 return {position,velocity};
}
export function isSponsorSpringResting(state,target){return Math.abs(state.position-target)<.15&&Math.abs(state.velocity)<1.5}

// Local contribution selection only. Checkout still validates the exact amount server-side.
export function adjustSponsorCount(current,delta){
 const count=Number.isSafeInteger(current)?Math.max(0,Math.min(100,current)):0;
 if(delta==="reset")return 0;
 return Number.isSafeInteger(delta)?Math.max(0,Math.min(100,count+delta)):count;
}
