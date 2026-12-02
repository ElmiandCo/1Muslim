"use client";
import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent,type PointerEvent,type MouseEvent} from "react";
import {hudHudMagneticLanding,hudHudRequiredBelowSpace,type HudHudRect} from "../lib/hudhud-card-magnetic-landing";
import {hudHudClampCardToViewport,hudHudShouldDragPhoto} from "../lib/hudhud-card-viewport";
import {hudHudHomeEntryFocused} from "../lib/hudhud-home-keyboard";
import {hudHudHomeMediaBound} from "../lib/hudhud-home-media-bound";

export type HudHudCardKind="media"|"text";
type Point={x:number;y:number};
type Positions=Record<HudHudCardKind,Point>;
type Dock="above"|"below";
type Landing="normal"|"reroute"|null;
const zero=():Positions=>({media:{x:0,y:0},text:{x:0,y:0}});
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const valid=(v:unknown):v is Point=>Boolean(v&&typeof v==="object"&&Number.isFinite((v as Point).x)&&Number.isFinite((v as Point).y));
const clean=(v:Point,kind:HudHudCardKind):Point=>({
 x:clamp(v.x,-.65,.65),y:clamp(v.y,-.7,kind==="text"?2.35:.42)
});
const rect=(element:Element):HudHudRect=>{
 const b=element.getBoundingClientRect();
 return {left:b.left,top:b.top,width:b.width,height:b.height};
};
/** Both existing cards share a magnetic drop engine, not a new UI.
 * Use the tiny grip for drag, keeping photo swipes, inline pictures, links,
 * voice controls and natural page scroll unchanged. Positions survive searches
 * and orientation changes. 500ms ordinary landing / 700ms rerouted landing.
 */
