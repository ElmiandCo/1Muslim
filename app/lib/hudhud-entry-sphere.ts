/** Spatial entrance geometry: a genuine sphere with independent orbital planes.
 * Screen coordinates use an orthographic-like perspective camera facing +Z. */
export type SpherePoint={x:number;y:number;z:number};
export type SpherePose={yaw:number;pitch:number;roll:number};
export const SPHERE_DESTINATIONS=["kaaba","quran","deepwatch","search","messenger","shop","news","space","games"] as const;
export const SPHERE_RINGS=[
 {radius:.99,tilt:.40,axis:.18,precession:.035,period:19},
 {radius:.91,tilt:1.06,axis:1.04,precession:-.045,period:24},
 {radius:.83,tilt:1.32,axis:2.17,precession:.025,period:31},
 {radius:.74,tilt:.84,axis:2.73,precession:-.032,period:37},
] as const;
export const rotateX=(p:SpherePoint,a:number):SpherePoint=>({x:p.x,y:p.y*Math.cos(a)-p.z*Math.sin(a),z:p.y*Math.sin(a)+p.z*Math.cos(a)});
export const rotateY=(p:SpherePoint,a:number):SpherePoint=>({x:p.x*Math.cos(a)+p.z*Math.sin(a),y:p.y,z:p.z*Math.cos(a)-p.x*Math.sin(a)});
export const rotateZ=(p:SpherePoint,a:number):SpherePoint=>({x:p.x*Math.cos(a)-p.y*Math.sin(a),y:p.x*Math.sin(a)+p.y*Math.cos(a),z:p.z});
export function rotateSphere(p:SpherePoint,pose:SpherePose){return rotateZ(rotateX(rotateY(p,pose.yaw),pose.pitch),pose.roll)}
export function destinationPoint(index:number):SpherePoint{
 if(index===6)return {x:.24,y:-.32,z:-Math.sqrt(1-.24**2-.32**2)};
 const slot=index>6?index-1:index;
 const a=(slot-1)*Math.PI/4-Math.PI/2,z=.27,r=Math.sqrt(1-z*z);
 return {x:r*Math.cos(a),y:r*Math.sin(a),z};
}
/** Independent inclined app-moon tracks; keyboard focus freezes time. */
export function destinationMoonPoint(index:number,time:number):SpherePoint{
 const point=destinationPoint(index),phase=Math.max(0,time);
 if(phase===0)return point;
 return rotateZ(rotateY(point,phase*(.11+(index%4)*.025)),Math.sin(phase*.19+index)*.12-Math.sin(index)*.12);
}
/** Circular hit test in normalized stage coordinates. */
export function entryOrbContains(x:number,y:number,loaded:boolean=false){
 return Math.hypot(x-.5,y-.5)<=(loaded ? .245 : .215);
}
export function focusSphere(p:SpherePoint):SpherePose{
 const yaw=Math.atan2(-p.x,p.z);
 const v=rotateY(p,yaw);
 return {yaw,pitch:Math.atan2(v.y,v.z)-Math.atan2(-.83,Math.sqrt(1-.83**2)),roll:0};
}
export function projectSphere(p:SpherePoint){
 const perspective=1/(1-p.z*.14),radial=Math.hypot(p.x,p.y)*perspective;
 return {x:200+p.x*158*perspective,y:200+p.y*158*perspective,z:p.z,
  scale:.70+(p.z+1)*.18,stretch:.87+.13*Math.abs(p.z),
  opacity:p.z<0?.30+.40*(p.z+1):.87+.13*p.z,
  occluded:radial<.52};
}
export function orbitPoint(index:number,angle:number,time:number):SpherePoint{
 const ring=SPHERE_RINGS[index],a=ring.axis+time*ring.precession;
 return rotateZ(rotateX({x:ring.radius*Math.cos(angle),y:ring.radius*Math.sin(angle),z:0},ring.tilt+.07*Math.sin(time*.23+index*1.6)),a);
}
export function orbitalPaths(index:number,pose:SpherePose,time:number){
 let front="",back="";
 const samples=56;
 let previous=projectSphere(rotateSphere(orbitPoint(index,0,time),pose));
 for(let k=1;k<=samples;k++){
  const p=projectSphere(rotateSphere(orbitPoint(index,k*Math.PI*2/samples,time),pose));
  const line="M"+previous.x.toFixed(1)+" "+previous.y.toFixed(1)+"L"+p.x.toFixed(1)+" "+p.y.toFixed(1);
  if(previous.z+p.z>=0)front+=line;else back+=line;
  previous=p;
 }
 return {front,back};
}

