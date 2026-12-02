"use client";
import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent,type PointerEvent} from "react";
import {hudHudMagneticLanding,hudHudRequiredBelowSpace,type HudHudRect} from "../lib/hudhud-card-magnetic-landing";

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
export function useHudHudCardPositions(storageKey:string){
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
 const drag=useRef<{kind:HudHudCardKind;id:number;x:number;y:number;origin:Point}|null>(null);
 const storage="1muslim:hudhud-card-positions:v1:"+storageKey;
 const update=(next:Positions)=>{positionsRef.current=next;setPositions(next)};
 useEffect(()=>{
  let next=zero();let dock:Dock="above";
  try{
   const stored=JSON.parse(localStorage.getItem(storage)||"null");
   if(stored&&valid(stored.media)&&valid(stored.text)){
    next={media:clean(stored.media,"media"),text:clean(stored.text,"text")};
    dock=stored.textDock==="below"?"below":"above";
   }
  }catch{}
  update(next);setTextDock(dock);setBelowSpace(0);
  drag.current=null;setDragging(null);setTilt({});setLanding({media:null,text:null});setFront("text");
 },[storage]);
 useEffect(()=>{
  const element=stageRef.current;
  if(!element)return;
  const measure=()=>{const box=element.getBoundingClientRect();setSize({width:box.width,height:box.height})};
  measure();
  if(typeof ResizeObserver==="undefined"){window.addEventListener("resize",measure);return()=>window.removeEventListener("resize",measure)}
  const observer=new ResizeObserver(measure);observer.observe(element);
  return()=>observer.disconnect();
 },[storageKey]);
 useEffect(()=>()=>{if(landingTimer.current!==null)clearTimeout(landingTimer.current)},[]);
 const save=(dock=textDock)=>{
  try{localStorage.setItem(storage,JSON.stringify({...positionsRef.current,textDock:dock}))}catch{}
 };
 const reset=()=>{
  if(landingTimer.current!==null)clearTimeout(landingTimer.current);
  update(zero());setTilt({});setLanding({media:null,text:null});setTextDock("above");setBelowSpace(0);save("above");
 };
 const elementFor=(kind:HudHudCardKind):HTMLElement|null=>{
  const root=stageRef.current;
  if(!root)return null;
  const overlay=root.classList.contains("shcStableRoot")&&root.dataset.presenting==="true";
  const prefix=root.classList.contains("shcStableRoot")?(overlay?".shcStoryOverlay ":".shcStack "):"";
  return root.querySelector<HTMLElement>(prefix+(kind==="media"?(overlay||!prefix?".hldMedia":".shcPhotoEntrance"):(overlay||!prefix?".hldText":".shcVoiceEntrance")));
 };
 /**
  * Reserve only the speech card's actual overflow past the next section,
  * plus 12px breathing room; never add the old 76%-of-stage blank space.
  * The always-mounted zero-height spacer fixes the boundary as pages shift.
  */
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
  return {...result,reserve:kind==="text"?reserveFor(result.point,result.dock):belowSpace};
 };
 const glide=(kind:HudHudCardKind,rerouted:boolean)=>{
  setLanding(old=>({...old,[kind]:rerouted?"reroute":"normal"}));
  if(landingTimer.current!==null)clearTimeout(landingTimer.current);
  landingTimer.current=setTimeout(()=>setLanding({media:null,text:null}),760);
 };
 const gripProps=(kind:HudHudCardKind)=>{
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
   update({...positionsRef.current,[kind]:requested});
   // Slight natural pickup tilt; the SAME motion works for image and speech.
   setTilt(old=>({...old,[kind]:clamp(dx/width*9,-3.5,3.5)}));
  };
  const finish=(event:PointerEvent<HTMLButtonElement>)=>{
   if(drag.current?.id!==event.pointerId)return;
   event.preventDefault();event.stopPropagation();
   const raw=positionsRef.current[kind];
   const target=landingFor(kind,raw,event.clientY);
   update({...positionsRef.current,[kind]:clean(target.point,kind)});
   if(kind==="text"){setTextDock(target.dock);setBelowSpace(target.reserve)}
   drag.current=null;
   setTilt(old=>({...old,[kind]:0}));
   glide(kind,target.detour);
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
   update({...positionsRef.current,[kind]:clean(target.point,kind)});
   if(kind==="text"){setTextDock(target.dock);setBelowSpace(target.reserve)}
   glide(kind,target.detour);
   save(kind==="text"?target.dock:textDock);
  };
  return {type:"button" as const,className:"hldDragGrip",
   title:"Drag to move · arrows to nudge · Esc to reset",
   "aria-label":"Move HudHud "+(kind==="media"?"image":"speech")+" card. Drag, use arrow keys, or Escape to reset.",
   onPointerDown:start,onPointerMove:move,onPointerUp:finish,
   onPointerCancel:finish,onKeyDown:key};
 };
 const style=(kind:HudHudCardKind):CSSProperties=>{
  const pos=positions[kind];
  return {
   "--hld-drag-x":Math.round(pos.x*size.width)+"px",
   "--hld-drag-y":Math.round(pos.y*size.height)+"px",
   "--hld-drag-tilt":(dragging===kind?tilt[kind]||0:0)+"deg",
   "--hld-drag-scale":dragging===kind?"1.018":"1"
  } as CSSProperties;
 };
 const moved=(kind:HudHudCardKind)=>dragging===kind||landing[kind]!==null||
  Math.abs(positions[kind].x)>.002||Math.abs(positions[kind].y)>.002;
 // Recalculate persisted blue-zone clearance when narration swaps the card
 // height or the screen rotates, without changing the user's saved placement.
 useEffect(()=>{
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
 },[textDock,storageKey,size.width,size.height]);
 return {stageRef,gripProps,style,moved,dragging,landing,textDock,belowSpace,front,setFront,reset};
}
export type HudHudCardPositions=ReturnType<typeof useHudHudCardPositions>;
