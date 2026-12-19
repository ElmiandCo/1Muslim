export type Vec2={x:number;z:number};
/** Braking and acceleration are measured in world units per second squared. */
export function groundVelocity(current:Vec2,target:Vec2,seconds:number):Vec2 {
 const dt=Math.min(.05,Math.max(0,Number.isFinite(seconds)?seconds:0));
 const oppose=current.x*target.x+current.z*target.z<0;
 const moving=Math.hypot(target.x,target.z)>.01;
 const rate=oppose?44:moving?29:38;
 const x=target.x-current.x,z=target.z-current.z,d=Math.hypot(x,z);
 if(d<=rate*dt||d<1e-8)return {...target};
 return {x:current.x+x*rate*dt/d,z:current.z+z*rate*dt/d};
}
