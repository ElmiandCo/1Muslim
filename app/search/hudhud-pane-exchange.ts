import type {Pane} from "./hudhud-pane-camera";

export const exchangeDuration=1280;
export const exchangeReturnDuration=exchangeDuration+1000;
export const exchangeReturnDelay=5000;
export const liftScale=.92;
export type HeldPane={surface:HTMLElement;rect:DOMRect};
export const introPreviewDuration=1480;
// The teaser is a reversible excursion, not a committed grid exchange.
export function introPreviewFrames(from:DOMRect,other:DOMRect,front:boolean){
 const dx=(other.left+other.width/2-from.left-from.width/2)*.46;
 const dy=(other.top+other.height/2-from.top-from.height/2)*.46;
 const depth=front?.94:.88;
 const pose=(offset:number,x:number,y:number,scale:number,shadow:string)=>({offset,translate:x+"px "+y+"px",scale:scale+" "+scale,boxShadow:shadow,easing:"cubic-bezier(.35,0,.25,1)"});
 const shadow=front?"0 18px 36px rgba(10,23,56,.27)":"0 0 0 rgba(10,23,56,0)";
 const clear="0 0 0 rgba(10,23,56,0)";
 return [pose(0,0,0,1,clear),pose(.16,dx*.1,dy*.1,depth,shadow),pose(.48,dx,dy,depth,shadow),pose(.60,dx,dy,depth,shadow),pose(1,0,0,1,clear)];
}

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
  ?".hhCaptionSky,.hvrRoot,.hhLivingQuery,.hhMicGuide,.hhIntroShowcase"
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
  delete host.dataset.introPreview;
 }
 function cancelPreview(){if(host.dataset.introPreview)finish()}
 function preview(){
  if(host.dataset.mediaPane==="bottom"||host.dataset.exchanging||host.dataset.introPreview||host.dataset.focusPane||host.dataset.userSplit||host.dataset.desktopCustomized||host.dataset.micLive==="true"||motion.matches||document.hidden||!primary.animate||host.querySelector("[data-media-dragging=true]"))return false;
  const groups=[primary,secondary].map(surface=>({surface,items:paneLayers(host,surface),rect:surface.getBoundingClientRect()}));
  if(groups.some(({rect})=>!rect.width||!rect.height))return false;
  host.dataset.introPreview="true";
  try{
   groups.forEach(({surface,items,rect},i)=>{
    const front=i===0;
    const frames=introPreviewFrames(rect,groups[1-i].rect,front);
    const overlay=frames.map(({offset,translate,scale,easing})=>({offset,translate,scale,easing}));
    for(const item of items){
     item.dataset.paneDepth=(front?"front":"back")+(item===surface?"":"-overlay");
     layers.push(item);
     animations.push(item.animate(item===surface?frames:overlay,{duration:introPreviewDuration,fill:"both"}));
    }
   });
   animations[0].onfinish=animations[0].oncancel=finish;
  }catch{finish();return false}
  return true;
 }
 function move(next:Pane,held?:HeldPane,duration=exchangeDuration){
  cancelPreview();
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
 host.addEventListener("pointerdown",cancelPreview,true);
 window.addEventListener("keydown",cancelPreview,true);
 window.addEventListener("1muslim:hudhud:user-sound-start",cancelPreview);
 return {move,preview,cancelPreview,dispose(){
  host.removeEventListener("pointerdown",cancelPreview,true);
  window.removeEventListener("keydown",cancelPreview,true);
  window.removeEventListener("1muslim:hudhud:user-sound-start",cancelPreview);
  wide.removeEventListener("change",finish);
  motion.removeEventListener("change",finish);
  document.removeEventListener("visibilitychange",finish);
  finish();
 }};
}
