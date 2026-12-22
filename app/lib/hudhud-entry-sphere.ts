/** Spatial entrance geometry: a genuine sphere with independent orbital planes.
 * Screen coordinates use an orthographic-like perspective camera facing +Z. */
export type SpherePoint={x:number;y:number;z:number};
export type SpherePose={yaw:number;pitch:number;roll:number};
export const SPHERE_DESTINATIONS=["kaaba","quran","deepwatch","search","messenger","shop","news"] as const;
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
 const a=(index-1)*Math.PI/3-Math.PI/2,z=.27,r=Math.sqrt(1-z*z);
 return {x:r*Math.cos(a),y:r*Math.sin(a),z};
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
 return rotateZ(rotateX({x:ring.radius*Math.cos(angle),y:ring.radius*Math.sin(angle),z:0},ring.tilt),a);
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
