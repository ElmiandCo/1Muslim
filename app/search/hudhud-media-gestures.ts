import type {Pane} from "./hudhud-pane-camera";
import {liftScale,paneLayers,type HeldPane} from "./hudhud-pane-exchange.ts";
import {pinchAxis} from "../lib/hudhud-home-card-gestures.mjs";

type Point = {x:number; y:number};
type Options = {
 host:HTMLElement;
 surface:HTMLElement;
 onTransfer:(destination:Pane,held:HeldPane)=>boolean;
 onActivity:()=>void;
 onTap:()=>void;
};

const clamp = (n:number, min:number, max:number) => Math.max(min, Math.min(max, n));
const distance = (a:Point, b:Point) => Math.hypot(a.x-b.x,a.y-b.y);
const point = (event:Touch | PointerEvent) => ({x:event.clientX,y:event.clientY});
const bearing = (a:Point, b:Point) => Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
const center = (a:Point,b:Point) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const origin = {x:0,y:0};

export const quarterTurn = (degrees:number) => Math.round(degrees/90)*90;
// Use the shortest angular delta when a finger crosses the -180°/+180° seam.
export const turnDelta = (from:number,to:number) => (to-from+540)%360-180;

// Project the screen pointer onto the range's local horizontal axis. The
// center stays valid after rotation; its axis-aligned bounding-box width does not.
export function mediaSeekRatio(pointer:Point,center:Point,width:number,angle:number,scale=1){
 const radians=angle*Math.PI/180;
 const along=(pointer.x-center.x)*Math.cos(radians)+(pointer.y-center.y)*Math.sin(radians);
 return clamp(.5+along/Math.max(1,width*scale),0,1);
}

export function mediaFit(width:number, height:number, angle:number, zoom:number, offset:Point,cover=true){
 const radians = angle*Math.PI/180;
 const c = Math.abs(Math.cos(radians)), s = Math.abs(Math.sin(radians));
 const w = width*c+height*s, h = height*c+width*s;
 const fit = width>0&&height>0 ? cover?Math.max(w/width,h/height):Math.min(width/w,height/h) : 1;
 const scale = fit*zoom;
 if(cover){
  const cos=Math.cos(radians),sin=Math.sin(radians);
  const limitU=Math.max(0,(width*scale-w)/2),limitV=Math.max(0,(height*scale-h)/2);
  const u=clamp(cos*offset.x+sin*offset.y,-limitU,limitU);
  const v=clamp(-sin*offset.x+cos*offset.y,-limitV,limitV);
  return {scale,x:cos*u-sin*v,y:sin*u+cos*v};
 }
 const maxX = Math.max(0,(w*scale-width)/2), maxY = Math.max(0,(h*scale-height)/2);
 return {scale,x:clamp(offset.x,-maxX,maxX),y:clamp(offset.y,-maxY,maxY)};
}

export function dropPane(position:number, speed:number, midpoint:number):Pane{
 // A quick flick carries the release point forward for up to 160 ms.
 const travel = Math.abs(speed)>.45 ? clamp(speed,-3,3)*160 : 0;
 return position+travel>=midpoint ? "bottom" : "top";
}

function mediaTarget(target:EventTarget|null,y:number){
 if(!(target instanceof Element))return false;
 if(target.closest(".hhMediaGrip"))return true;
 if(target.closest(
  "a,input,textarea,select,iframe,[role=slider],[contenteditable=true],button:not(.shcIdleInterestTap,.shcRequestedPhotoTap),"+
  ".hhVisualTrack,.hhVisualResultCard,.hhNarrationTrack,.hhOrbHandle,.hhTransport,.hhMediaControls,.hhCinemaBar,.hhCinemaTransport,.hhCinemaDetail,.hhCinemaNotice,.hudStoryVideoActions,"+
  ".shcQuranLanding,.hldQuranArt,.qcnRoot,.hldCompass,.shcCurrentGameControls,.hldMovieGrid,.hldMediaInfo"
 ))return false;
 if(target instanceof HTMLVideoElement && target.controls && y>target.getBoundingClientRect().bottom-56)return false;
 return true;
}

/** One gesture owner per mounted visual pane. Touch events stay passive to
 * page scrolling until a second finger, zoomed pan, or deliberate hold. */
