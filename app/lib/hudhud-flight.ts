/** CSS pixels and seconds. No React state, media commands or audio clock ownership. */
import type {HudHudMovement} from "./hudhud-orb-movement";
export type Point={x:number;y:number};
export type Box={left:number;right:number;top:number;bottom:number};
type Sample=Point&{t:number};
export type Space={
 w:number;h:number;intro?:boolean;depart?:boolean;focus?:Box;visible:Box;upper:Box;lower:Box;blocked:Box[];
 photo:boolean;active:boolean;listening:boolean;energy:number;reduce:boolean;
};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max));
const approach=(a:number,b:number,rate:number,dt:number)=>b+(a-b)*Math.exp(-rate*dt);
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const zero=()=>({x:0,y:0});
const fit=(p:Point,b:Box,r:number)=>({
 x:clamp(p.x,Math.min((b.left+b.right)/2,b.left+r),Math.max((b.left+b.right)/2,b.right-r)),
 y:clamp(p.y,Math.min((b.top+b.bottom)/2,b.top+r),Math.max((b.top+b.bottom)/2,b.bottom-r))
});
const clearance=(p:Point,b:Box)=>Math.hypot(Math.max(0,b.left-p.x,p.x-b.right),Math.max(0,b.top-p.y,p.y-b.bottom));

/** Least-squares slope over the last 100 ms tolerates uneven pointer delivery.
 * A pause at the end of a fast drag means the user placed the orb. */
export function releaseVelocity(samples:Sample[]){
 const end=samples[samples.length-1];
 if(!end)return zero();
 const recent=samples.filter(p=>p.t>=end.t-100);
 if(recent.length<2||end.t-recent[0].t<8)return zero();
 const mean=recent.reduce((sum,p)=>sum+p.t,0)/recent.length;
 let x=0,y=0,d=0;
 for(const p of recent){
  const t=(p.t-mean)/1000;
  x+=t*(p.x-end.x);y+=t*(p.y-end.y);d+=t*t;
 }
 const scale=Math.min(1,3800*d/(Math.hypot(x,y)||1))/d;
 return {x:x*scale,y:y*scale};
}

