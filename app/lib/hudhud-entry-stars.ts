// Decorative entrance-only motion. No heading, geolocation or device sensors.
export function entryStarOffset(clientX=0,clientY=0,left=0,top=0,width=0,height=0){
 if(![clientX,clientY,left,top,width,height].every(Number.isFinite)||width<=0||height<=0)return {x:0,y:0};
 const clamp=(value=0)=>Math.max(-1,Math.min(1,value));
 return {x:16*clamp((clientX-left)/width*2-1),y:16*clamp((clientY-top)/height*2-1)};
}
// Stable coordinates: no Math.random, browser data or hydration mismatch.
export function entryStarPoints(count=24,seed=1,minSize=.6,maxSize=1.5){
 let state=seed>>>0;
 const sample=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296};
 return Array.from({length:Math.min(40,Math.max(0,Math.floor(count)))},()=>({
  x:sample()*100,y:sample()*100,size:minSize+(maxSize-minSize)*sample(),
  opacity:.35+.5*sample(),gold:sample()>.92
 }));
}
export const ENTRY_STAR_LAYERS=[
 {count:36,seed:1801,depth:.22,minSize:.65,maxSize:1.25},
 {count:26,seed:7349,depth:.55,minSize:.9,maxSize:1.7},
 {count:16,seed:5171,depth:1,minSize:1.2,maxSize:2.15}
];

export const ENTRY_STAR_ORBIT_TURN="1muslim:entry-orbit-star-turn";
export function wrapEntryStarYaw(degrees=0){
 return Number.isFinite(degrees)?((degrees%360)+360)%360:0;
}
export function entryStarOrbitDelta(delta=0,detent=60){
 return Number.isFinite(delta)&&Number.isFinite(detent)&&detent>0?delta*90/detent:0;
}
export function entryStarDrag(dx=0,dy=0,width=0,height=0){
 if(![dx,dy,width,height].every(Number.isFinite)||width<=0||height<=0)return {yaw:0,pitch:0};
 return {yaw:dx/width*360,pitch:dy/height*120};
}
export function clampEntryStarPitch(pitch=0){
 return Number.isFinite(pitch)?Math.max(-75,Math.min(75,pitch)):0;
}
// Three deterministic celestial shells. No media or external assets.
export function entrySphereStars(count=240,seed=1){
 let state=seed>>>0;
 const sample=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296};
 return Array.from({length:Math.max(0,Math.min(400,Math.floor(count)))},()=>{
  const lon=sample()*Math.PI*2, y=sample()*2-1, radius=Math.sqrt(Math.max(0,1-y*y));
  return {x:Math.sin(lon)*radius,y,z:Math.cos(lon)*radius,brightness:.35+.65*sample(),size:.6+sample()*.8,gold:sample()>.94};
 });
}
// Project one unit-sphere star through a perspective camera, using cached trig.
export function projectEntryStar(x=0,y=0,z=0,cy=1,sy=0,cp=1,sp=0,focal=1){
 const ax=x*cy-z*sy,az=x*sy+z*cy;
 const ay=y*cp-az*sp,depth=y*sp+az*cp;
 if(depth<=.08)return null;
 return {x:ax/depth*focal,y:-ay/depth*focal};
}
