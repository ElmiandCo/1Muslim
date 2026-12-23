"use client";
import {useEffect,useRef,useState,type RefObject,type PointerEvent} from "react";
import "./hudhud-desktop-workspace.css";
import {desktopDockEnabled,type DesktopDockTarget} from "./hudhud-desktop-docking";
import {paneLayers} from "./hudhud-pane-exchange";

type Pane="top"|"bottom";
type Align="left"|"center"|"right";
type Shape={width:number;align:Align;start?:number};
type Layout={mode:"side"|"stack";media:Shape;voice:Shape;split:number;order:Pane|null;customized:boolean};
const KEY="1muslim:desktop-workspace:v1";
const QUERY="(min-width: 900px) and (hover: hover) and (pointer: fine)";
const defaults:Layout={mode:"side",media:{width:100,align:"center"},voice:{width:100,align:"center"},split:50,order:null,customized:false};
const bound=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,Math.round(n)));
function readShape(value:unknown):Shape{
 const v=value as Partial<Shape>|null;
 return {width:typeof v?.width==="number"&&Number.isFinite(v.width)?bound(v.width,50,100):100,
  align:v?.align==="left"||v?.align==="right"?v.align:"center",
  start:typeof v?.start==="number"&&Number.isFinite(v.start)?bound(v.start,1,101):undefined};
}
function readLayout():Layout{
 try{
  const v=JSON.parse(localStorage.getItem(KEY)||"null");
  if(!v||typeof v!=="object")return defaults;
  return {mode:v.mode==="stack"?"stack":"side",media:readShape(v.media),voice:readShape(v.voice),
   split:typeof v.split==="number"&&Number.isFinite(v.split)?bound(v.split,30,70):50,
   order:v.order==="top"||v.order==="bottom"?v.order:null,customized:v.customized===true};
 }catch{return defaults}
}
function columnStart(shape:Shape){return shape.start===undefined?1+(shape.align==="right"?100-shape.width:shape.align==="center"?Math.floor((100-shape.width)/2):0):bound(shape.start,1,101-shape.width)}
function paintLayout(root:HTMLElement,layout:Layout){
 root.dataset.desktopLayout=layout.mode;if(layout.customized)root.dataset.desktopCustomized="true";
 for(const [pane,shape] of [["media",layout.media],["voice",layout.voice]] as const){
  root.style.setProperty("--hh-desktop-"+pane+"-width",String(shape.width));
  root.style.setProperty("--hh-desktop-"+pane+"-start",String(columnStart(shape)));
 }
 root.dispatchEvent(new Event("hudhud:desktop-layout"));
}
function position(root:HTMLElement,target:Pane,instant=false){
 if((root.dataset.mediaPane||"top")===target)return;
 const unhandled=root.dispatchEvent(new CustomEvent("hudhud:desktop-position",{detail:{pane:target,instant},cancelable:true}));
 if(unhandled&&!root.dataset.exchanging)root.dataset.mediaPane=target;
}
function setSplit(root:HTMLElement,value:number){
 delete root.dataset.focusPane;delete root.dataset.chatFull;
 root.dataset.userSplit="custom";root.dataset.expandedPane=value>50?"top":value<50?"bottom":"";
 root.style.setProperty("--hh-user-split",value+"%");
}
export default function DesktopWorkspaceControls({host}:{host:RefObject<HTMLDivElement|null>}){
 const [layout,setLayout]=useState<Layout>(defaults),[ready,setReady]=useState(false),[desktop,setDesktop]=useState(false);
 const [open,setOpen]=useState(false),[order,setOrder]=useState<Pane>("top"),[full,setFull]=useState(false);
 const drag=useRef<number|null>(null);
 const layoutRef=useRef(layout);layoutRef.current=layout;
 useEffect(()=>{
  const mq=matchMedia(QUERY);const sync=()=>setDesktop(mq.matches);
  setLayout(readLayout());setReady(true);sync();mq.addEventListener("change",sync);
  return()=>mq.removeEventListener("change",sync);
 },[]);
 useEffect(()=>{
  const root=host.current;if(!root||!ready||!desktop)return;
  const saved=readLayout();
  if(saved.customized){root.dataset.desktopCustomized="true";setSplit(root,saved.split);if(saved.order)position(root,saved.order,true)}
  const sync=()=>{
   const next=root.dataset.mediaPane==="bottom"?"bottom":"top";setOrder(next);setFull(Boolean(root.dataset.full));
   if(root.dataset.desktopCustomized&&!root.dataset.pinned&&!root.dataset.cinema&&!root.dataset.nasa)
    setLayout(old=>old.order===next?old:{...old,order:next});
  };
  const observer=new MutationObserver(sync);observer.observe(root,{attributes:true,attributeFilter:["data-media-pane","data-full"]});sync();
  return()=>{observer.disconnect();delete root.dataset.desktopLayout;delete root.dataset.desktopCustomized;delete root.dataset.desktopResizing;
   for(const pane of ["media","voice"])for(const prop of ["width","start"])root.style.removeProperty("--hh-desktop-"+pane+"-"+prop);
   root.dispatchEvent(new Event("hudhud:desktop-layout"));};
 },[host,ready,desktop]);
 useEffect(()=>{
  const root=host.current;if(!root||!ready||!desktop)return;
  paintLayout(root,layout);
  if(layout.customized)try{localStorage.setItem(KEY,JSON.stringify(layout))}catch{}
 },[host,layout,ready,desktop]);
 useEffect(()=>{
  const root=host.current;if(!root||!desktop||!ready)return;
  let frame=0;const active:Animation[]=[];
  const clear=()=>{cancelAnimationFrame(frame);for(const a of active.splice(0))a.cancel()};
  const dock=(event:Event)=>{
   const detail=(event as CustomEvent<{target:DesktopDockTarget;surface:HTMLElement;rect:DOMRect}>).detail;
   if(!detail||!desktopDockEnabled(root)||root.dataset.exchanging)return;
   const {target,surface,rect}=detail;
   const kind=surface.matches(".shcRestoredCommandDock")?"voice":surface.matches(".shcStableRoot")?"media":null;
   if(!kind||!root.contains(surface))return;
   event.preventDefault();clear();
   const other=root.querySelector<HTMLElement>(kind==="media"?".shcRestoredCommandDock":".shcStableRoot");
   const captured=[{surface,from:rect},...(other?[{surface:other,from:other.getBoundingClientRect()}]:[])];
   const old=layoutRef.current;
   const order=kind==="media"?target.slot:target.slot==="top"?"bottom":"top";
   const next:Layout={...old,mode:target.mode,order,customized:true,
    [kind]:target.mode==="stack"?{width:target.width,align:target.align,start:target.start}:old[kind]};
   // The other logical pane keeps its previous shape. The same mounted player and voice nodes move.
   position(root,order,true);paintLayout(root,next);layoutRef.current=next;setLayout(next);
   if(matchMedia("(prefers-reduced-motion: reduce)").matches||document.hidden)return;
   frame=requestAnimationFrame(()=>{
    for(const {surface,from} of captured){
     if(!surface.isConnected||!surface.animate)continue;
     const to=surface.getBoundingClientRect();
     if(!to.width||!to.height||!from.width||!from.height)continue;
     const x=from.left+from.width/2-to.left-to.width/2,y=from.top+from.height/2-to.top-to.height/2;
     const frames=[{translate:x+"px "+y+"px",scale:from.width/to.width+" "+from.height/to.height},
      {offset:.76,translate:"0px 0px",scale:"1.025 .985"},{translate:"0px 0px",scale:"1 1"}];
     for(const layer of paneLayers(root,surface))if(layer.animate)active.push(layer.animate(frames,{duration:520,easing:"cubic-bezier(.2,.8,.2,1)",fill:"none"}));
    }
   });
  };
  root.addEventListener("hudhud:desktop-dock",dock);
  return()=>{clear();root.removeEventListener("hudhud:desktop-dock",dock);delete root.dataset.desktopDrop};
 },[host,desktop,ready]);
 const change=(patch:Partial<Layout>)=>setLayout(old=>({...old,...patch,customized:true}));
 const resize=(value:number)=>{
  const root=host.current;if(!root)return;const next=bound(value,30,70);setSplit(root,next);change({split:next});
 };
 const shape=(pane:"media"|"voice",patch:Partial<Shape>)=>setLayout(old=>({...old,[pane]:{...old[pane],...patch,...(patch.align?{start:undefined}:{})},customized:true}));
 function dragMove(e:PointerEvent<HTMLButtonElement>){
  const root=host.current;if(!root||drag.current!==e.pointerId)return;
  const box=root.getBoundingClientRect(),stack=layout.mode==="stack";
  const share=100*(stack?(e.clientY-box.top)/Math.max(1,box.height):(e.clientX-box.left)/Math.max(1,box.width));
  resize(order==="bottom"?100-share:share);
 }
 function end(e:PointerEvent<HTMLButtonElement>){
  if(drag.current!==e.pointerId)return;drag.current=null;
  if(host.current)delete host.current.dataset.desktopResizing;
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 }
 function reset(){
  const root=host.current;if(!root)return;
  setSplit(root,50);root.dispatchEvent(new Event("hudhud:reset-split"));position(root,"top");
  setLayout({...defaults,customized:true,order:"top"});
 }
 if(!desktop||!ready)return null;
 return <>
  <div className="hhDesktopDropPreview" aria-hidden="true"/>
  <div className="hhDesktopToolbar" onPointerDown={e=>e.stopPropagation()}>
   <button type="button" className="hhDesktopIcon" title="Arrange workspace" aria-label="Arrange workspace" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 4v16M6 8h3m6 0h3"/></svg><span>Layout</span>
   </button>
   <button type="button" className="hhDesktopIcon" title={full?"Exit full screen":"Full screen workspace"} aria-label={full?"Exit full screen":"Full screen workspace"} aria-pressed={full} onClick={()=>{const root=host.current;if(root){if(root.dataset.full)delete root.dataset.full;else root.dataset.full="true"}}}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">{full?<path d="M3 9h6V3m12 6h-6V3M3 15h6v6m12-6h-6v6"/>:<path d="M9 3H3v6m12-6h6v6M9 21H3v-6m12 6h6v-6"/>}</svg>
   </button>
   {open&&<section className="hhDesktopMenu" aria-label="Workspace layout settings">
    <header><strong>Workspace layout</strong><button type="button" onClick={()=>setOpen(false)} aria-label="Close layout settings">×</button></header>
    <div className="hhDesktopOptions" role="group" aria-label="Panel arrangement">
     <button type="button" aria-pressed={layout.mode==="side"} onClick={()=>change({mode:"side"})}><i className="hhDesktopSide"/>Side by side</button>
     <button type="button" aria-pressed={layout.mode==="stack"} onClick={()=>change({mode:"stack"})}><i className="hhDesktopStack"/>Stacked</button>
    </div>
    <button type="button" className="hhDesktopSwap" onClick={()=>{const root=host.current;if(!root)return;const next=order==="top"?"bottom":"top";root.dataset.desktopCustomized="true";root.dispatchEvent(new Event("hudhud:presenter-activity"));position(root,next);if(root.dataset.mediaPane===next)change({order:next})}}>⇄ Swap panels</button>
    <label className="hhDesktopRange">Presentation share <output>{layout.split}%</output><input aria-label="Presentation share" type="range" min="30" max="70" value={layout.split} onChange={e=>resize(Number(e.target.value))}/></label>
    {layout.mode==="stack"&&(["media","voice"] as const).map(pane=><div className="hhDesktopPaneSetting" key={pane}>
     <strong>{pane==="media"?"Presentation":"HudHud"}</strong>
     <label className="hhDesktopRange">Width <output>{layout[pane].width}%</output><input type="range" min="50" max="100" step="1" aria-label={pane+" panel width"} value={layout[pane].width} onChange={e=>shape(pane,{width:Number(e.target.value)})}/></label>
     <div className="hhDesktopAlign" role="group" aria-label={pane+" alignment"}>{(["left","center","right"] as const).map(align=><button type="button" key={align} aria-pressed={layout[pane].align===align} onClick={()=>shape(pane,{align})}>{align}</button>)}</div>
    </div>)}
    <footer><span>Saved on this device</span><button type="button" onClick={reset}>Reset layout</button></footer>
   </section>}
  </div>
  <button type="button" className="hhDesktopDivider" role="separator" aria-label="Resize presentation and HudHud panels" aria-orientation={layout.mode==="stack"?"horizontal":"vertical"} aria-valuemin={30} aria-valuemax={70} aria-valuenow={order==="bottom"?100-layout.split:layout.split} title="Drag to resize panels"
   onPointerDown={e=>{if(e.button!==0)return;e.stopPropagation();drag.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);if(host.current){host.current.dataset.desktopResizing="true";host.current.dispatchEvent(new Event("hudhud:presenter-activity"))}}}
   onPointerMove={dragMove} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
   onKeyDown={e=>{if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();const delta=e.key==="ArrowRight"||e.key==="ArrowDown"?2:-2;resize(layout.split+(order==="bottom"?-delta:delta))}}><span/></button>
 </>;
}