export function mountMediaGestures({host,surface,onTransfer,onActivity,onTap}:Options){
 const controller = new AbortController();
 const capture = {signal:controller.signal,capture:true,passive:false};
 const reduced = matchMedia("(prefers-reduced-motion: reduce)");
 const landscape = matchMedia("(orientation: landscape)");
 const horizontal=()=>host.dataset.desktopLayout&&!host.dataset.cinema&&!host.dataset.nasa&&!host.dataset.pinned&&host.dataset.chartFull!=="true"&&!host.dataset.chatFull?host.dataset.desktopLayout==="side":landscape.matches;
 let zoom=1, angle=0, offset=origin;
 let hold=0, suppressClickUntil=0, mouseId:number|null=null;
 let finishingPinch=false;
 let start=origin, last=origin, lastTime=0, speed=0, anchor=origin;
 let mode:"idle"|"waiting"|"drag"|"pinch"|"pan"="idle";
 let pinch:{span:number;zoom:number;bearing:number;center:Point;axis:"vertical"|"horizontal"|null}|null=null;
 let lastMediaTap=0;
 let carried:HTMLElement[]=[];
 let animations:Animation[]=[];
 let activityAt=0;
 surface.dataset.mediaGestures="true";

 function render(){
  const visual=surface.querySelector<HTMLElement>(".hudStoryVideoMount");
  const frame=mediaFit(visual?.clientWidth||surface.clientWidth,visual?.clientHeight||surface.clientHeight,angle,zoom,offset,!surface.classList.contains("shcRestoredCommandDock"));
  offset={x:frame.x,y:frame.y};
  surface.style.setProperty("--hh-media-x",frame.x+"px");
  surface.style.setProperty("--hh-media-y",frame.y+"px");
  surface.style.setProperty("--hh-media-angle",angle+"deg");
  surface.style.setProperty("--hh-media-scale",String(frame.scale));
  surface.dataset.mediaZoomed=String(zoom>1);
  if(!surface.classList.contains("shcRestoredCommandDock")){
   const turned=Math.abs(quarterTurn(angle)%180)===90;
   host.style.setProperty("--hh-controls-angle",angle+"deg");
   host.style.setProperty("--hh-controls-width",(turned?surface.clientHeight:surface.clientWidth)+"px");
   host.style.setProperty("--hh-controls-height",(turned?surface.clientWidth:surface.clientHeight)+"px");
  }
  if(surface.classList.contains("shcRestoredCommandDock")){
   host.style.setProperty("--hh-speech-angle",angle+"deg");
   host.style.setProperty("--hh-speech-scale",String(frame.scale));
  }
 }
 function settle(){
  delete surface.dataset.mediaFraming;
  angle=quarterTurn(angle);
  if(zoom<1.04)zoom=1;
  render();
 }
 const observer=new ResizeObserver(render);
 observer.observe(surface);
 function cancelHold(){window.clearTimeout(hold)}
 function finishAnimation(){
  for(const animation of animations)animation.cancel();
  animations=[];
  for(const item of carried){
   delete item.dataset.mediaDragging;
   item.style.removeProperty("--hh-carry");
   item.style.removeProperty("--hh-lift-scale");
  }
  carried=[];
 }
 function dragTo(p:Point){
  // Shrink about the contact point instead of jumping to the pane center.
  const shiftX=p.x-start.x+anchor.x;
  const shiftY=p.y-start.y+anchor.y;
  for(const item of carried)item.style.setProperty("--hh-carry",shiftX+"px "+shiftY+"px");
 }
 // Avoid forcing a React render on every input sample during a drag.
 function activity(){
  const now=performance.now();
  if(now-activityAt<180)return;
  activityAt=now;
  onActivity();
 }
 function begin(p:Point){
  if(host.dataset.exchanging)return;
  delete host.dataset.suppressPaneTap;
  finishAnimation();
  suppressClickUntil=0;
  start=last=p;
  speed=0;
  mode="waiting";
  onActivity();
  hold=window.setTimeout(()=>{
   if(mode!=="waiting"||host.dataset.exchanging)return;
   mode="drag";
   lastTime=performance.now();
   const rect=surface.getBoundingClientRect();
   anchor={x:(start.x-rect.left-rect.width/2)*(1-liftScale),y:(start.y-rect.top-rect.height/2)*(1-liftScale)};
   carried=paneLayers(host,surface);
   for(const item of carried){
    item.dataset.mediaDragging=item===surface?"true":"overlay";
    item.style.setProperty("--hh-lift-scale",String(liftScale));
   }
   dragTo(last);
   if(!reduced.matches&&typeof surface.animate==="function")animations=carried.map(item=>item.animate(
    [{scale:"1",translate:"0px 0px"},{scale:String(liftScale),translate:"var(--hh-carry)"}],
    {duration:220,easing:"ease-out"}));
  },380);
 }
 function move(p:Point){
  if(mode==="waiting"&&distance(start,p)>8){
   cancelHold();
   mode=zoom>1?"pan":"idle";
  }
  if(mode==="drag"){
   const now=performance.now(), axis=horizontal()?"x":"y";
   const dt=Math.max(8,now-lastTime);
   speed=(p[axis]-last[axis])/dt;
   lastTime=now;
   dragTo(p);
  }else if(mode==="pan"){
   surface.dataset.mediaFraming="true";
   offset={x:offset.x+p.x-last.x,y:offset.y+p.y-last.y};
   render();
  }else return;
  last=p;
  activity();
 }
 function drop(p:Point,cancel:boolean){
  const rect=surface.getBoundingClientRect();
  const bounds=host.getBoundingClientRect();
  const wide=horizontal();
  const midpoint=wide?bounds.left+bounds.width/2:bounds.top+bounds.height/2;
  const axis=wide?"x":"y";
  const velocity=performance.now()-lastTime<100?speed:0;
  finishAnimation();
  // Only project a flick at the divider. Carry the actual lifted bounds
  // into the shared two-panel exchange before the browser paints.
  const next=dropPane(p[axis],Math.abs(p[axis]-midpoint)<=12?velocity:0,midpoint);
  if(!cancel&&onTransfer(next,{surface,rect}))return;
  if(reduced.matches||!surface.animate)return;
  const end=surface.getBoundingClientRect();
  const dx=rect.left+rect.width/2-end.left-end.width/2;
  const dy=rect.top+rect.height/2-end.top-end.height/2;
  // A cancelled or same-side drag only settles the held pane.
  carried=paneLayers(host,surface);
  animations=carried.map(item=>{
   item.dataset.mediaDragging=item===surface?"true":"overlay";
   return item.animate([
    {translate:dx+"px "+dy+"px",scale:String(rect.width/Math.max(1,end.width))},
    {translate:"0px 0px",scale:"1"}
   ],{duration:380,easing:"cubic-bezier(.2,.8,.2,1)"});
  });
  animations[0].onfinish=finishAnimation;
 }
 function end(p:Point,cancel=false){
  cancelHold();
  if(mode==="drag"){
   if(!cancel)host.dataset.suppressPaneTap=String(performance.now()+450);
   drop(p,cancel);
  }
  if(mode==="pinch"||mode==="pan")settle();
  if(mode!=="waiting"&&mode!=="idle"){suppressClickUntil=performance.now()+450;host.dataset.suppressPaneTap=String(suppressClickUntil)}
  pinch=null;mode="idle";mouseId=null;
 }
 function touch(event:TouchEvent){
  // The final finger lifting after a twist must not finish a legacy slide swipe.
  if(finishingPinch){
   if(event.type==="touchstart"&&event.touches.length===1)finishingPinch=false;
   else {
    finishingPinch=event.touches.length>0;
    if(event.cancelable)event.preventDefault();
    event.stopPropagation();
    return;
   }
  }
  const [a,b]=Array.from(event.touches);
  if(event.type==="touchstart"){
   if(host.dataset.exchanging||!a||!mediaTarget(a.target,a.clientY)||!surface.contains(a.target as Node))return;
   if(!b){begin(point(a));return}
   if(event.touches.length!==2||!surface.contains(b.target as Node)||!mediaTarget(b.target,b.clientY))return;
   // Three-card Home uses a vertical pinch to resize the card. The visualizer
   // is not user-resizable, so a pinch on the speech card stays inert.
   if(host.dataset.threeCards==="true"&&surface.classList.contains("shcRestoredCommandDock"))return;
   cancelHold();
   finishAnimation();
   const first=point(a),second=point(b);
   pinch={span:Math.max(1,distance(first,second)),zoom,bearing:bearing(first,second),center:center(first,second),axis:host.dataset.threeCards==="true"?null:"horizontal"};
   mode="pinch";
   if(pinch.axis==="horizontal")surface.dataset.mediaFraming="true";
  }else if(mode==="idle")return;
  if(event.type==="touchmove"){
   if(pinch&&a&&b){
    const first=point(a),second=point(b);
    if(host.dataset.threeCards==="true"&&!pinch.axis){
     pinch.axis=pinchAxis(second.x-first.x,second.y-first.y);
     if(pinch.axis==="horizontal")surface.dataset.mediaFraming="true";
    }
    if(pinch.axis!=="horizontal"){
     if(event.cancelable)event.preventDefault();
     event.stopPropagation();
     return;
    }
    const direction=bearing(first,second), mid=center(first,second);
    // Keep the content under the midpoint attached to both fingers.
    const rect=surface.getBoundingClientRect();
    const cx=rect.left+rect.width/2, cy=rect.top+rect.height/2;
    const x=pinch.center.x-cx-offset.x, y=pinch.center.y-cy-offset.y;
    const oldScale=mediaFit(rect.width,rect.height,angle,zoom,offset).scale;
    const change=turnDelta(pinch.bearing,direction);
    angle+=change;
    pinch.bearing=direction;
    zoom=clamp(pinch.zoom*distance(first,second)/pinch.span,1,5);
    const ratio=mediaFit(rect.width,rect.height,angle,zoom,offset).scale/oldScale;
    const c=ratio*Math.cos(change*Math.PI/180), s=ratio*Math.sin(change*Math.PI/180);
    offset={x:mid.x-cx-(c*x-s*y),y:mid.y-cy-(s*x+c*y)};
    pinch.center=mid;
    render();
    activity();
   }else if(a)move(point(a));
  }
  if(mode==="pinch"||mode==="pan"||mode==="drag"){
   if(event.cancelable)event.preventDefault();
   event.stopPropagation();
  }
  if(event.type==="touchend"||event.type==="touchcancel"){
   finishingPinch=mode==="pinch"&&event.touches.length>0;
   const endedPinch=mode==="pinch";
   end(event.changedTouches[0]?point(event.changedTouches[0]):last,event.type==="touchcancel");
   if(!endedPinch&&event.type==="touchend"&&host.dataset.threeCards==="true"&&event.touches.length===0&&event.changedTouches.length===1&&(zoom>1.02||Math.abs(angle)>1)){
    const now=performance.now();
    if(now-lastMediaTap<320){zoom=1;angle=0;offset=origin;settle();lastMediaTap=0}
    else lastMediaTap=now;
   }
  }
 }
 for(const name of ["touchstart","touchmove","touchend","touchcancel"] as const)surface.addEventListener(name,touch,capture);
 surface.addEventListener("pointerdown",e=>{
  if(host.dataset.exchanging||e.pointerType==="touch"||e.button!==0||!e.isPrimary||!mediaTarget(e.target,e.clientY))return;
  mouseId=e.pointerId;
  begin(point(e));
 },capture);
 window.addEventListener("pointermove",e=>{if(mouseId===e.pointerId)move(point(e))},capture);
 for(const name of ["pointerup","pointercancel"] as const)window.addEventListener(name,e=>{
  if(mouseId===e.pointerId)end(point(e),name==="pointercancel");
 },capture);
 surface.addEventListener("click",e=>{
  if(!e.detail||!mediaTarget(e.target,e.clientY))return;
  e.preventDefault();e.stopPropagation();
  if(performance.now()>=suppressClickUntil)onTap();
 },capture);
 for(const name of ["dragstart","contextmenu"] as const)surface.addEventListener(name,e=>{
  if(mode!=="idle"&&mediaTarget(e.target,e.clientY))e.preventDefault();
 },capture);
 host.addEventListener("hudhud:split-pinch-start",()=>{cancelHold();finishAnimation();pinch=null;mode="idle";mouseId=null;suppressClickUntil=performance.now()+500},{signal:controller.signal});
 host.addEventListener("hudhud:reset-media-framing",()=>{zoom=1;angle=0;offset=origin;settle()},{signal:controller.signal});
 surface.addEventListener("hudhud:pane-single-tap",()=>{if(performance.now()>=suppressClickUntil)onTap()},{signal:controller.signal});
 window.addEventListener("blur",()=>end(last,true),{signal:controller.signal});
 return {
  reset(){end(last,true);zoom=1;angle=0;offset=origin;settle()},
  rotate(target=angle+90){end(last,true);angle=target;offset=origin;settle()},
  turnBy(delta:number){end(last,true);angle+=delta;offset=origin;settle()},
  dispose(){
   if(surface.classList.contains("shcRestoredCommandDock")){
    host.style.removeProperty("--hh-speech-angle");
    host.style.removeProperty("--hh-speech-scale");
   }
   if(!surface.classList.contains("shcRestoredCommandDock")){
    for(const name of ["angle","width","height"])host.style.removeProperty("--hh-controls-"+name);
   }
   controller.abort();
   observer.disconnect();
   cancelHold();
   finishAnimation();
   for(const name of ["x","y","angle","scale"])surface.style.removeProperty("--hh-media-"+name);
   delete surface.dataset.mediaGestures;
   delete surface.dataset.mediaZoomed;
   delete surface.dataset.mediaFraming;
  }
 };
}
