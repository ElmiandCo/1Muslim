"use client";
import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent,type PointerEvent} from "react";

export type HudHudCardKind="media"|"text";
type Point={x:number;y:number};
type Positions=Record<HudHudCardKind,Point>;
const zero=():Positions=>({media:{x:0,y:0},text:{x:0,y:0}});
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const valid=(v:unknown):v is Point=>Boolean(v&&typeof v==="object"&&Number.isFinite((v as Point).x)&&Number.isFinite((v as Point).y));
const clean=(v:Point):Point=>({x:clamp(v.x,-.42,.42),y:clamp(v.y,-.46,.46)});

/** An unobtrusive, keyboard-accessible drag grip on BOTH existing glass cards.
 * Fractional offsets follow the stage on orientation changes, unlike pixels.
 * On touch devices drag starts on the grip only, leaving image swiping, text
 * scrolling, video controls, and links fully functional.
 * Positions are local to the browser and never transmitted.
 */
export function useHudHudCardPositions(storageKey:string){
 const stageRef=useRef<HTMLElement|null>(null);
 const [size,setSize]=useState({width:0,height:0});
 const [positions,setPositions]=useState<Positions>(zero);
 const positionsRef=useRef<Positions>(zero());
 const [dragging,setDragging]=useState<HudHudCardKind|null>(null);
 const [front,setFront]=useState<HudHudCardKind>("text");
 const drag=useRef<{kind:HudHudCardKind;id:number;x:number;y:number;origin:Point}|null>(null);
 const storage="1muslim:hudhud-card-positions:v1:"+storageKey;
 const update=(next:Positions)=>{positionsRef.current=next;setPositions(next)};
 useEffect(()=>{
  let next=zero();
  try{
   const stored=JSON.parse(localStorage.getItem(storage)||"null");
   if(stored&&valid(stored.media)&&valid(stored.text))
    next={media:clean(stored.media),text:clean(stored.text)};
  }catch{}
  update(next);drag.current=null;setDragging(null);setFront("text");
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
 const save=()=>{try{localStorage.setItem(storage,JSON.stringify(positionsRef.current))}catch{}};
 const reset=()=>{update(zero());save()};
 const gripProps=(kind:HudHudCardKind)=>{
  const start=(event:PointerEvent<HTMLButtonElement>)=>{
   if(event.pointerType==="mouse"&&event.button!==0)return;
   event.preventDefault();event.stopPropagation();
   event.currentTarget.setPointerCapture(event.pointerId);
   setFront(kind);
   drag.current={kind,id:event.pointerId,x:event.clientX,y:event.clientY,origin:positionsRef.current[kind]};
   setDragging(kind);
  };
  const move=(event:PointerEvent<HTMLButtonElement>)=>{
   const gesture=drag.current;
   if(!gesture||gesture.id!==event.pointerId||gesture.kind!==kind)return;
   event.preventDefault();event.stopPropagation();
   const box=stageRef.current?.getBoundingClientRect();
   const width=box?.width||size.width||1,height=box?.height||size.height||1;
   const next=clean({x:gesture.origin.x+(event.clientX-gesture.x)/width,
    y:gesture.origin.y+(event.clientY-gesture.y)/height});
   update({...positionsRef.current,[kind]:next});
  };
  const finish=(event:PointerEvent<HTMLButtonElement>)=>{
   if(drag.current?.id!==event.pointerId)return;
   event.preventDefault();event.stopPropagation();
   drag.current=null;setDragging(null);
   try{if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId)}catch{}
   save();
  };
  const key=(event:KeyboardEvent<HTMLButtonElement>)=>{
   const step=event.shiftKey?24:10;
   const current=positionsRef.current[kind],next={...current};
   switch(event.key){
    case "ArrowLeft":next.x-=step/(size.width||420);break;
    case "ArrowRight":next.x+=step/(size.width||420);break;
    case "ArrowUp":next.y-=step/(size.height||420);break;
    case "ArrowDown":next.y+=step/(size.height||420);break;
    case "Escape":update({...positionsRef.current,[kind]:{x:0,y:0}});save();event.preventDefault();return;
    default:return;
   }
   event.preventDefault();event.stopPropagation();setFront(kind);
   update({...positionsRef.current,[kind]:clean(next)});save();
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
   "--hld-drag-y":Math.round(pos.y*size.height)+"px"
  } as CSSProperties;
 };
 const moved=(kind:HudHudCardKind)=>Math.abs(positions[kind].x)>.002||Math.abs(positions[kind].y)>.002;
 return {stageRef,gripProps,style,moved,dragging,front,setFront,reset};
}
export type HudHudCardPositions=ReturnType<typeof useHudHudCardPositions>;
