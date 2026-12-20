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
