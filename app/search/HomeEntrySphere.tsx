"use client";
import {useLayoutEffect,useRef,type PointerEvent,type ComponentType,type CSSProperties} from "react";
import {ENTRY_TOPICS,type EntryTopic} from "../lib/hudhud-entry-launch";
import {SPHERE_DESTINATIONS,SPHERE_RINGS,destinationMoonPoint,entryOrbContains,focusSphere,projectSphere,orbitPoint,orbitalQuaternionPaths,SPHERE_IDENTITY,sphereQuaternionFromPose,composeSphereQuaternion,rotateSphereQuaternion,sphereTrackball,sphereDragDelta,applySphereAngularDelta,coastSphere,type SpherePoint} from "../lib/hudhud-entry-sphere";
type Props={selected:EntryTopic;loaded?:boolean;onSelect:(id:EntryTopic)=>void;onSpinStart?:()=>void;onSpinEnd?:()=>void;Icon:ComponentType<{id:EntryTopic}>};
type Drag={pointer:number;x:number;y:number;last:SpherePoint;lastTime:number;velocity:SpherePoint;moved:boolean;item:number|null;px:number;py:number;inside:boolean};
const zero=():SpherePoint=>({x:0,y:0,z:0});
const items=SPHERE_DESTINATIONS.map(id=>ENTRY_TOPICS.find(item=>item.id===id)!);
const TAU=Math.PI*2;
const speed=(v:SpherePoint)=>Math.hypot(v.x,v.y,v.z);
export default function HomeEntrySphere({selected,loaded=false,onSelect,onSpinStart,onSpinEnd,Icon}:Props){
 const root=useRef<HTMLDivElement>(null),paths=useRef<(SVGPathElement|null)[]>([]),satellites=useRef<(SVGCircleElement|null)[]>([]),buttons=useRef<(HTMLButtonElement|null)[]>([]);
 const pose=useRef({...SPHERE_IDENTITY}),time=useRef(0),drag=useRef<Drag|null>(null),velocity=useRef(zero()),spinning=useRef(false),suppressClickUntil=useRef(0),reduced=useRef(false),keyboard=useRef(false);
 const callbacks=useRef({onSelect,onSpinStart,onSpinEnd});callbacks.current={onSelect,onSpinStart,onSpinEnd};
 const stored=useRef({selected,loaded});stored.current={selected,loaded};
 const hover=(inside:boolean)=>{const stage=root.current?.parentElement;if(stage)stage.dataset.orbHover=String(inside)};
 const shiftCore=(x:number,y:number,active:boolean)=>{
  const stage=root.current?.parentElement;if(!stage)return;
  stage.dataset.orbDragging=String(active);
  stage.style.setProperty("--hh-orb-offset-x",(active?Math.max(-16,Math.min(16,(x-.5)*28)):0)+"px");
  stage.style.setProperty("--hh-orb-offset-y",(active?Math.max(-12,Math.min(12,(y-.5)*20)):0)+"px");
  stage.style.setProperty("--hh-orb-tilt",(active?Math.max(-3,Math.min(3,(x-.5)*7)):0)+"deg");
 };
 const feedback=()=>{if(reduced.current)return;try{navigator.vibrate?.(12)}catch{}};
 const begin=()=>{if(spinning.current)return;spinning.current=true;if(root.current)root.current.dataset.spinning="true";callbacks.current.onSpinStart?.()};
 const end=()=>{velocity.current=zero();if(!spinning.current)return;spinning.current=false;if(root.current)root.current.dataset.spinning="false";callbacks.current.onSpinEnd?.()};
 const paint=()=>{
  const t=time.current;
  const wobble=sphereQuaternionFromPose({yaw:Math.sin(t*.28)*.22,pitch:Math.sin(t*.34)*.24,roll:Math.sin(t*.21)*.17});
  const visual=composeSphereQuaternion(wobble,pose.current);
  for(let i=0;i<SPHERE_RINGS.length;i++){
   const ring=orbitalQuaternionPaths(i,visual,t);
   paths.current[i*2]?.setAttribute("d",ring.back);paths.current[i*2+1]?.setAttribute("d",ring.front);
   const dot=projectSphere(rotateSphereQuaternion(orbitPoint(i,i*1.7+t*TAU/SPHERE_RINGS[i].period,t),visual));
   const sat=satellites.current[i];if(sat){sat.setAttribute("cx",String(dot.x));sat.setAttribute("cy",String(dot.y));sat.setAttribute("r",String(1.8+dot.scale*1.4));sat.style.opacity=String(dot.z<0?dot.opacity*.62:dot.opacity);sat.dataset.rear=String(dot.z<0)}
  }
  for(let i=0;i<items.length;i++){
   const p=projectSphere(rotateSphereQuaternion(destinationMoonPoint(i,t),visual)),b=buttons.current[i];if(!b)continue;
   if(b.dataset.ejected==="true")continue;
   const exitSide=p.x<200?-1:1;
   b.style.setProperty("--exit-x",exitSide*(90+(i%3)*9)+"vw");
   b.style.setProperty("--exit-y",Math.round((p.y-200)*.15)+"vh");
   b.style.setProperty("--exit-bend",Math.round((p.y-200)*.055)+"vh");
   const held=drag.current?.moved&&drag.current.item===i?drag.current:null;
   if(held){
    b.style.setProperty("--sphere-x",held.px*100+"%");b.style.setProperty("--sphere-y",held.py*100+"%");
    b.style.setProperty("--sphere-scale",held.inside?"1.12":"1.04");b.style.setProperty("--sphere-stretch",held.inside?".82":"1");
    b.style.setProperty("--sphere-opacity","1");b.style.setProperty("--sphere-light","1");b.style.zIndex="60";b.dataset.occluded="false";b.dataset.held="true";continue;
   }
   b.dataset.held="false";
   b.style.setProperty("--sphere-x",p.x/4+"%");b.style.setProperty("--sphere-y",p.y/4+"%");
   b.style.setProperty("--sphere-scale",String(p.scale));b.style.setProperty("--sphere-stretch",String(p.stretch));
   b.style.setProperty("--sphere-opacity",String(p.occluded?0:p.opacity));
   b.style.setProperty("--sphere-light",String(.72+.28*(p.z+1)/2));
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
      const next=coastSphere(pose.current,velocity.current,dt);
      pose.current=next.pose;velocity.current=next.velocity;
      if(speed(next.velocity)<.055)end();
     }else{
      // A very slow autonomous turn; touching the globe arrests it instantly.
      pose.current=applySphereAngularDelta(pose.current,{x:dt*.006,y:dt*.014,z:dt*.003});
     }
    }
    if(!reduced.current||drag.current)paint();
   }
   frame=requestAnimationFrame(tick);
  };
  paint();frame=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(frame);media.removeEventListener("change",changed);drag.current=null;hover(false);shiftCore(.5,.5,false);end()};
 },[]);
 const pointAt=(x:number,y:number)=>{
  const rect=root.current?.getBoundingClientRect();
  if(!rect)return sphereTrackball(0,0);
  const radius=Math.max(40,Math.min(rect.width,rect.height)*.43);
  return sphereTrackball((x-rect.left-rect.width/2)/radius,(y-rect.top-rect.height/2)/radius);
 };
 const normalized=(x:number,y:number)=>{const rect=root.current?.getBoundingClientRect();return rect&&rect.width&&rect.height?{x:(x-rect.left)/rect.width,y:(y-rect.top)/rect.height}:{x:2,y:2}};
 const start=(e:PointerEvent<HTMLDivElement>)=>{
  if(e.button!==0||!e.isPrimary||drag.current)return;
  keyboard.current=false;velocity.current=zero();if(spinning.current)end();
  const target=(e.target as Element).closest<HTMLButtonElement>("button[data-topic]");
  const index=target?buttons.current.indexOf(target):-1,n=normalized(e.clientX,e.clientY);
  drag.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,last:pointAt(e.clientX,e.clientY),lastTime:performance.now(),velocity:zero(),moved:false,item:index>=0?index:null,px:n.x,py:n.y,inside:false};
  try{(e.target as Element).setPointerCapture(e.pointerId)}catch{}
 };
 const move=(e:PointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  if(!d.moved){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)return;d.moved=true;begin();try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}}
  if(d.item!==null){
   const n=normalized(e.clientX,e.clientY);d.px=n.x;d.py=n.y;shiftCore(n.x,n.y,true);
   const inside=entryOrbContains(n.x,n.y,stored.current.loaded);if(inside&&!d.inside)feedback();d.inside=inside;hover(inside);
   if(e.cancelable)e.preventDefault();paint();return;
  }
  const raw=e.nativeEvent,samples=typeof raw.getCoalescedEvents==="function"?raw.getCoalescedEvents():[];
  for(const sample of samples.length?samples:[raw]){
   const now=sample.timeStamp>0?sample.timeStamp:performance.now(),dt=Math.max(.004,Math.min(.12,(now-d.lastTime)/1000));
   const next=pointAt(sample.clientX,sample.clientY),delta=sphereDragDelta(d.last,next);
   pose.current=applySphereAngularDelta(pose.current,delta);
   const k=Math.min(1,8/Math.max(.001,speed(delta)/dt)),blend=1-Math.exp(-18*dt);
   d.velocity={x:d.velocity.x*(1-blend)+delta.x/dt*k*blend,y:d.velocity.y*(1-blend)+delta.y/dt*k*blend,z:d.velocity.z*(1-blend)+delta.z/dt*k*blend};
   d.last=next;d.lastTime=now;
  }
  if(e.cancelable)e.preventDefault();
  if(reduced.current)paint();
 };
 const stop=(e:PointerEvent<HTMLDivElement>,commit:boolean)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;drag.current=null;shiftCore(.5,.5,false);
  if(!d.moved)return;
  suppressClickUntil.current=performance.now()+350;
  if(d.item!==null){
   const n=normalized(e.clientX,e.clientY);hover(false);end();
   if(commit&&entryOrbContains(n.x,n.y,stored.current.loaded)){feedback();callbacks.current.onSelect(items[d.item].id)}
   else if(commit){
    // A thrown-out satellite gracefully returns to its existing orbit.
    const b=buttons.current[d.item];
    if(b&&!reduced.current){
     b.dataset.ejected="true";
     const flight=b.animate([{scale:"1",opacity:1},{scale:"1.16",opacity:.62,offset:.22},{scale:".89",opacity:.88,offset:.65},{scale:"1",opacity:1}],{duration:640,easing:"cubic-bezier(.2,.82,.26,1)"});
     flight.onfinish=()=>{delete b.dataset.ejected;paint()};
     flight.oncancel=()=>{delete b.dataset.ejected;paint()};
    }
   }
   paint();return;
  }
  if(commit&&!reduced.current&&!keyboard.current&&performance.now()-d.lastTime<110&&speed(d.velocity)>.055){velocity.current=d.velocity;return}
  end();paint();
 };
 const bringForward=(index:number)=>{pose.current=sphereQuaternionFromPose(focusSphere(destinationMoonPoint(index,time.current)));paint()};
 return <div ref={root} className="hhEntryOrbitMenu hhEntrySphere" role="group" aria-label="HudHud 3D universe. Drag an app moon into the orb or tap to select it. Drag the rings to rotate; tab or use arrow keys to explore." data-spinning="false"
  onPointerDown={start} onPointerMove={move} onPointerUp={e=>stop(e,true)} onPointerCancel={e=>stop(e,false)} onLostPointerCapture={e=>{if(e.target===e.currentTarget)stop(e,false)}}
  onPointerLeave={e=>{if(!drag.current?.moved)stop(e,false)}}
  onClickCapture={e=>{if(e.detail>0&&performance.now()<suppressClickUntil.current){e.preventDefault();e.stopPropagation()}}}
  onWheel={e=>{if(drag.current)return;end();pose.current=applySphereAngularDelta(pose.current,{x:-(e.deltaX?e.deltaY:0)*.004,y:(e.deltaX||e.deltaY)*.004,z:0});paint()}}>
  <svg className="hhEntrySphereTracks" viewBox="0 0 400 400" aria-hidden="true">
   <defs><mask id="hhEntrySphereCoreMask"><rect width="400" height="400" fill="white"/><circle cx="200" cy="200" r="68" fill="black"/></mask><radialGradient id="hhEntrySphereHalo"><stop offset=".48" stopColor="currentColor" stopOpacity="0"/><stop offset=".82" stopColor="currentColor" stopOpacity=".05"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient></defs>
   <circle className="hhEntrySphereHalo" cx="200" cy="200" r="189" fill="url(#hhEntrySphereHalo)"/>
   <g mask="url(#hhEntrySphereCoreMask)">{SPHERE_RINGS.map((_,i)=><g key={i}>
    <path ref={n=>{paths.current[i*2]=n}} className="hhEntrySphereBack" fill="none" strokeWidth={i===0?1.4:1}/>
    <path ref={n=>{paths.current[i*2+1]=n}} className="hhEntrySphereFront" fill="none" strokeWidth={i===0?1.9:1.15}/>
    <circle ref={n=>{satellites.current[i]=n}} className="hhEntrySphereSatellite"/>
   </g>)}</g>
  </svg>
  <svg className="hhEntryOrbitGesture hhEntrySphereGesture" viewBox="0 0 400 400" aria-hidden="true"><circle cx="200" cy="200" r="148" fill="none" stroke="transparent" strokeWidth="120"/></svg>
  <div className="hhEntryOrbitItems hhEntrySphereItems">
   {items.map((item,i)=><button key={item.id} ref={n=>{buttons.current[i]=n}} type="button" data-topic={item.id} data-selected={selected===item.id} data-occluded={i===6} data-stored={loaded&&selected===item.id} tabIndex={loaded&&selected===item.id?-1:0} aria-hidden={loaded&&selected===item.id||undefined} aria-pressed={loaded&&selected===item.id} aria-label={"Select "+item.label}
    onFocus={e=>{if(e.currentTarget.matches(":focus-visible")){keyboard.current=true;end();bringForward(i)}}}
    onBlur={()=>{keyboard.current=false}}
    onKeyDown={e=>{if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();const step=(e.key==="ArrowLeft"||e.key==="ArrowUp")?-1:1;let next=(i+step+items.length)%items.length;if(loaded&&items[next].id===selected)next=(next+step+items.length)%items.length;buttons.current[next]?.focus({preventScroll:true});bringForward(next)}}
    onClick={()=>{end();callbacks.current.onSelect(item.id)}} style={{"--float-time":(2.8+(i%5)*.57)+"s","--float-delay":(-i*.47)+"s","--float-x":((i%2?-1:1)*(2+(i%3)))+"px","--float-y":((i%3)-1)*3+"px","--exit-time":(.85+(i%4)*.11)+"s"} as CSSProperties}>
    <span className="hhEntryOrbitIcon"><Icon id={item.id}/></span><span className="hhEntryOrbitLabel">{item.label}</span>
   </button>)}
  </div>
 </div>;
}
