"use client";
import {useEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent,type KeyboardEvent as ReactKeyboardEvent} from "react";

export type DockEdge="bottom"|"left"|"top"|"right";
const edges:DockEdge[]=["bottom","left","top","right"];
export function rotatedDock(edge:DockEdge,degrees:number){
 const index=(edges.indexOf(edge)+Math.round(degrees/90)%4+4)%4;
 return edges[index];
}
export function nearestDock(x:number,y:number):DockEdge{
 const scores:[DockEdge,number][]=[["bottom",1-y],["left",x],["top",y],["right",1-x]];
 return scores.reduce((best,next)=>next[1]<best[1]?next:best)[0];
}
type Owner="media"|"mic"|"presentation"|"corner";
const positions=new WeakMap<HTMLElement,Partial<Record<Owner,DockEdge>>>();
export function useHudHudControlDock(owner:Owner,initial:DockEdge,reveal:()=>void){
 const bar=useRef<HTMLDivElement>(null);
 const [edge,setEdge]=useState<DockEdge>(initial);
 const [drag,setDrag]=useState<{x:number;y:number}|null>(null);
 const [holding,setHolding]=useState(false),[angle,setAngle]=useState(0);
 const [span,setSpan]=useState(300);
 const active=useRef<{id:number;startX:number;startY:number;moved:boolean}|null>(null);
 const current=useRef(edge);current.current=edge;
 const callbacks=useRef(reveal);callbacks.current=reveal;
 const getHost=()=>bar.current?.closest<HTMLElement>(".hhPanes")||null;
 const surface=(host:HTMLElement)=>host.querySelector<HTMLElement>(owner==="mic"?".shcRestoredCommandDock":host.dataset.cinema?".hhCinema":".shcStableRoot");
 const rotation=(host:HTMLElement)=>parseFloat(host.style.getPropertyValue(owner==="mic"?"--hh-speech-angle":"--hh-controls-angle"))||0;
 function save(next:DockEdge){
  const host=getHost();if(!host)return;
  const state=positions.get(host)||{};
  state[owner]=rotatedDock(next,-rotation(host));positions.set(host,state);
  setEdge(next);current.current=next;
  setAngle(edges.indexOf(next)*90);
  const target=surface(host);if(target)setSpan(Math.max(44,(next==="left"||next==="right"?target.clientHeight:target.clientWidth)-16));
 }
 useEffect(()=>{
  const host=getHost();if(!host)return;
  const target=surface(host);if(!target)return;
  const update=()=>{
   const saved=positions.get(host)?.[owner];
   const turn=Math.round(rotation(host)/90)*90;
   const next=rotatedDock(saved||initial,turn);
   setEdge(next);setAngle(saved?edges.indexOf(next)*90:turn);
   const size=next==="left"||next==="right"?target.clientHeight:target.clientWidth;
   setSpan(Math.max(44,size-16));
  };
  const observer=new MutationObserver(update);observer.observe(host,{attributes:true,attributeFilter:["style","data-media-pane"]});
  const resize=new ResizeObserver(update);resize.observe(target);update();
  return()=>{observer.disconnect();resize.disconnect()};
 },[owner,initial]);
 const sample=(event:ReactPointerEvent<HTMLButtonElement>)=>{
  const host=getHost(),rect=host&&surface(host)?.getBoundingClientRect();
  if(!rect||!rect.width||!rect.height)return null;
  return {x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))};
 };
 function finish(event:ReactPointerEvent<HTMLButtonElement>,cancelled=false){
  const item=active.current;if(!item||item.id!==event.pointerId)return;
  active.current=null;
  const pos=sample(event);
  if(!cancelled&&item.moved&&pos)save(nearestDock(pos.x,pos.y));
  setHolding(false);setDrag(null);callbacks.current();
 }
 const handle={
  onPointerDown:(event:ReactPointerEvent<HTMLButtonElement>)=>{
   if(event.button!==0||active.current)return;
   event.stopPropagation();event.currentTarget.setPointerCapture(event.pointerId);
   active.current={id:event.pointerId,startX:event.clientX,startY:event.clientY,moved:false};setHolding(true);
   callbacks.current();
  },
  onPointerMove:(event:ReactPointerEvent<HTMLButtonElement>)=>{
   const item=active.current;if(!item||item.id!==event.pointerId)return;
   event.stopPropagation();
   if(!item.moved&&Math.hypot(event.clientX-item.startX,event.clientY-item.startY)>7)item.moved=true;
   const pos=sample(event);if(item.moved&&pos){setDrag(pos);callbacks.current()}
  },
  onPointerUp:(event:ReactPointerEvent<HTMLButtonElement>)=>finish(event),
  onPointerCancel:(event:ReactPointerEvent<HTMLButtonElement>)=>finish(event,true),
  onLostPointerCapture:(event:ReactPointerEvent<HTMLButtonElement>)=>finish(event,true),
  onClick:()=>{if(!active.current&&!drag)callbacks.current()},
  onKeyDown:(event:ReactKeyboardEvent<HTMLButtonElement>)=>{
   const key:Partial<Record<string,DockEdge>>={ArrowUp:"top",ArrowDown:"bottom",ArrowLeft:"left",ArrowRight:"right"};
   if(key[event.key]){event.preventDefault();save(key[event.key]!);callbacks.current()}
   else if(event.key==="Enter"||event.key===" "){event.preventDefault();save(rotatedDock(current.current,90));callbacks.current()}
  }
 };
 const style={"--hh-dock-span":span+"px","--hh-dock-angle":angle+"deg",...(drag?{"--hh-dock-x":drag.x*100+"%","--hh-dock-y":drag.y*100+"%"}:{})} as CSSProperties;
 return {bar,edge,dragging:!!drag,holding,style,handle};
}