/** Unit-quaternion trackball: camera-space rotations compose without Euler
 * singularities or direction reversals at the poles. */
export type SphereQuaternion={x:number;y:number;z:number;w:number};
export const SPHERE_IDENTITY:SphereQuaternion={x:0,y:0,z:0,w:1};
export function normalizeSphereQuaternion(q:SphereQuaternion):SphereQuaternion{
 const n=Math.hypot(q.x,q.y,q.z,q.w)||1;
 return {x:q.x/n,y:q.y/n,z:q.z/n,w:q.w/n};
}
export function composeSphereQuaternion(a:SphereQuaternion,b:SphereQuaternion):SphereQuaternion{
 return normalizeSphereQuaternion({
  x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,
  y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,
  z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,
  w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z
 });
}
export function sphereAxisAngle(axis:SpherePoint,angle:number):SphereQuaternion{
 const n=Math.hypot(axis.x,axis.y,axis.z);
 if(n<1e-9||Math.abs(angle)<1e-9)return {...SPHERE_IDENTITY};
 const k=Math.sin(angle/2)/n;
 return {x:axis.x*k,y:axis.y*k,z:axis.z*k,w:Math.cos(angle/2)};
}
export function sphereQuaternionFromPose(p:SpherePose){
 return composeSphereQuaternion(sphereAxisAngle({x:0,y:0,z:1},p.roll),composeSphereQuaternion(sphereAxisAngle({x:1,y:0,z:0},p.pitch),sphereAxisAngle({x:0,y:1,z:0},p.yaw)));
}
export function rotateSphereQuaternion(p:SpherePoint,q:SphereQuaternion):SpherePoint{
 const tx=2*(q.y*p.z-q.z*p.y),ty=2*(q.z*p.x-q.x*p.z),tz=2*(q.x*p.y-q.y*p.x);
 return {x:p.x+q.w*tx+q.y*tz-q.z*ty,y:p.y+q.w*ty+q.z*tx-q.x*tz,z:p.z+q.w*tz+q.x*ty-q.y*tx};
}
/** Hyperbolic rim extension gives the virtual ball a smooth, graspable edge. */
export function sphereTrackball(x:number,y:number):SpherePoint{
 const d=Math.hypot(x,y),z=d<Math.SQRT1_2?Math.sqrt(Math.max(0,1-d*d)):.5/Math.max(d,.001),n=Math.hypot(x,y,z);
 return {x:x/n,y:y/n,z:z/n};
}
export function sphereDragDelta(from:SpherePoint,to:SpherePoint):SpherePoint{
 const cross={x:from.y*to.z-from.z*to.y,y:from.z*to.x-from.x*to.z,z:from.x*to.y-from.y*to.x};
 const n=Math.hypot(cross.x,cross.y,cross.z);
 if(n<1e-8)return {x:0,y:0,z:0};
 const dot=Math.max(-1,Math.min(1,from.x*to.x+from.y*to.y+from.z*to.z));
 const angle=Math.atan2(n,dot)/n;
 return {x:cross.x*angle,y:cross.y*angle,z:cross.z*angle};
}
export function applySphereAngularDelta(q:SphereQuaternion,delta:SpherePoint){
 return composeSphereQuaternion(sphereAxisAngle(delta,Math.hypot(delta.x,delta.y,delta.z)),q);
}
/** Exact exponential coast integration, independent of 30/60/120 Hz. */
export function coastSphere(q:SphereQuaternion,v:SpherePoint,dt:number,friction=4.8){
 const seconds=Math.max(0,Math.min(.05,dt)),decay=Math.exp(-friction*seconds),travel=(1-decay)/friction;
 return {pose:applySphereAngularDelta(q,{x:v.x*travel,y:v.y*travel,z:v.z*travel}),velocity:{x:v.x*decay,y:v.y*decay,z:v.z*decay}};
}
export function orbitalQuaternionPaths(index:number,pose:SphereQuaternion,time:number){
 let front="",back="",lastFront:boolean|null=null;
 const samples=64;
 let previous=projectSphere(rotateSphereQuaternion(orbitPoint(index,0,time),pose));
 for(let k=1;k<=samples;k++){
  const p=projectSphere(rotateSphereQuaternion(orbitPoint(index,k*Math.PI*2/samples,time),pose));
  const isFront=(previous.z+p.z)>=0;
  const start=lastFront===isFront?"":"M"+previous.x.toFixed(1)+" "+previous.y.toFixed(1);
  const line=start+"L"+p.x.toFixed(1)+" "+p.y.toFixed(1);
  if(isFront)front+=line;else back+=line;
  lastFront=isFront;previous=p;
 }
 return {front,back};
}
