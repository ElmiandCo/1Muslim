// One existing visual layer, no media capture, speech state or second renderer.
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const finite=(n)=>typeof n==="number"&&Number.isFinite(n);
const middle=(a,b)=>(a+b)/2;
const point=(x,y,r,t)=>({x,y,r,t});
const mix=(a,b,t)=>a+(b-a)*t;
export function readDrawerOrbPose(transform,plane){
 const m=/^translate3d\(\s*([\d.eE+\-]+)px\s*,\s*([\d.eE+\-]+)px\s*,\s*0(?:px)?\s*\)\s*scale\(\s*([\d.eE+\-]+)\s*\)$/.exec(transform||"");
 if(!m)return null;
 const [dx,dy,scale]=m.slice(1).map(Number);
 if(![dx,dy,scale,plane.left,plane.top,plane.width,plane.height].every(finite)||scale<=0||plane.width<=0||plane.height<=0)return null;
 return {x:plane.left+plane.width/2+dx,y:plane.top+plane.height/2+dy,r:.335*Math.min(plane.width,plane.height)*scale};
}
/** Shrink, traverse the exposed side, rise/follow the slot height, then slide in.
 * Geometry is in CSS viewport coordinates. Tiny exposed strips take a direct
 * safe path rather than forcing the orb outside the viewport. */
export function planDrawerOrbPath(from,to,panel,viewport){
 const leftPanel=middle(panel.left,panel.right)<=middle(viewport.left,viewport.right);
 const free=leftPanel?viewport.right-panel.right:panel.left-viewport.left;
 const r=Math.max(3,Math.min(to.r,(free-6)/2));
 if(free<12||r<6)return [point(from.x,from.y,from.r,0),point(to.x,to.y,to.r,1)];
 const edgeX=leftPanel?panel.right+3+r:panel.left-3-r;
 const safeX=x=>clamp(x,viewport.left+r,viewport.right-r);
 const safeY=y=>clamp(y,viewport.top+r,viewport.bottom-r);
 return [point(from.x,from.y,from.r,0),point(safeX(from.x),safeY(from.y),r,.18),
  point(safeX(edgeX),safeY(from.y),r,.49),point(safeX(edgeX),safeY(to.y),r,.76),point(to.x,to.y,to.r,1)];
}
export function sampleDrawerOrbPath(path,fraction){
 const t=clamp(fraction,0,1);
 if(t===0)return {...path[0]};
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i];
  if(t<=b.t){const u=(t-a.t)/(b.t-a.t),ease=u*u*(3-2*u);
   return {x:mix(a.x,b.x,ease),y:mix(a.y,b.y,ease),r:mix(a.r,b.r,ease),t};}
 }
 return {...path[path.length-1]};
}
export function reverseDrawerOrbPath(path){return [...path].reverse().map(p=>({...p,t:1-p.t}));}
const vars=["--hh-recents-x","--hh-recents-y","--hh-recents-w","--hh-recents-h","--hh-recents-transform"];
const marker="data-hudhud-drawer-flight";
const present="data-hudhud-orb-present";
const circle=(box)=>({x:middle(box.left,box.right),y:middle(box.top,box.bottom),r:Math.min(20,box.width/2,box.height/2)});
const inBounds=(box,bounds)=>box.width>0&&box.height>0&&box.left>=bounds.left-1&&box.right<=bounds.right+1&&box.top>=bounds.top-1&&box.bottom<=bounds.bottom+1;
const shifted=(a,b)=>!a||Math.abs(a.x-b.x)>1||Math.abs(a.y-b.y)>1||Math.abs(a.r-b.r)>1;
/** Native manual popover moves the SAME mounted renderer into the top layer.
 * Its DOM parent, WebGL/canvas, existing animation clock, voice controller and
 * normal flight transform are unchanged. The underlying flight continues;
 * only the composited position is overridden during this visual transition.
 * Without top-layer support or a unique visible source, the real Talk button
 * remains accessible as text. Never mount a fake orb. */
