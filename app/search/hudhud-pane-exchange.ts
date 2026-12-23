import type {Pane} from "./hudhud-pane-camera";

export const exchangeDuration=1280;
export const exchangeReturnDuration=exchangeDuration+1000;
export const exchangeReturnDelay=5000;
export const liftScale=.92;
export type HeldPane={surface:HTMLElement;rect:DOMRect};

const ease="cubic-bezier(.4,0,.2,1)";
const frontShadow="0 18px 36px rgba(10,23,56,.27)";
const clearShadow="0 0 0 rgba(10,23,56,0)";

// A Home session gets a single demo. Consume the opportunity even when the
// user skips the intro, requests reduced motion, or has already taken control.
export function mountPaneIntro(host:HTMLElement){
 const controller=new AbortController();
 const {signal}=controller;
 const dismiss=()=>controller.abort();
 host.addEventListener("pointerdown",dismiss,{capture:true,signal});
 window.addEventListener("keydown",dismiss,{capture:true,signal});
 window.addEventListener("1muslim:hudhud:user-sound-start",dismiss,{signal});
 return {dismiss,reveal(reduced:boolean){
  if(signal.aborted)return;
  dismiss();
  if(!reduced&&!document.hidden&&!host.dataset.focusPane&&!host.dataset.userSplit&&!host.dataset.desktopCustomized&&host.dataset.micLive!=="true")
   host.dispatchEvent(new Event("hudhud:intro-exchange"));
 }};
}

// Captions, the intro veil and prompts occupy independent grid cells. Carry
// them with their surface, leaving the across-both-panes flight canvas alone.
export function paneLayers(host:HTMLElement,surface:HTMLElement){
 if(surface.matches(".hhPinPrimary,.hhPinSecondary"))return [surface];
 const extras=surface.matches(".shcRestoredCommandDock")
  ?".hhCaptionSky,.hvrRoot,.hhLivingQuery,.hhMicGuide"
  :".hhAmbientVeil,.hhArrival,.hhActPhoto,.hhWelcomeDemo,.hhCinemaOffer,.shcShopHero";
 return [surface,...host.querySelectorAll<HTMLElement>(":scope > :is("+extras+")")];
}

export function exchangeFrames(from:DOMRect,to:DOMRect,front:boolean,held:boolean){
 const dx=from.left+from.width/2-to.left-to.width/2;
 const dy=from.top+from.height/2-to.top-to.height/2;
 const horizontal=Math.abs(dx)>Math.abs(dy);
 const arc=Math.min(12,(horizontal?to.height:to.width)*.032)*(front?1:-1);
 const x=horizontal?0:arc,y=horizontal?arc:0;
 const depth=front?liftScale:.84;
 const pose=(offset:number,left:number,top:number,sx:number,sy=sx)=>({
  offset,translate:left+"px "+top+"px",scale:sx+" "+sy,easing:ease
 });
 // Lift in place, give the lower card a head start, then land in unison.
 // On a drop the first pose is the actual release box, even mid-lift.
 return [
  pose(0,dx,dy,from.width/to.width,from.height/to.height),
  pose(front ? .23 : .15,dx+x,dy+y,depth),
  pose(front ? .83 : .72,x,y,depth),
  pose(1,0,0,1)
 ].map((frame,i)=>({...frame,boxShadow:front&&(i===1||i===2||i===0&&held)?frontShadow:clearShadow}));
}

// Capture both boxes before the single grid write. Animate the existing nodes
// back from those positions so players and their playback clocks stay mounted.
export function mountPaneExchange(host:HTMLElement,primary:HTMLElement,secondary:HTMLElement){
 const motion=matchMedia("(prefers-reduced-motion: reduce)");
 const wide=matchMedia("(orientation: landscape)");
 const animations:Animation[]=[];
 const layers:HTMLElement[]=[];
 function finish(){
  for(const animation of animations.splice(0)){
   animation.onfinish=animation.oncancel=null;
   animation.cancel();
  }
  for(const layer of layers.splice(0))delete layer.dataset.paneDepth;
  delete host.dataset.exchanging;
 }
 function move(next:Pane,held?:HeldPane,duration=exchangeDuration){
  if(host.dataset.mediaPane===next||host.dataset.exchanging||host.querySelector("[data-media-dragging=true]"))return false;
  const front=held?.surface??primary;
  const groups=[primary,secondary].map(surface=>({
   surface,items:paneLayers(host,surface),
   from:held?.surface===surface?held.rect:surface.getBoundingClientRect()
  }));
  host.dataset.exchanging="true";
  delete host.dataset.focusPane;
  host.dataset.mediaPane=next;
  const ends=groups.map(({surface})=>surface.getBoundingClientRect());
  if(motion.matches||document.hidden||!primary.animate||
     groups.some(({from},i)=>!from.width||!from.height||!ends[i].width||!ends[i].height)){
   finish();
   return true;
  }
  try{
   groups.forEach(({surface,items,from},i)=>{
    const lifted=surface===front;
    const frames=exchangeFrames(from,ends[i],lifted,!!held);
    const overlay=frames.map(({offset,translate,scale,easing})=>({offset,translate,scale,easing}));
    for(const item of items){
     item.dataset.paneDepth=(lifted?"front":"back")+(item===surface?"":"-overlay");
     layers.push(item);
     animations.push(item.animate(item===surface?frames:overlay,{duration,fill:"both"}));
    }
   });
   animations[0].onfinish=animations[0].oncancel=finish;
  }catch{
   // A missing animation feature must never leave controls hidden.
   finish();
  }
  return true;
 }
 wide.addEventListener("change",finish);
 motion.addEventListener("change",finish);
 document.addEventListener("visibilitychange",finish);
 return {move,dispose(){
  wide.removeEventListener("change",finish);
  motion.removeEventListener("change",finish);
  document.removeEventListener("visibilitychange",finish);
  finish();
 }};
}
