"use client";
import {useLayoutEffect,useRef,type PointerEvent,type ComponentType} from "react";
import {ENTRY_TOPICS,type EntryTopic} from "../lib/hudhud-entry-launch";
import {SPHERE_DESTINATIONS,SPHERE_RINGS,destinationPoint,focusSphere,projectSphere,rotateSphere,orbitPoint,orbitalPaths,type SpherePose} from "../lib/hudhud-entry-sphere";
type Props={selected:EntryTopic;onSelect:(id:EntryTopic)=>void;onSpinStart?:()=>void;onSpinEnd?:()=>void;Icon:ComponentType<{id:EntryTopic}>};
type Drag={pointer:number;x:number;y:number;lastX:number;lastY:number;lastTime:number;vx:number;vy:number;moved:boolean};
const points=SPHERE_DESTINATIONS.map((_,i)=>destinationPoint(i));
const items=SPHERE_DESTINATIONS.map(id=>ENTRY_TOPICS.find(item=>item.id===id)!);
const TAU=Math.PI*2;
const wrap=(n:number)=>((n+Math.PI)%TAU+TAU)%TAU-Math.PI;
export default function HomeEntrySphere({selected,onSelect,onSpinStart,onSpinEnd,Icon}:Props){
 const root=useRef<HTMLDivElement>(null),paths=useRef<(SVGPathElement|null)[]>([]),satellites=useRef<(SVGCircleElement|null)[]>([]),buttons=useRef<(HTMLButtonElement|null)[]>([]);
 const pose=useRef<SpherePose>({yaw:0,pitch:0,roll:0}),time=useRef(0),drag=useRef<Drag|null>(null),velocity=useRef({x:0,y:0}),spinning=useRef(false),suppressClickUntil=useRef(0),reduced=useRef(false),keyboard=useRef(false);
 const callbacks=useRef({onSelect,onSpinStart,onSpinEnd});callbacks.current={onSelect,onSpinStart,onSpinEnd};
 const begin=()=>{if(spinning.current)return;spinning.current=true;if(root.current)root.current.dataset.spinning="true";callbacks.current.onSpinStart?.()};
 const end=()=>{velocity.current={x:0,y:0};if(!spinning.current)return;spinning.current=false;if(root.current)root.current.dataset.spinning="false";callbacks.current.onSpinEnd?.()};
 const paint=()=>{
  const t=time.current,base=pose.current;
  const visual:SpherePose={yaw:base.yaw+Math.sin(t*.22)*.10,pitch:base.pitch+Math.sin(t*.29)*.13,roll:Math.sin(t*.18)*.075};
  for(let i=0;i<SPHERE_RINGS.length;i++){
   const ring=orbitalPaths(i,visual,t);
   paths.current[i*2]?.setAttribute("d",ring.back);paths.current[i*2+1]?.setAttribute("d",ring.front);
   const dot=projectSphere(rotateSphere(orbitPoint(i,i*1.7+t*TAU/SPHERE_RINGS[i].period, t),visual));
   const sat=satellites.current[i];if(sat){sat.setAttribute("cx",String(dot.x));sat.setAttribute("cy",String(dot.y));sat.setAttribute("r",String(1.8+dot.scale*1.4));sat.style.opacity=String(dot.opacity)}
  }
  for(let i=0;i<points.length;i++){
   const p=projectSphere(rotateSphere(points[i],visual)),b=buttons.current[i];if(!b)continue;
   b.style.setProperty("--sphere-x",p.x/4+"%");b.style.setProperty("--sphere-y",p.y/4+"%");
   b.style.setProperty("--sphere-scale",String(p.scale));b.style.setProperty("--sphere-stretch",String(p.stretch));
   b.style.setProperty("--sphere-opacity",String(p.occluded?.12:p.opacity));
   b.style.zIndex=String(20+Math.round((p.z+1)*10));
   // Preserve the central HudHud button; rear destinations become usable as they rotate to the rim.
   b.dataset.occluded=String(p.occluded);
  }
 };
 useLayoutEffect(()=>{
  const media=matchMedia("(prefers-reduced-motion: reduce)");
  const changed=()=>{reduced.current=media.matches;if(media.matches){time.current=0;end();paint()}};
  changed();media.addEventListener("change",changed);
  let frame=0,last=performance.now();
  const tick=(now:number)=>{
   const dt=Math.min(.04,Math.max(0,(now-last)/1000));last=now;
   if(!document.hidden){
    if(!drag.current&&!keyboard.current&&!reduced.current){
     time.current+=dt;
     if(spinning.current){
      const v=velocity.current;pose.current.yaw=wrap(pose.current.yaw+v.x*dt);pose.current.pitch=wrap(pose.current.pitch+v.y*dt);
      const decay=Math.exp(-7*dt);v.x*=decay;v.y*=decay;
      if(Math.hypot(v.x,v.y)<.07)end();
     }
    }
    paint();
   }
   frame=requestAnimationFrame(tick);
  };
  paint();frame=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(frame);media.removeEventListener("change",changed);drag.current=null;end()};
 },[]);
 const start=(e:PointerEvent<HTMLDivElement>)=>{
  if(e.button!==0||!e.isPrimary)return;
  velocity.current={x:0,y:0};if(spinning.current)end();
  drag.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,lastTime:performance.now(),vx:0,vy:0,moved:false};
 };
 const move=(e:PointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  if(!d.moved){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)return;d.moved=true;begin();try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}}
  const w=Math.max(100,root.current?.clientWidth||300),factor=TAU/w;
  const now=performance.now(),dt=Math.max(.008,(now-d.lastTime)/1000);
  const dx=(e.clientX-d.lastX)*factor,dy=-(e.clientY-d.lastY)*factor;
  pose.current.yaw=wrap(pose.current.yaw+dx);pose.current.pitch=wrap(pose.current.pitch+dy);
  d.vx=Math.max(-5,Math.min(5,dx/dt));d.vy=Math.max(-5,Math.min(5,dy/dt));
  d.lastX=e.clientX;d.lastY=e.clientY;d.lastTime=now;if(e.cancelable)e.preventDefault();
 };
 const stop=(e:PointerEvent<HTMLDivElement>,commit:boolean)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;drag.current=null;
  if(!d.moved)return;
  suppressClickUntil.current=performance.now()+350;
  if(commit&&!reduced.current&&!keyboard.current&&performance.now()-d.lastTime<100){velocity.current={x:d.vx,y:d.vy};if(Math.hypot(d.vx,d.vy)>.07)return}
  end();
 };
 const bringForward=(index:number)=>{pose.current=focusSphere(points[index]);paint()};
 return <div ref={root} className="hhEntryOrbitMenu hhEntrySphere" role="group" aria-label="HudHud 3D universe. Drag in any direction to reveal more destinations. Tab or use arrow keys to explore." data-spinning="false"
  onPointerDown={start} onPointerMove={move} onPointerUp={e=>stop(e,true)} onPointerCancel={e=>stop(e,false)} onLostPointerCapture={e=>stop(e,false)}
  onPointerLeave={e=>{if(!drag.current?.moved)stop(e,false)}}
  onClickCapture={e=>{if(e.detail>0&&performance.now()<suppressClickUntil.current){e.preventDefault();e.stopPropagation()}}}
  onWheel={e=>{if(drag.current)return;pose.current.yaw=wrap(pose.current.yaw+(e.deltaX||e.deltaY)*.004);pose.current.pitch=wrap(pose.current.pitch+(e.deltaX?e.deltaY*.004:0));paint()}}>
  <svg className="hhEntrySphereTracks" viewBox="0 0 400 400" aria-hidden="true">
   <defs><mask id="hhEntrySphereCoreMask"><rect width="400" height="400" fill="white"/><circle cx="200" cy="200" r="68" fill="black"/></mask></defs>
   <g mask="url(#hhEntrySphereCoreMask)">{SPHERE_RINGS.map((_,i)=><g key={i}>
    <path ref={n=>{paths.current[i*2]=n}} className="hhEntrySphereBack" fill="none" strokeWidth={i===0?1.5:1}/>
    <path ref={n=>{paths.current[i*2+1]=n}} className="hhEntrySphereFront" fill="none" strokeWidth={i===0?2.3:1.2}/>
    <circle ref={n=>{satellites.current[i]=n}} className="hhEntrySphereSatellite"/>
   </g>)}</g>
  </svg>
  <svg className="hhEntryOrbitGesture hhEntrySphereGesture" viewBox="0 0 400 400" aria-hidden="true"><circle cx="200" cy="200" r="148" fill="none" stroke="transparent" strokeWidth="142"/></svg>
  <div className="hhEntryOrbitItems hhEntrySphereItems">
   {items.map((item,i)=><button key={item.id} ref={n=>{buttons.current[i]=n}} type="button" data-topic={item.id} data-selected={selected===item.id} data-occluded={i===6} aria-pressed={selected===item.id} aria-label={"Select "+item.label}
    onFocus={e=>{if(e.currentTarget.matches(":focus-visible")){keyboard.current=true;end();bringForward(i)}}}
    onBlur={()=>{keyboard.current=false}}
    onKeyDown={e=>{if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();const next=(i+((e.key==="ArrowLeft"||e.key==="ArrowUp")?-1:1)+items.length)%items.length;buttons.current[next]?.focus({preventScroll:true});bringForward(next)}}
    onClick={()=>{end();callbacks.current.onSelect(item.id)}}>
    <span className="hhEntryOrbitIcon"><Icon id={item.id}/></span><span className="hhEntryOrbitLabel">{item.label}</span>
   </button>)}
  </div>
 </div>;
}