export function mountDrawerOrbFlight({root,target,panel,isBlocked}){
 let active=null,frame=0,disposed=false,closing=false,pageSuspended=false,returnAt=0,returnFrom=null,returnPanel=null;
 let from=null,last=null,lastPanel=null,lastTarget=null,startAt=0,lastMeasure=-Infinity,nextLookup=0;
 let settleTarget=null,settleSince=0;
 const resetSettling=()=>{settleTarget=null;settleSince=0};
 const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
 const viewport=()=>{const v=window.visualViewport,left=v?.offsetLeft||0,top=v?.offsetTop||0;
  return {left,top,right:left+(v?.width||document.documentElement.clientWidth),bottom:top+(v?.height||window.innerHeight)}};
 const blocked=()=>pageSuspended||document.hidden||!root.isConnected||isBlocked();
 const release=()=>{
  const old=active;active=null;target.removeAttribute(present);
  if(!old)return;
  // A renderer may have been removed by a Home scene change. Clear only our
  // attributes and custom properties, never its live transform or opacity.
  try{old.layer.hidePopover()}catch{}
  old.layer.removeAttribute("popover");old.layer.removeAttribute(marker);
  for(const name of vars)old.layer.style.removeProperty(name);
  from=null;last=null;lastTarget=null;
 };
 const dispose=()=>{if(disposed)return;disposed=true;cancelAnimationFrame(frame);release();
  document.removeEventListener("visibilitychange",onHidden);
  window.removeEventListener("pagehide",onPageHide);
  window.removeEventListener("pageshow",onPageShow);
 };
 // Backgrounding cancels visual work immediately but is not an unmount.
 // Reacquire only the canonical renderer when a still-open drawer returns.
 const onHidden=()=>{
  if(disposed||pageSuspended)return;
  cancelAnimationFrame(frame);
  if(document.hidden){release();resetSettling();if(closing)dispose();return}
  lastMeasure=-Infinity;nextLookup=0;schedule();
 };
 // A persisted pagehide freezes a still-mounted document in browser history.
 // Release the visual lease, but let the exact same controller recover on pageshow.
 const onPageHide=event=>{
  if(!event.persisted||closing){dispose();return}
  pageSuspended=true;cancelAnimationFrame(frame);release();resetSettling();
 };
 const onPageShow=()=>{
  if(disposed||!pageSuspended)return;
  pageSuspended=false;lastMeasure=-Infinity;nextLookup=0;
  if(!document.hidden)schedule();
 };
 const source=()=>{
  const matches=Array.from(root.querySelectorAll(".hhPanes > .hhFlight > .shcNanoIdleLayer")).filter(layer=>{
   const plane=layer.parentElement,host=plane?.parentElement;
   const handle=host?.querySelector(":scope > .hhOrbHandle");
   if(!plane||!handle||handle.disabled||handle.dataset.held==="true"||plane.dataset.exiting==="true"||layer.hasAttribute("popover")||typeof layer.showPopover!=="function")return false;
   const style=getComputedStyle(plane);
   return style.display!=="none"&&style.visibility!=="hidden"&&Number(style.opacity)>.05&&Number(getComputedStyle(layer).opacity)>.05&&Boolean(readDrawerOrbPose(layer.style.transform,plane.getBoundingClientRect()));
  });
  return matches.length===1?{layer:matches[0],plane:matches[0].parentElement}:null;
 };
 const render=(entry,pose,box)=>{
  const w=box.width,h=box.height,scale=pose.r/(.335*Math.min(w,h));
  if(![w,h,scale,pose.x,pose.y].every(finite)||w<=0||h<=0||scale<=0)return false;
  const style=entry.layer.style;
  style.setProperty(vars[0],box.left+"px");style.setProperty(vars[1],box.top+"px");
  style.setProperty(vars[2],w+"px");style.setProperty(vars[3],h+"px");
  style.setProperty(vars[4],"translate3d("+(pose.x-box.left-w/2)+"px,"+(pose.y-box.top-h/2)+"px,0) scale("+scale+")");
  return true;
 };
 const lift=(entry,pose,box)=>{
  active=entry;entry.layer.setAttribute(marker,"true");
  if(!render(entry,pose,box)){release();return false}
  try{entry.layer.setAttribute("popover","manual");entry.layer.showPopover()}
  catch{release();return false}
  target.setAttribute(present,"true");return true;
 };
 const schedule=()=>{if(!disposed&&!pageSuspended)frame=requestAnimationFrame(tick)};
 function tick(now){
  if(disposed)return;
  if(blocked()){release();resetSettling();if(closing||!root.isConnected)dispose();else if(!document.hidden)schedule();return}
  if(active&&!active.layer.matches(":popover-open")){
   // Native popover state can be lost when Home moves the same DOM node
   // between frames. Connectedness alone cannot establish top-layer ownership.
   release();resetSettling();
   if(closing)dispose();else schedule();
   return;
  }
  if(active){
   // The top-layer override must not keep a retired or newly hidden Home
   // renderer visible when its canonical handle/plane loses eligibility.
   const handle=active.plane.parentElement?.querySelector(":scope > .hhOrbHandle");
   const style=getComputedStyle(active.plane);
   if(!active.layer.isConnected||!active.plane.isConnected||!handle||handle.disabled||
    handle.dataset.held==="true"||active.plane.dataset.exiting==="true"||
    style.display==="none"||style.visibility==="hidden"||Number(style.opacity)<=.05){
    release();resetSettling();
   }
  }
  if(closing){
   if(!active||!returnFrom||!returnPanel||motion.matches){dispose();return}
   const box=active.plane.getBoundingClientRect(),home=readDrawerOrbPose(active.layer.style.transform,box);
   if(!home){dispose();return}
   const progress=(now-returnAt)/560;
   if(progress>=1){dispose();return}
   const path=reverseDrawerOrbPath(planDrawerOrbPath(home,returnFrom,returnPanel,viewport()));
   if(!render(active,sampleDrawerOrbPath(path,progress),box)){dispose();return}
   schedule();return;
  }
  if(!target.isConnected||!panel.isConnected){dispose();return}
  // No floating orb may cover a different row when its real slot is scrolled
  // out of view. Drawer drags and resize changes cancel to live geometry.
  if(now-lastMeasure<45&&active&&now-startAt>=760){schedule();return}
  lastMeasure=now;
  const pb=panel.getBoundingClientRect(),tb=target.getBoundingClientRect(),vb=viewport();
  if(panel.parentElement?.dataset.dragging==="true"||!inBounds(tb,pb)||!inBounds(tb,vb)){
   release();resetSettling();schedule();return;
  }
  const to=circle(tb);
  if(!active){
   // The drawer's own entrance transition moves the slot. Starting the orb
   // while that slot is moving would snap its 760ms flight to completion on
   // the very next frame. Wait for stationary geometry; reduced motion does
   // not wait or animate. This also prevents docking during a scrolling drag.
   if(!motion.matches){
    const panelAnimating=typeof panel.getAnimations==="function"&&panel.getAnimations().some(animation=>animation.playState==="running"||animation.pending);
    if(panelAnimating||!settleTarget||Math.abs(settleTarget.x-to.x)>.25||Math.abs(settleTarget.y-to.y)>.25||Math.abs(settleTarget.r-to.r)>.25){
     settleTarget=to;settleSince=now;schedule();return;
    }
    if(now-settleSince<80){schedule();return}
   }
   if(now<nextLookup){schedule();return}
   nextLookup=now+150;
   const entry=source();
   if(!entry){schedule();return}
   const box=entry.plane.getBoundingClientRect(),pose=readDrawerOrbPose(entry.layer.style.transform,box);
   if(!pose||!lift(entry,pose,box)){schedule();return}
   from=pose;last=pose;lastTarget=to;lastPanel=pb;startAt=now;resetSettling();
  }
  const box=active.plane.getBoundingClientRect();
  // Directly follow a moved/scrolling destination rather than animating
  // through unrelated controls; the normal entry path runs only once.
  if(shifted(lastTarget,to)){startAt=now-760;lastTarget=to}
  // Reduced motion completes this entrance, rather than pausing its clock.
  // Turning the preference off must never rewind a settled orb into the page.
  if(motion.matches)startAt=now-760;
  const progress=clamp((now-startAt)/760,0,1);
  const pose=progress===1?to:sampleDrawerOrbPath(planDrawerOrbPath(from,to,pb,vb),progress);
  if(!render(active,pose,box)){release();schedule();return}
  last=pose;lastPanel=pb;schedule();
 }
 document.addEventListener("visibilitychange",onHidden);
 window.addEventListener("pagehide",onPageHide);
 window.addEventListener("pageshow",onPageShow);
 schedule();
 return {close(){
  if(disposed||closing)return;
  if(!active||!last||!lastPanel||blocked()||motion.matches){dispose();return}
  closing=true;returnAt=performance.now();returnFrom=last;returnPanel=lastPanel;
 },dispose};
}
