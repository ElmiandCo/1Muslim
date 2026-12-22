/** Local presentation controls: no media, mic, provider or account writes. */
export const ORBIT_TAP_MS=360;
export function presentationOrbitTap(previous,session,now,pointer){
 if(!pointer)return {activate:true,pending:null};
 if(previous?.session===session&&now-previous.at>=25&&now-previous.at<=ORBIT_TAP_MS)
  return {activate:true,pending:null};
 return {activate:false,pending:{session,at:now}};
}
export const presentationOrbitDelta=(from,to)=>((to-from+540)%360+360)%360-180;
export function presentationOrbitPoint(index,count,rotation,radius){
 const a=(index*Math.PI*2/Math.max(1,count)+rotation*Math.PI/180);
 const depth=(Math.cos(a)+1)/2;
 return {x:Math.sin(a)*radius,y:Math.cos(a)*radius*.68,
  scale:.78+.22*depth,opacity:.72+.28*depth,zIndex:Math.round(4+depth*10)};
}
const valid=b=>b&&[b.left,b.right,b.top,b.bottom].every(Number.isFinite)&&b.right>b.left&&b.bottom>b.top;
/** Measure only available command-pane space; captions and the composer are never relocated. */
export function presentationOrbitLayout(root,pane,viewport,composers=[],captions=[]){
 if(![root,pane,viewport].every(valid))return null;
 const left=Math.max(root.left,pane.left,viewport.left)+6,right=Math.min(root.right,pane.right,viewport.right)-6;
 const top=Math.max(root.top,pane.top,viewport.top)+6;
 let bottom=Math.min(root.bottom,pane.bottom,viewport.bottom)-6;
 const intersects=b=>valid(b)&&b.right>left&&b.left<right&&b.bottom>top&&b.top<bottom;
 for(const b of composers)if(intersects(b))bottom=Math.min(bottom,b.top-5);
 const width=right-left;
 if(width<100||bottom-top<48)return null;
 let free=[[top,bottom]];
 // Only the actual central text obstacles matter. Do not reserve the entire caption host.
 for(const b of captions)if(intersects(b)&&b.right>left+width*.17&&b.left<right-width*.17){
  const a=b.top-5,z=b.bottom+5;
  free=free.flatMap(([t,end])=>z<=t||a>=end?[[t,end]]:[
   ...(a>t?[[t,Math.min(a,end)]]:[]),...(z<end?[[Math.max(z,t),end]]:[])]);
 }
 const area=free.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];
 if(!area||area[1]-area[0]<48)return null;
 const height=area[1]-area[0],radius=Math.min(112,(width-52)/2,(height-52)/1.36);
 return {x:(left+right)/2-root.left,y:(area[0]+area[1])/2-root.top,
  width,height,radius:Math.max(0,radius),compact:radius<82};
}
export function presentationOrbitSeek(clock,offset){
 if(!clock?.canSeek||clock.ready===false||!Number.isFinite(clock.currentTime)||
   !Number.isFinite(clock.duration)||clock.duration<=0||!Number.isFinite(offset))return null;
 return Math.max(0,Math.min(clock.duration,clock.currentTime+offset));
}