export function useHudHudCardPositions(storageKey:string,enabled=true){
 const stageRef=useRef<HTMLElement|null>(null);
 const [size,setSize]=useState({width:0,height:0});
 const [positions,setPositions]=useState<Positions>(zero);
 const positionsRef=useRef<Positions>(zero());
 const [dragging,setDragging]=useState<HudHudCardKind|null>(null);
 const [tilt,setTilt]=useState<Partial<Record<HudHudCardKind,number>>>({});
 const [landing,setLanding]=useState<Record<HudHudCardKind,Landing>>({media:null,text:null});
 const landingTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [textDock,setTextDock]=useState<Dock>("above");
 const [belowSpace,setBelowSpace]=useState(0);
 const [front,setFront]=useState<HudHudCardKind>("text");
 // The existing six-dot media button changes SIZE, never joystick mode.
 // The image remains draggable independently of this button.
 const [mediaCompact,setMediaCompact]=useState(true);
 const [mediaPulse,setMediaPulse]=useState(0);
 const [mediaTapActive,setMediaTapActive]=useState(false);
 const toggleMedia=()=>{
  if(!enabled)return;
  const expanding=mediaCompact;
  setMediaCompact(!expanding);
  setFront(expanding?"media":"text");
  setMediaPulse(value=>value+1);
  setMediaTapActive(false);
  if(expanding){
   // Tapping always glides the photo back to its original top position.
   update({...positionsRef.current,media:{x:0,y:0}});
   save(textDock);
  }
  glide("media",true);
 };
 const drag=useRef<{kind:HudHudCardKind;id:number;x:number;y:number;origin:Point;breached?:boolean}|null>(null);
 const photoTouch=useRef<{id:number;x:number;y:number;at:number;origin:Point;active:boolean;node:HTMLElement;stage:HudHudRect;card:HudHudRect;breached?:boolean}|null>(null);
 const storage="1muslim:hudhud-card-positions:v1:"+storageKey;
 // A focused Home search field opens the iPhone software keyboard. Shrinking
 // Safari's visualViewport must never be interpreted as a photo drag/drop.
 const homeInputFocused=()=>typeof document!=="undefined"&&hudHudHomeEntryFocused(document.activeElement);
 const update=(next:Positions)=>{positionsRef.current=next;setPositions(next)};
 useEffect(()=>{
  let next=zero();let dock:Dock="above";
  if(enabled)try{
   const stored=JSON.parse(localStorage.getItem(storage)||"null");
   if(stored&&valid(stored.media)&&valid(stored.text)){
    next={media:clean(stored.media,"media"),text:clean(stored.text,"text")};
    dock=stored.textDock==="below"?"below":"above";
   }
  }catch{}
  update(next);setTextDock(dock);setBelowSpace(0);setMediaCompact(true);
  drag.current=null;setDragging(null);setTilt({});setLanding({media:null,text:null});setFront("text");
 },[storage,enabled]);
 useEffect(()=>{
  const element=stageRef.current;
  if(!element)return;
  const measure=()=>{
   if(element.dataset.keyboardLocked==="true"||homeInputFocused())return;
   const box=element.getBoundingClientRect();
   setSize({width:box.width,height:box.height});
  };
  measure();
  if(typeof ResizeObserver==="undefined"){window.addEventListener("resize",measure);return()=>window.removeEventListener("resize",measure)}
  const observer=new ResizeObserver(measure);observer.observe(element);
  return()=>observer.disconnect();
 },[storageKey]);
 useEffect(()=>()=>{if(landingTimer.current!==null)clearTimeout(landingTimer.current)},[]);
 // Stable presentation geometry while an editable Home field owns focus:
 // lock before the software keyboard starts resizing visualViewport/dvh.
 // Keep the image, tier row and narration in their original document spots.
 useEffect(()=>{
  const root=stageRef.current;
  if(!root?.classList.contains("shcStableRoot"))return;
  let unlockTimer=0,originalViewportHeight=0,releaseStartedAt=0;
  const lock=()=>{
   if(!homeInputFocused())return;
   clearTimeout(unlockTimer);
   releaseStartedAt=0;
   if(root.dataset.keyboardLocked==="true")return;
   const height=root.getBoundingClientRect().height;
   if(!height)return;
   originalViewportHeight=window.visualViewport?.height||window.innerHeight;
   root.style.setProperty("--hld-keyboard-stage-height",Math.round(height)+"px");
   root.dataset.keyboardLocked="true";
  };
  const unlock=()=>{
   clearTimeout(unlockTimer);
   if(homeInputFocused()){lock();return}
   if(!releaseStartedAt)releaseStartedAt=performance.now();
   // iOS keyboard dismissal can take longer than a short CSS transition.
   // Keep the stage frozen until the original viewport is restored, with a
   // bounded fallback for rotation, hardware keyboards and unusual browsers.
   const current=window.visualViewport?.height||window.innerHeight;
   const restored=current>=originalViewportHeight-65;
   if(!restored&&performance.now()-releaseStartedAt<1100){
    unlockTimer=window.setTimeout(unlock,80);return;
   }
   root.removeAttribute("data-keyboard-locked");
   root.style.removeProperty("--hld-keyboard-stage-height");
   releaseStartedAt=0;
  };
  const onFocus=()=>{if(homeInputFocused())lock()};
  const onBlur=()=>{if(root.dataset.keyboardLocked==="true")unlock()};
  const onViewport=()=>{if(homeInputFocused())lock();else if(root.dataset.keyboardLocked==="true")unlock()};
  document.addEventListener("focusin",onFocus,true);
  document.addEventListener("focusout",onBlur,true);
  window.visualViewport?.addEventListener("resize",onViewport);
  window.addEventListener("resize",onViewport);
  lock();
  return()=>{
   clearTimeout(unlockTimer);
   root.removeAttribute("data-keyboard-locked");
   root.style.removeProperty("--hld-keyboard-stage-height");
   document.removeEventListener("focusin",onFocus,true);
   document.removeEventListener("focusout",onBlur,true);
   window.visualViewport?.removeEventListener("resize",onViewport);
   window.removeEventListener("resize",onViewport);
  };
 },[storageKey]);

 const save=(dock=textDock)=>{
  if(!enabled)return;
  try{localStorage.setItem(storage,JSON.stringify({...positionsRef.current,textDock:dock}))}catch{}
 };
 const reset=()=>{
  if(landingTimer.current!==null)clearTimeout(landingTimer.current);
  update(zero());setTilt({});setMediaCompact(true);setLanding({media:null,text:null});setTextDock("above");setBelowSpace(0);save("above");
 };
 const elementFor=(kind:HudHudCardKind):HTMLElement|null=>{
  const root=stageRef.current;
  if(!root)return null;
  const home=root.classList.contains("shcStableRoot");
  const overlay=home&&root.dataset.presenting==="true";
  // During narration the ORIGINAL draggable speech card remains on top.
  // Only the visual/media card uses the storyboard overlay; never route
  // its grip or magnetic landing to the now-hidden duplicate hldText.
  if(overlay&&kind==="text"&&root.dataset.commandPassage==="true")
   return root.querySelector<HTMLElement>(".shcStack .shcVoiceEntrance");
  const prefix=home?(overlay?".shcStoryOverlay ":".shcStack "):"";
  return root.querySelector<HTMLElement>(prefix+(kind==="media"?(overlay||!prefix?".hldMedia":".shcPhotoEntrance"):(overlay||!prefix?".hldText":".shcVoiceEntrance")));
 };
 /**
  * Reserve only the speech card's actual overflow past the next section,
  * plus 12px breathing room; never add the old 76%-of-stage blank space.
  * The always-mounted zero-height spacer fixes the boundary as pages shift.
  */
 // The media's lower boundary follows the pricing row, NOT Safari scrolling.
 const mediaPricingBottom=():number|null=>{
  const root=stageRef.current;
  if(!root?.classList.contains("shcStableRoot"))return null;
  const active=(el:HTMLElement|null)=>el&&el.getClientRects().length&&
   getComputedStyle(el).visibility!=="hidden"?el.getBoundingClientRect().bottom:null;
  return active(root.querySelector<HTMLElement>(".shcTierChooser"))??
   active(root.parentElement?.querySelector<HTMLElement>(".shcEditorialOffers")||null);
 };
 // Convert a prospective position into a point where the ENTIRE media card
 // stays within the visible Safari screen, not just the internal stage. This
 // also corrects formerly saved coordinates that left a photo off the left edge.
 const onScreen=(kind:HudHudCardKind,candidate:Point):Point=>{
  if(kind!=="media")return clean(candidate,kind);
  const root=stageRef.current,element=elementFor(kind);
  if(!root||!element||typeof window==="undefined")return clean(candidate,kind);
  const stage=rect(root),card=rect(element),viewport=window.visualViewport;
  const left=viewport?.offsetLeft??0,top=viewport?.offsetTop??0;
  const right=left+(viewport?.width||window.innerWidth);
  const bottom=top+(viewport?.height||window.innerHeight);
  const visible=hudHudClampCardToViewport(clean(candidate,kind),positionsRef.current[kind],
   stage,card,{left,top,right,bottom},9);
  // Preserve the horizontal visible-screen bounds. For media, vertical
  // permission follows the current membership row, not visualViewport.
  if(root.classList.contains("shcStableRoot"))
   return hudHudHomeMediaBound({...clean(candidate,kind),x:visible.x},
    positionsRef.current.media,stage,card,mediaPricingBottom()).point;
  return visible;
 };
 const reserveFor=(point:Point,dock:Dock)=>{
  if(dock!=="below")return 0;
  const root=stageRef.current,element=elementFor("text");
  if(!root||!element)return 0;
  const bounds=rect(root),card=rect(element);
  const at=positionsRef.current.text;
  const spacer=root.parentElement?.querySelector<HTMLElement>(".shcBelowCardReserve");
  const spacerTop=spacer?spacer.getBoundingClientRect().top:bounds.top+bounds.height;
  const landedBottom=card.top-at.y*bounds.height+point.y*bounds.height+card.height;
  return hudHudRequiredBelowSpace(landedBottom,spacerTop);
 };
 const landingFor=(kind:HudHudCardKind,requested:Point,releaseY?:number)=>{
  const root=stageRef.current;
  const element=elementFor(kind);
  if(!root||!element)return {point:clean(requested,kind),detour:false,dock:"above" as Dock,reserve:0};
  const rootBox=rect(root),box=rect(element);
  const peer=elementFor(kind==="text"?"media":"text");
  const stageIsHome=root.classList.contains("shcStableRoot");
  const choices=stageIsHome?root.querySelector<HTMLElement>(".shcTierChooser"):null;
  const external=stageIsHome?root.parentElement?.querySelector<HTMLElement>(".shcEditorialOffers"):null;
  const active=(node:HTMLElement|null|undefined)=>node&&node.getClientRects().length&&getComputedStyle(node).visibility!=="hidden"?rect(node):null;
  const protectedButtons=active(choices)||active(external);
  const row=protectedButtons?{top:protectedButtons.top,bottom:protectedButtons.top+protectedButtons.height}:null;
  const result=hudHudMagneticLanding({
   kind,desired:clean(requested,kind),current:positionsRef.current[kind],
   stage:rootBox,card:box,peer:peer?rect(peer):null,row,
   membershipButtons:stageIsHome,releaseY
  });
  return {...result,point:onScreen(kind,result.point),reserve:kind==="text"?reserveFor(result.point,result.dock):belowSpace};
 };
 const glide=(kind:HudHudCardKind,rerouted:boolean)=>{
  setLanding(old=>({...old,[kind]:rerouted?"reroute":"normal"}));
  if(landingTimer.current!==null)clearTimeout(landingTimer.current);
  landingTimer.current=setTimeout(()=>setLanding({media:null,text:null}),kind==="media"&&rerouted?1080:760);
 };
 const gripProps=(kind:HudHudCardKind)=>{
  const mediaButtonProps={
   type:"button" as const,className:"hldDragGrip",
   title:mediaCompact?"Expand photo and return it to the top":"Make photo slightly smaller for moving",
   "aria-label":mediaCompact?"Expand HudHud photo and dock it at the top":"Make HudHud photo smaller for moving",
   "aria-pressed":!mediaCompact,
   onClick:(event:MouseEvent<HTMLButtonElement>)=>{event.stopPropagation();toggleMedia()},
   onKeyDown:(event:KeyboardEvent<HTMLButtonElement>)=>{
    if(event.key==="Escape"){event.preventDefault();event.stopPropagation();reset()}
   }
  };
  const start=(event:PointerEvent<HTMLButtonElement>)=>{
   if(event.pointerType==="mouse"&&event.button!==0)return;
   event.preventDefault();event.stopPropagation();
   event.currentTarget.setPointerCapture(event.pointerId);
   setFront(kind);setLanding(old=>({...old,[kind]:null}));
   drag.current={kind,id:event.pointerId,x:event.clientX,y:event.clientY,origin:positionsRef.current[kind]};
   setDragging(kind);
  };
  const move=(event:PointerEvent<HTMLButtonElement>)=>{
   const gesture=drag.current;
   if(!gesture||gesture.id!==event.pointerId||gesture.kind!==kind)return;
   event.preventDefault();event.stopPropagation();
   const box=stageRef.current?.getBoundingClientRect();
   const width=box?.width||size.width||1,height=box?.height||size.height||1;
   const dx=event.clientX-gesture.x;
   const requested=clean({x:gesture.origin.x+dx/width,
    y:gesture.origin.y+(event.clientY-gesture.y)/height},kind);
   if(kind==="media"&&stageRef.current?.classList.contains("shcStableRoot")){
    const stage=rect(stageRef.current),card=elementFor("media");
    if(card)gesture.breached=hudHudHomeMediaBound(requested,
     positionsRef.current.media,stage,rect(card),mediaPricingBottom()).overBoundary;
   }
   update({...positionsRef.current,[kind]:onScreen(kind,requested)});
   // Slight natural pickup tilt; the SAME motion works for image and speech.
   setTilt(old=>({...old,[kind]:clamp(dx/width*9,-3.5,3.5)}));
  };
  const finish=(event:PointerEvent<HTMLButtonElement>)=>{
   if(drag.current?.id!==event.pointerId)return;
   event.preventDefault();event.stopPropagation();
   const raw=positionsRef.current[kind];
   const target=landingFor(kind,raw,event.clientY);
   const snapHome=kind==="media"&&Boolean(drag.current?.breached);
   update({...positionsRef.current,[kind]:snapHome?{x:0,y:0}:onScreen(kind,target.point)});
   if(kind==="text"){setTextDock(target.dock);setBelowSpace(target.reserve)}
   drag.current=null;
   setTilt(old=>({...old,[kind]:0}));
   glide(kind,snapHome||target.detour);
   setDragging(null);
   try{if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId)}catch{}
   save(kind==="text"?target.dock:textDock);
  };
  const key=(event:KeyboardEvent<HTMLButtonElement>)=>{
   const step=event.shiftKey?24:10;
   const current=positionsRef.current[kind],next={...current};
   switch(event.key){
    case "ArrowLeft":next.x-=step/(size.width||420);break;
    case "ArrowRight":next.x+=step/(size.width||420);break;
    case "ArrowUp":next.y-=step/(size.height||420);break;
    case "ArrowDown":next.y+=step/(size.height||420);break;
    case "Escape":event.preventDefault();event.stopPropagation();reset();return;
    default:return;
   }
   event.preventDefault();event.stopPropagation();setFront(kind);
   const target=landingFor(kind,next);
   update({...positionsRef.current,[kind]:onScreen(kind,target.point)});
   if(kind==="text"){setTextDock(target.dock);setBelowSpace(target.reserve)}
   glide(kind,target.detour);
   save(kind==="text"?target.dock:textDock);
  };
  if(kind==="media")return mediaButtonProps;
  return {type:"button" as const,className:"hldDragGrip",
   title:"Drag to move · arrows to nudge · Esc to reset",
   "aria-label":"Move HudHud speech card. Drag, use arrow keys, or Escape to reset.",
   onPointerDown:start,onPointerMove:move,onPointerUp:finish,
   onPointerCancel:finish,onKeyDown:key};
 };
 // A photo can be picked up from any non-interactive pixel; the tiny grip
 // remains available for keyboard/VoiceOver. Fast horizontal gallery swipes
 // keep their existing gesture, while deliberate drags move the photo itself.
 // Install on the stable root (not keyed photo elements): scene changes never
 // disconnect the listeners or reset local drag coordinates.
 useEffect(()=>{
  if(!enabled)return; // Guests keep natural scrolling and media swipes; no drag listeners or touch-action hijack.
  const root=stageRef.current;
  if(!root)return;
  let lastPhoto:HTMLElement|null=null,lastTouch="",lastPointerEvents="";
  let refreshFrame=0;
  const photoAllowed=(element:HTMLElement|null)=>{
   if(!element)return false;
   const deck=element.closest<HTMLElement>(".hldDeck");
   return !deck||["photo","topic","gallery","generated"].includes(deck.dataset.media||"");
  };
  const refresh=()=>{
   cancelAnimationFrame(refreshFrame);
   refreshFrame=requestAnimationFrame(()=>{
    const element=elementFor("media");
    if(lastPhoto&&lastPhoto!==element){
     lastPhoto.style.touchAction=lastTouch;
     lastPhoto.style.pointerEvents=lastPointerEvents;
     lastPhoto=null;
    }
    if(!photoAllowed(element))return;
    if(element!==lastPhoto){
     lastPhoto=element;lastTouch=element!.style.touchAction;
     lastPointerEvents=element!.style.pointerEvents;
     // The Home stack has pointer-events:none. A photo must explicitly
     // opt back into hit-testing for touch-anywhere dragging to work.
     element!.style.pointerEvents="auto";
     element!.style.touchAction="none";
    }
    // Never re-clamp a saved photo into the shrinking keyboard viewport:
    // that is what used to shove it up over the search field.
    if(root.dataset.keyboardLocked==="true"||homeInputFocused())return;
    // Only correct off-screen saved placements; do not animate/shift a
    // previously untouched first-arrival photo or its membership buttons.
    const point=positionsRef.current.media;
    const rootBounds=rect(root);
    const viewport=window.visualViewport;
    const top=viewport?.offsetTop??0,bottom=top+(viewport?.height||window.innerHeight);
    if(rootBounds.top<=bottom&&rootBounds.top+rootBounds.height>=top&&
      (Math.abs(point.x)>.002||Math.abs(point.y)>.002)){
     const fixed=onScreen("media",point);
     if(Math.abs(fixed.x-point.x)>.0005||Math.abs(fixed.y-point.y)>.0005){
      update({...positionsRef.current,media:fixed});
      save(textDock);
     }
    }
   });
  };
  const begin=(event:globalThis.PointerEvent)=>{
   if(event.pointerType==="mouse"&&event.button!==0)return;
   const target=event.target;
   if(!(target instanceof Element)||target.closest("a,button,input,textarea,select,iframe,video,[contenteditable],.qcnRoot"))return;
   const image=target.closest<HTMLElement>(".shcPhotoEntrance,.hldMedia");
   if(!image||!root.contains(image)||!photoAllowed(image)||image!==elementFor("media"))return;
   const rootBounds=rect(root),imageBounds=rect(image);
   photoTouch.current={id:event.pointerId,x:event.clientX,y:event.clientY,
    at:performance.now(),origin:positionsRef.current.media,active:false,node:image,
    stage:rootBounds,card:imageBounds};
  };
  const move=(event:globalThis.PointerEvent)=>{
   const current=photoTouch.current;
   if(!current||current.id!==event.pointerId)return;
   const dx=event.clientX-current.x,dy=event.clientY-current.y;
   if(!current.active){
    if(!hudHudShouldDragPhoto(dx,dy,performance.now()-current.at)){
     if(Math.abs(dx)>9&&Math.abs(dx)>Math.abs(dy)*1.35){
      photoTouch.current=null; // leave horizontal gallery swipe intact
     }
     return;
    }
    current.active=true;
    setFront("media");setLanding(old=>({...old,media:null}));
    setDragging("media");
    try{current.node.setPointerCapture(event.pointerId)}catch{}
   }
   // Freeze the geometry at touch-down. Reading a mid-transition card rect
   // every pointer frame caused jitter and slowly drifting touch positions.
   const width=current.stage.width||1,height=current.stage.height||1;
   const viewport=window.visualViewport;
   const left=viewport?.offsetLeft??0,top=viewport?.offsetTop??0;
   const requested=clean({x:current.origin.x+dx/width,
    y:current.origin.y+dy/height},"media");
   const horizontal=hudHudClampCardToViewport(requested,current.origin,
    current.stage,current.card,{
     left,top,right:left+(viewport?.width||window.innerWidth),
     bottom:top+(viewport?.height||window.innerHeight)
    },9);
   // Freeze stage geometry at the original contact; scrolling can move
   // the entire document but never enlarge this media's lower limit.
   const relativeBottom=mediaPricingBottom();
   const pricingAtTouch=relativeBottom===null?null:
    current.stage.top+(relativeBottom-rect(root).top);
   const bounded=hudHudHomeMediaBound({...requested,x:horizontal.x},
    current.origin,current.stage,current.card,pricingAtTouch);
   current.breached=bounded.overBoundary;
   update({...positionsRef.current,media:bounded.point});
   setTilt(old=>({...old,media:clamp(dx/width*7,-2,2)}));
   if(event.cancelable)event.preventDefault();
   event.stopPropagation();
  };
  const end=(event:globalThis.PointerEvent)=>{
   const current=photoTouch.current;
   if(!current||current.id!==event.pointerId)return;
   photoTouch.current=null;
   if(!current.active){
    const stillTap=Math.hypot(event.clientX-current.x,event.clientY-current.y)<12&&
     performance.now()-current.at<650;
    if(stillTap)setFront("media");
    return;
   }
   const target=landingFor("media",positionsRef.current.media,event.clientY);
   const viewport=window.visualViewport;
   const left=viewport?.offsetLeft??0,top=viewport?.offsetTop??0;
   // A release never goes through a second viewport-Y clamp.
   const final=current.breached?{x:0,y:0}:onScreen("media",target.point);
   update({...positionsRef.current,media:final});
   setTilt(old=>({...old,media:0}));
   setDragging(null);glide("media",Boolean(current.breached)||target.detour);save(textDock);
   try{if(current.node.hasPointerCapture(event.pointerId))current.node.releasePointerCapture(event.pointerId)}catch{}
   if(event.cancelable)event.preventDefault();
   event.stopPropagation();
  };
  const observer=new MutationObserver(refresh);
  observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:["data-presenting","data-media","data-keyboard-locked"]});
  root.addEventListener("pointerdown",begin,true);
  window.addEventListener("pointermove",move,{passive:false});
  window.addEventListener("pointerup",end);
  window.addEventListener("pointercancel",end);
  window.addEventListener("resize",refresh);
  window.visualViewport?.addEventListener("resize",refresh);
  refresh();
  return()=>{
   photoTouch.current=null;
   cancelAnimationFrame(refreshFrame);
   observer.disconnect();
   if(lastPhoto){lastPhoto.style.touchAction=lastTouch;lastPhoto.style.pointerEvents=lastPointerEvents;}
   root.removeEventListener("pointerdown",begin,true);
   window.removeEventListener("pointermove",move);
   window.removeEventListener("pointerup",end);
   window.removeEventListener("pointercancel",end);
   window.removeEventListener("resize",refresh);
   window.visualViewport?.removeEventListener("resize",refresh);
  };
 },[enabled,storageKey,size.width,size.height,textDock]);

 const style=(kind:HudHudCardKind):CSSProperties=>{
  if(!enabled)return {}; // No persisted position or transform can displace a guest card.
  const pos=positions[kind];
  return {
   "--hld-drag-x":Math.round(pos.x*size.width)+"px",
   "--hld-drag-y":Math.round(pos.y*size.height)+"px",
   "--hld-drag-tilt":(dragging===kind?tilt[kind]||0:0)+"deg",
   "--hld-drag-scale":kind==="media"?(mediaCompact?".94":"1"):dragging===kind?"1.018":"1"
  } as CSSProperties;
 };
 const moved=(kind:HudHudCardKind)=>enabled&&(kind==="media"||dragging===kind||landing[kind]!==null||
  Math.abs(positions[kind].x)>.002||Math.abs(positions[kind].y)>.002);
 // Recalculate persisted blue-zone clearance when narration swaps the card
 // height or the screen rotates, without changing the user's saved placement.
 useEffect(()=>{
  if(!enabled){setBelowSpace(0);return}
  const root=stageRef.current;
  if(!root)return;
  let frame=0;
  const refresh=()=>{
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{
    setBelowSpace(textDock==="below"?reserveFor(positionsRef.current.text,"below"):0);
   });
  };
  refresh();
  const observer=new MutationObserver(refresh);
  observer.observe(root,{attributes:true,attributeFilter:["data-presenting"]});
  return()=>{observer.disconnect();cancelAnimationFrame(frame)};
 },[enabled,textDock,storageKey,size.width,size.height]);
 return {stageRef,gripProps,style,moved,dragging,landing,textDock,belowSpace,front,setFront,mediaCompact,mediaPulse,mediaTapActive,toggleMedia,reset};
}
export type HudHudCardPositions=ReturnType<typeof useHudHudCardPositions>;