export class HudHudFlight{
 p:Point;v=zero();radius:number;
 anchor:Point|null=null;
 movement:HudHudMovement|null=null;
 private roamSince:number|null=null;
 private roamFirstLower=false;
 coast=0;elapsed=0;phase=0;recovery=2;
 private hold:{offset:Point;start:Sample;last:Sample;drag:boolean;samples:Sample[]}|null=null;
 private goal:Point;
 private nextPlan=0;
 private docking=false;
 private oldWidth:number;private oldHeight:number;
 constructor(space:Space,anchor:Point|null=null){
  this.oldWidth=space.w;this.oldHeight=space.h;
  this.anchor=anchor;
  this.p=anchor?{x:anchor.x*space.w,y:anchor.y*space.h}:
   {x:(space.upper.left+space.upper.right)/2,y:(space.upper.top+space.upper.bottom)/2};
  this.goal=this.p;
  this.radius=clamp(Math.min(space.w,space.h)*.074,22,34);
 }
 get held(){return !!this.hold}
 get descending(){return !!this.descent&&!this.introComplete}
 get dragging(){return !!this.hold?.drag}
 invalidate(){this.nextPlan=0}
 /** Motion consent changes only the existing integrator. */
 setMovement(mode:HudHudMovement,s:Space){
  this.movement=mode;this.coast=0;this.recovery=2;this.handoff=null;this.opacity=1;
  this.descent=null;this.introComplete=true;this.roamSince=null;
  if(mode==="roam"){
   this.anchor=null;this.roamSince=this.elapsed;
   const midpoint=(b:Box)=>({x:(b.left+b.right)/2,y:(b.top+b.bottom)/2});
   this.roamFirstLower=distance(this.p,midpoint(s.upper))<=distance(this.p,midpoint(s.lower));
  }else if(mode.startsWith("nudge-")){
   const amount=Math.min(58,Math.max(26,Math.min(s.w,s.h)*.12));
   const dx=mode==="nudge-left"?-amount:mode==="nudge-right"?amount:0;
   const dy=mode==="nudge-up"?-amount:mode==="nudge-down"?amount:0;
   const dest=fit({x:this.p.x+dx,y:this.p.y+dy},s.visible,Math.max(25,this.radius+7));
   this.anchor={x:dest.x/s.w,y:dest.y/s.h};this.movement="fixed";this.v=zero();
  }else if(mode!=="nearby"&&mode!=="fixed"){
   // Clear a previous hand-placed anchor. The desired area is resolved on
   // every layout measurement, so swapped panes and resized cards work.
   this.anchor=null;this.v=zero();
  }else{
   const dest=fit(this.p,s.visible,Math.max(23,this.radius));
   this.anchor={x:dest.x/s.w,y:dest.y/s.h};this.v=zero();
  }
  this.goal={...this.p};this.invalidate();
 }
 grab(s:Sample){
  this.hold={offset:{x:this.p.x-s.x,y:this.p.y-s.y},start:s,last:s,drag:false,samples:[s]};
  this.coast=0;this.recovery=2;this.v=zero();
 }
 move(s:Sample){
  const h=this.hold;if(!h)return;
  h.last=s;h.drag ||= distance(h.start,s)>6;
  h.samples.push(s);
  while(h.samples.length>2&&h.samples[1].t<s.t-120)h.samples.shift();
 }
 release(s:Sample,space:Space){
  const h=this.hold;if(!h)return "cancel";
  this.move(s);this.hold=null;this.invalidate();
  if(!h.drag)return s.t-h.start.t<450?"tap":"hold";
  this.handoff=null;this.opacity=1;this.movement=null;this.roamSince=null;
  const v=releaseVelocity(h.samples),speed=Math.hypot(v.x,v.y);
  if(speed>=320&&!space.reduce){
   this.v=v;this.coast=1+Math.min(1.45,(speed-320)/2200);this.recovery=0;
   return "throw";
  }
  const dest=fit({x:s.x+h.offset.x,y:s.y+h.offset.y},space.visible,Math.max(23,this.radius));
  this.anchor={x:dest.x/space.w,y:dest.y/space.h};
  this.v=zero();
  return "place";
 }
 cancel(){this.hold=null;this.v=zero();this.invalidate()}
 private plan(s:Space){
  const {upper,lower,visible,w,h}=s;
  const explicitRoam=this.movement==="roam"&&this.roamSince!==null&&!s.reduce&&!s.intro;
  const cycle=s.reduce||s.intro?0:Math.floor((explicitRoam?this.elapsed-this.roamSince!:this.elapsed)/4);
  const preferred=this.anchor&&{x:this.anchor.x*w,y:this.anchor.y*h};
  const directed=this.movement!==null&&this.movement!=="roam"&&this.movement!=="nearby"&&this.movement!=="fixed";
  if(directed){
   const mode=this.movement!;
   const topIsUpper=(upper.top+upper.bottom)<=(lower.top+lower.bottom);
   const sideBySide=Math.min(upper.bottom,lower.bottom)-Math.max(upper.top,lower.top)>Math.min(upper.bottom-upper.top,lower.bottom-lower.top)*.55;
   const top=topIsUpper?upper:lower,bottom=topIsUpper?lower:upper;
   const union={left:Math.min(upper.left,lower.left),right:Math.max(upper.right,lower.right),top:Math.min(upper.top,lower.top),bottom:Math.max(upper.bottom,lower.bottom)};
   const midY=(union.top+union.bottom)/2,midX=(union.left+union.right)/2;
   const wantsTop=mode==="top"||mode.startsWith("top-"),wantsBottom=mode==="bottom"||mode.startsWith("bottom-");
   const wantsLeft=mode==="left"||mode.endsWith("-left"),wantsRight=mode==="right"||mode.endsWith("-right");
   const vertical=wantsTop?(sideBySide?{...union,bottom:midY}:top):wantsBottom?(sideBySide?{...union,top:midY}:bottom):union;
   const wanted=wantsLeft?{...vertical,right:Math.min(vertical.right,midX)}:wantsRight?{...vertical,left:Math.max(vertical.left,midX)}:vertical;
   const region={left:Math.max(wanted.left,visible.left),right:Math.min(wanted.right,visible.right),top:Math.max(wanted.top,visible.top),bottom:Math.min(wanted.bottom,visible.bottom)};
   const r=Math.max(25,this.radius+8),fits=region.right-region.left>=2*r&&region.bottom-region.top>=2*r;
   // Never scroll or cover a control just to force an offscreen target.
   const area=fits?region:visible;
   const target=fit({
    x:wantsLeft?area.left+(area.right-area.left)*.26:wantsRight?area.right-(area.right-area.left)*.26:mode==="center"?(area.left+area.right)/2:this.p.x,
    y:wantsTop?area.top+(area.bottom-area.top)*.26:wantsBottom?area.bottom-(area.bottom-area.top)*.26:mode==="center"?(area.top+area.bottom)/2:this.p.y
   },area,r);
   this.docking=true;
   let best=Infinity;
   const consider=(candidate:Point)=>{
    const p=fit(candidate,area,r);
    let cost=mode==="edge"?distance(p,this.p):distance(p,target)+.12*distance(p,this.p);
    for(const obstacle of s.blocked){const gap=clearance(p,obstacle);if(gap<r)cost+=2000+(r-gap)*15}
    if(cost<best){best=cost;this.goal=p}
   };
   if(mode!=="edge")consider(target);
   for(const x of [0,.25,.5,.75,1])for(const y of [0,.25,.5,.75,1]){
    if(mode==="edge"&&x!==0&&x!==1&&y!==0&&y!==1)continue;
    consider({x:area.left+x*(area.right-area.left),y:area.top+y*(area.bottom-area.top)});
   }
   return;
  }
  // Visit the last spoken word on alternate legs. Move beside the line,
  // leaving the live captions above the flight layer throughout the approach.
  const roamLower=explicitRoam&&(cycle%2===0?this.roamFirstLower:!this.roamFirstLower);
  const focus=!s.reduce&&!preferred&&(explicitRoam?roamLower:cycle%2===1)?s.focus:undefined;
  const region=focus?lower:explicitRoam?(roamLower?lower:upper):s.active||cycle%2===0?upper:lower;
  this.docking=!preferred&&((s.photo&&region===upper)||cycle%3===2);
  const r=Math.max(25,this.radius+7);
  // Inspect photo edges, leaving the subject at the center clear. Recheck
  // all four corners as well as interior points when controls or text move.
  const near=focus?{x:(focus.left+focus.right)/2,y:focus.top-r-13}:null;
  const nearRadius=Math.min(52,Math.max(26,Math.min(w,h)*.12));
  const localTarget=preferred&&this.movement==="nearby"&&!s.reduce?{x:preferred.x+Math.sin(this.phase*.7)*nearRadius*.65,y:preferred.y+Math.cos(this.phase*.62)*nearRadius*.65}:null;
  const target=localTarget??preferred??near??(this.docking?
   {x:cycle%2?region.left:region.right,y:cycle%4<2?region.top:region.bottom}:
   {x:region.left+(.5+.28*Math.sin(this.phase*.71))*(region.right-region.left),
    y:region.top+(.5+.24*Math.cos(this.phase*.89))*(region.bottom-region.top)});
  let best=Infinity;
  const consider=(candidate:Point)=>{
   const p=fit(candidate,visible,r);
   let cost=distance(p,target)+.12*distance(p,this.p);
   if(preferred&&this.movement==="nearby"&&distance(p,preferred)>nearRadius)cost+=800+(distance(p,preferred)-nearRadius)*8;
   if(explicitRoam&&(p.x<region.left||p.x>region.right||p.y<region.top||p.y>region.bottom))cost+=180;
   for(const obstacle of s.blocked){
    const gap=clearance(p,obstacle);
    if(gap<r)cost+=2000+(r-gap)*15;
   }
   if(cost<best){best=cost;this.goal=p}
  };
  consider(localTarget??preferred??fit(target,region,r));
  if(preferred&&this.movement==="nearby")for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])consider({x:preferred.x+Math.cos(a)*nearRadius*.72,y:preferred.y+Math.sin(a)*nearRadius*.72});
  if(focus&&near){
   consider(fit({x:near.x,y:focus.bottom+r+13},lower,r));
   for(const x of [focus.left-r-12,focus.right+r+12])consider(fit({x,y:(focus.top+focus.bottom)/2},lower,r));
  }
  for(const pane of s.intro&&!preferred?[upper]:[region,region===upper?lower:upper]){
   if(pane.right-pane.left<2*r||pane.bottom-pane.top<2*r)continue;
   for(const x of [0,.25,.5,.75,1])for(const y of [0,.33,.67,1]){
    consider(fit({x:pane.left+x*(pane.right-pane.left),y:pane.top+y*(pane.bottom-pane.top)},pane,r));
   }
  }
 }
 // The same integrator and hit target own both legs of the handoff. A
 // deliberate drag takes control again without changing the audio bookmark.
 private descent:{from:Point;velocity:Point;to:Point;time:number}|null=null;
 introComplete=false;
 private depart(dt:number,s:Space,mode:string){
  if(!s.depart){this.descent=null;this.introComplete=false;return false}
  if(this.introComplete)return false;
  // A grab, throw, placed position or explicit presentation takes priority.
  if(this.held||this.coast>0||this.anchor||this.movement||s.reduce||mode!=="free"){
   this.descent=null;this.introComplete=true;return false;
  }
  const b=s.lower;
  const leg=this.descent??={from:{...this.p},velocity:{...this.v},time:0,
   to:fit({x:(b.left+b.right)/2,y:(b.top+b.bottom)/2},s.visible,this.radius+3)};
  const duration=1.55;
  leg.time+=clamp(dt,0,.05);
  const u=Math.min(1,leg.time/duration);
  // Quintic interpolation matches incoming velocity, then settles with
  // zero velocity and acceleration. Only this path writes the position.
  const ease=u**3*(10-15*u+6*u*u),carry=duration*u*(1-u)**3*(1+3*u);
  for(const k of ["x","y"] as const)
   this.p[k]=leg.from[k]+(leg.to[k]-leg.from[k])*ease+leg.velocity[k]*carry;
  if(u===1){
   this.introComplete=true;this.v=zero();this.recovery=0;this.invalidate();
  }
  return true;
 }
 private mode="free";
 private handoff:{from:Point;r:number;time:number}|null=null;
 opacity=1;
 private present(dt:number,s:Space,mode:string){
  if(mode!==this.mode){
   this.mode=mode;
   this.handoff=mode==="free"?null:{from:{...this.p},r:this.radius,time:0};
   this.opacity=1;this.v=zero();this.coast=0;this.invalidate();
  }
  if(this.dragging)this.handoff=null;
  const leg=this.handoff;
  if(!leg||this.held){this.opacity=1;return false}
  const large=mode==="listening",a=s.upper,b=s.visible;
  const clip={left:Math.max(a.left,b.left),right:Math.min(a.right,b.right),
   top:Math.max(a.top,b.top),bottom:Math.min(a.bottom,b.bottom)};
  const area=clip.right-clip.left>70&&clip.bottom-clip.top>70?clip:b;
  const span=Math.min(area.right-area.left,area.bottom-area.top);
  const r=large?Math.min(104,span*.29):clamp(span*.08,22,32);
  let dest=large?{x:(area.left+area.right)/2,y:(area.top+area.bottom)/2}:
   {x:area.right-r-13,y:area.bottom-r-13};
  if(!large){
   // Slide along the edge when the preferred corner contains a control.
   const candidates=[dest,...[1,2,3].flatMap(i=>[
    {...dest,y:dest.y-i*r},{...dest,x:dest.x-i*r}])];
   dest=candidates.find(p=>p.y>area.top+r&&p.x>area.left+r&&s.blocked.every(box=>clearance(p,box)>r+3))??dest;
  }
  leg.time+=Math.min(.1,dt);
  const exitSeconds=2;
  const t=s.reduce?1:Math.min(1,(leg.time-exitSeconds-.05)/.55);
  const ease=(u:number)=>u*u*(3-2*u);
  const mix=(x:number,y:number,u:number)=>x+(y-x)*u;
  if(t<0){
   const u=ease(Math.min(1,leg.time/exitSeconds));
   this.p={x:mix(leg.from.x,large?area.left+leg.r:area.right-leg.r,u),
    y:mix(leg.from.y,large?area.top+span*.25:dest.y,u)};
   this.radius=mix(leg.r,r*.75,u);
   this.opacity=1-u;
  }else if(t<1){
   const u=t,rest=(1-u)**3;
   this.opacity=Math.min(1,u*4);
   this.p={x:dest.x+(large?-1:1)*rest*r*2,y:dest.y+rest*r};
   this.radius=r*(1-rest*.25+(large?.14:0)*Math.sin(Math.PI*u));
  }else{
   const rate=s.reduce?1:1-Math.exp(-dt*12);
   this.opacity=1;
   this.p={x:mix(this.p.x,dest.x,rate),y:mix(this.p.y,dest.y,rate)};
   this.radius=mix(this.radius,r*(1+.08*s.energy),rate);
  }
  return true;
 }
 step(dt:number,s:Space,mode="free"){
  if(s.w!==this.oldWidth||s.h!==this.oldHeight){
   if(this.descent){this.descent=null;this.introComplete=true;this.v=zero();this.recovery=0}
   this.p={x:this.p.x*s.w/this.oldWidth,y:this.p.y*s.h/this.oldHeight};
   this.oldWidth=s.w;this.oldHeight=s.h;this.invalidate();
  }
  if(this.depart(dt,s,mode)||this.present(dt,s,mode))return;
  if(s.reduce){this.coast=0;this.v=zero()}
  if(this.elapsed>=this.nextPlan&&!this.held){
   this.plan(s);this.nextPlan=this.elapsed+.15;
  }
  // Fixed upper bound on integration steps keeps damping and rebounds stable
  // across 30/60/120 Hz displays. Ignore elapsed background-tab time.
  let left=Math.min(.1,Math.max(0,dt));
  while(left>1e-8){
   const t=Math.min(1/120,left);left-=t;
   this.elapsed+=t;
   if(!s.reduce)this.phase+=t*(1.22+s.energy*.72);
   const unit=Math.min(s.w,s.h);
   const base=clamp(unit*.074,22,34);
   const lift=s.reduce?0:Math.max(0,Math.sin(this.phase*.54))**3;
   const normal=base*(this.anchor ? 1.08 : s.photo||this.docking ? .76 : .89+.31*lift);
   const wanted=this.held?Math.min(18,base*.6):normal+(s.reduce?0:1.7*Math.sin(this.phase*.91));
   this.radius=Math.min(unit*.23,approach(this.radius,wanted,this.held?15:5,t));
   const edge=this.radius+3;
   if(this.hold){
    const {last,offset,drag}=this.hold;
    if(drag){
     const dest=fit({x:last.x+offset.x,y:last.y+offset.y},s.visible,edge);
     this.p.x=approach(this.p.x,dest.x,90,t);
     this.p.y=approach(this.p.y,dest.y,90,t);
    }
    continue;
   }
   if(this.coast>0){
    this.coast=Math.max(0,this.coast-t);
    this.v.x*=Math.exp(-1.04*t);this.v.y*=Math.exp(-1.04*t);
   }else{
    this.recovery+=t;
    const blend=1-Math.exp(-this.recovery*4);
    const drift=s.reduce?0:this.movement==="fixed"?0:this.movement&&this.movement!=="roam"&&this.movement!=="nearby"?1.5:this.anchor?1.5:this.docking?3:7;
    const aim=fit({x:this.goal.x+drift*Math.sin(this.phase*1.35),
     y:this.goal.y+drift*(s.listening?1.2:.8)*Math.sin(this.phase*2.1)-s.energy*drift},s.visible,edge);
    const speed=Math.min(1,185/Math.max(1,distance(aim,this.p)*2.25));
    const rate=s.reduce?24:5*blend;
    for(const k of ["x","y"] as const){
     if(s.reduce)this.p[k]=approach(this.p[k],aim[k],rate,t);
     else this.v[k]=approach(this.v[k],(aim[k]-this.p[k])*2.25*speed,rate,t);
    }
   }
   for(const k of ["x","y"] as const){
    const max=(k==="x"?s.w:s.h)-edge;
    this.p[k]+=this.v[k]*t;
    if(this.p[k]<edge||this.p[k]>max){
     const sign=this.p[k]<edge?1:-1;
     this.p[k]=clamp(this.p[k],edge,max);
     if(this.v[k]*sign<0)this.v[k]*=this.coast>0?-.82:0;
    }
   }
  }
 }
}
