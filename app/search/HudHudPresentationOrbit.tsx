"use client";
import {useEffect,useLayoutEffect,useRef,useState,type RefObject,type PointerEvent as ReactPointerEvent,type CSSProperties} from "react";
import type {HudHudClipTransport} from "../components/HudHudClipPlayer";
import {presentationOrbitDelta,presentationOrbitLayout,presentationOrbitPoint,presentationOrbitSeek,type PresentationOrbitLayout} from "../lib/hudhud-presentation-orbit.mjs";
import "./hudhud-presentation-orbit.css";

type Props={host:RefObject<HTMLDivElement|null>;player:HudHudClipTransport|null;sceneIndex:number;sceneCount:number;
 playing:boolean;paused:boolean;speakerOn:boolean;togglePause?:()=>void;playFrom?:(index:number,preserveSound?:boolean)=>void;
 select?:(index:number)=>void;onClose:()=>void};
type ActionId="previous"|"rewind"|"play"|"forward"|"next"|"restart"|"close";
type Drag={id:number;x:number;y:number;angle:number;time:number;speed:number;moved:boolean};
const box=(node:Element)=>node.getBoundingClientRect();
// The compact Ask HudHud form and its visible keyboard own their hit areas.
const composerSelector=".shcMessengerComposer,.hhInlineComposer,.hhLightChatBar,.hhLightKeyboard[data-visible=true],[data-hudhud-keyboard],[data-keyboard-panel]";
const captionSelector=".hhCaptionSky .shcSpokenLine,.shcRestoredCommandDock .shcEditorialLine,.shcRestoredCommandDock .shcVisualConfirmation";
const editing=(root:HTMLElement|null)=>Boolean(root&&document.activeElement&&root.contains(document.activeElement)&&document.activeElement.closest(composerSelector));
function OrbitIcon({id,playing}:{id:ActionId;playing:boolean}){
 return <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 {id==="play"?(playing?<path d="M8 5v14M16 5v14" strokeWidth="3"/>:<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>):
 id==="previous"?<path d="M5 5v14m13-14-11 7 11 7z"/>:id==="next"?<path d="M19 5v14M6 5l11 7-11 7z"/>:
 id==="rewind"?<><path d="M4 12a8 8 0 1 1 2 5.4M4 5v7h7"/><path d="M10 10v4m4-4h1v4h-2v-4z" strokeWidth="1.3"/></>:
 id==="forward"?<><path d="M20 12a8 8 0 1 0-2 5.4M20 5v7h-7"/><path d="M10 10v4m4-4h1v4h-2v-4z" strokeWidth="1.3"/></>:
 id==="restart"?<path d="M4 12a8 8 0 1 1 2.3 5.7M4 5v7h7"/>:<path d="m6 6 12 12M18 6 6 18"/>}
 </svg>;
}
/** A control surface for the existing player/scene owner. The center marker docks
 * the already-mounted Nano orb; there is deliberately no second orb or recorder. */
export default function HudHudTransportOrbit({host,player,sceneIndex,sceneCount,playing,paused,speakerOn,togglePause,playFrom,select,onClose}:Props){
 const [layout,setLayout]=useState<PresentationOrbitLayout|null>(null),[rotation,setRotation]=useState(0);
 const [clock,setClock]=useState<ReturnType<HudHudClipTransport["snapshot"]>|null>(null);
 const surface=useRef<HTMLDivElement>(null),drag=useRef<Drag|null>(null),angle=useRef(0),frame=useRef(0),suppress=useRef(0);
 const closeRef=useRef(onClose);closeRef.current=onClose;
 const paint=(value:number)=>{angle.current=value;setRotation(value)};
 const stop=()=>{if(frame.current)cancelAnimationFrame(frame.current);frame.current=0};
 const close=()=>{
  const root=host.current,hadFocus=surface.current?.contains(document.activeElement);
  stop();closeRef.current();
  if(hadFocus)root?.querySelector<HTMLButtonElement>(".hhOrbHandle")?.focus({preventScroll:true});
 };
 useLayoutEffect(()=>{
  const root=host.current,pane=root?.querySelector<HTMLElement>(".shcRestoredCommandDock");
  if(!root||!pane){closeRef.current();return}
  const obstacles=composerSelector+","+captionSelector;
  const observed=new Set<Element>();let pending=0;
  const visible=(node:Element)=>{const b=box(node);const s=getComputedStyle(node);return b.width>0&&b.height>0&&!node.closest("[hidden],[inert]")&&s.visibility!=="hidden"&&s.display!=="none"&&Number(s.opacity)>.1};
  const measure=()=>{
   const vp=window.visualViewport,x=vp?.offsetLeft??0,y=vp?.offsetTop??0;
   const bounds={left:x,top:y,right:x+(vp?.width??innerWidth),bottom:y+(vp?.height??innerHeight)};
   const composerNodes=Array.from(root.querySelectorAll(composerSelector));
   const captionNodes=Array.from(root.querySelectorAll(captionSelector));
   const nodes=new Set([...composerNodes,...captionNodes]);
   for(const node of observed)if(!nodes.has(node)){observer.unobserve(node);observed.delete(node)}
   for(const node of nodes)if(!observed.has(node)){observer.observe(node);observed.add(node)}
   const composers=composerNodes.filter(visible).map(box);
   const captions=captionNodes.filter(visible).map(box);
   // Restore ordinary controls while editing or when the available space
   // disappears. Do not move/refocus the editor or change voice ownership.
   const next=editing(root)?null:presentationOrbitLayout(box(root),box(pane),bounds,composers,captions);
   setLayout(old=>old&&next&&Math.abs(old.x-next.x)<1&&Math.abs(old.y-next.y)<1&&Math.abs(old.width-next.width)<1&&Math.abs(old.height-next.height)<1&&old.compact===next.compact?old:next);
   if(next)root.dataset.hudhudTransportOrbitVisible="true";else{delete root.dataset.hudhudTransportOrbitVisible;stop();drag.current=null}
  };
  const scheduleMeasure=()=>{if(!pending)pending=requestAnimationFrame(()=>{pending=0;measure()})};
  const observer=new ResizeObserver(scheduleMeasure);observer.observe(root);observer.observe(pane);
  const relevant=(node:Node)=>node instanceof Element&&(node.matches(obstacles)||Boolean(node.querySelector(obstacles)));
  const mutation=new MutationObserver(records=>{
   if(records.some(record=>record.type==="attributes"?(record.target instanceof Element&&(record.target.matches(obstacles)||record.target.matches(".hhLightKeyboard")||Boolean(record.target.querySelector(obstacles)))):Array.from(record.addedNodes).some(relevant)||Array.from(record.removedNodes).some(relevant)))scheduleMeasure();
  });
  mutation.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:["data-visible","hidden","inert","aria-hidden"]});
  measure();
  root.addEventListener("focusin",measure);root.addEventListener("focusout",scheduleMeasure);
  window.addEventListener("scroll",scheduleMeasure,true);window.addEventListener("resize",scheduleMeasure);
  window.visualViewport?.addEventListener("resize",scheduleMeasure);window.visualViewport?.addEventListener("scroll",scheduleMeasure);
  const timer=window.setInterval(()=>{if(!document.hidden)scheduleMeasure()},250);
  return()=>{observer.disconnect();mutation.disconnect();clearInterval(timer);if(pending)cancelAnimationFrame(pending);
   root.removeEventListener("focusin",measure);root.removeEventListener("focusout",scheduleMeasure);
   window.removeEventListener("scroll",scheduleMeasure,true);window.removeEventListener("resize",scheduleMeasure);
   window.visualViewport?.removeEventListener("resize",scheduleMeasure);window.visualViewport?.removeEventListener("scroll",scheduleMeasure);delete root.dataset.hudhudTransportOrbitVisible};
 },[host]);
 useEffect(()=>{
  if(!player){setClock(null);return}
  const sample=()=>{if(!document.hidden)setClock(player.snapshot())};
  sample();const timer=window.setInterval(sample,200);return()=>clearInterval(timer);
 },[player]);
 useEffect(()=>{
  const key=(event:KeyboardEvent)=>{if(event.key==="Escape"&&!event.defaultPrevented&&!event.isComposing&&surface.current&&!editing(host.current)){event.preventDefault();event.stopPropagation();close()}};
  window.addEventListener("keydown",key);return()=>{window.removeEventListener("keydown",key);stop()};
 },[]);
 const seekable=presentationOrbitSeek(clock,0)!==null;
 const isPlaying=player?!!clock?.playing:playing;
 const seek=(offset:number)=>{if(!player)return;const value=presentationOrbitSeek(player.snapshot(),offset);if(value!==null)player.seek(value)};
 const toggle=()=>{
  if(player){const now=player.snapshot();if(now.ready===false)return;if(now.playing)player.pause();else if(speakerOn&&player.playWithSound)player.playWithSound();else player.play();return}
  if(playing||paused)togglePause?.();else if(sceneCount)playFrom?.(Math.max(0,sceneIndex),true);
 };
 const restart=()=>{if(sceneCount&&playFrom){playFrom(0,true);return}if(player){const current=player.snapshot();if(presentationOrbitSeek(current,0)!==null)player.seek(0)}};
 const actions:{id:ActionId;label:string;disabled:boolean;run:()=>void}[]=[
  {id:"previous",label:"Previous scene",disabled:!select||sceneIndex<=0,run:()=>select?.(sceneIndex-1)},
  {id:"rewind",label:seekable?"Rewind 10 seconds":"Rewind (seekable media only)",disabled:!seekable,run:()=>seek(-10)},
  {id:"play",label:isPlaying?"Pause presentation":"Play presentation",disabled:player?!clock||clock.ready===false:!(playing||paused?togglePause:sceneCount&&playFrom),run:toggle},
  {id:"forward",label:seekable?"Fast-forward 10 seconds":"Fast-forward (seekable media only)",disabled:!seekable,run:()=>seek(10)},
  {id:"next",label:"Next scene",disabled:!select||sceneIndex<0||sceneIndex>=sceneCount-1,run:()=>select?.(sceneIndex+1)},
  {id:"restart",label:"Restart presentation",disabled:!(sceneCount&&playFrom)&&!seekable,run:restart},
  {id:"close",label:"Close presentation controls",disabled:false,run:close}
 ];
 function bearing(e:ReactPointerEvent<HTMLDivElement>){
  const b=surface.current?.getBoundingClientRect();if(!b)return null;
  const x=e.clientX-b.left-b.width/2,y=(e.clientY-b.top-b.height/2)/.68;
  return Math.hypot(x,y)<12?null:Math.atan2(x,y)*180/Math.PI;
 }
 function down(e:ReactPointerEvent<HTMLDivElement>){
  if(layout?.compact)return;
  if(!e.isPrimary||e.button!==0||drag.current)return;
  const a=bearing(e);if(a===null)return;
  e.stopPropagation();stop();drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,angle:a,time:e.timeStamp,speed:0,moved:false};
 }
 function move(e:ReactPointerEvent<HTMLDivElement>){
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<8)return;
  if(!d.moved){d.moved=true;e.currentTarget.setPointerCapture(e.pointerId)}
  e.preventDefault();e.stopPropagation();const a=bearing(e);if(a===null)return;
  const delta=presentationOrbitDelta(d.angle,a),dt=Math.max(8,e.timeStamp-d.time);
  d.speed=Math.max(-1.2,Math.min(1.2,delta/dt));d.angle=a;d.time=e.timeStamp;paint(angle.current+delta);
 }
 function finish(e:ReactPointerEvent<HTMLDivElement>){
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  drag.current=null;
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  if(!d.moved)return;
  e.stopPropagation();suppress.current=performance.now()+300;
  if(e.type!=="pointerup"||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const from=angle.current,delta=Math.max(-150,Math.min(150,d.speed*125)),start=performance.now();
  const tick=(now:number)=>{const t=Math.min(1,(now-start)/300);paint(from+delta*(1-Math.pow(1-t,3)));if(t<1)frame.current=requestAnimationFrame(tick);else frame.current=0};
  frame.current=requestAnimationFrame(tick);
 }
 if(!layout)return null;
 const size=layout.radius*2+52;
 return <div ref={surface} className="hhPresentationOrbit" data-compact={layout.compact?"true":"false"} role="group" aria-label="HudHud presentation controls"
  style={{left:layout.x,top:layout.y,width:layout.compact?layout.width:size,height:layout.compact?48:layout.radius*1.36+52,
   "--orbit-angle":rotation+"deg"} as CSSProperties}
  onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
  onClickCapture={event=>{if(performance.now()<suppress.current){event.preventDefault();event.stopPropagation()}}}
  onKeyDown={event=>{event.stopPropagation();if(event.key==="Escape"){event.preventDefault();close()}
   else if(!layout.compact&&(event.key==="ArrowLeft"||event.key==="ArrowRight")){event.preventDefault();stop();paint(angle.current+(event.key==="ArrowLeft"?-30:30))}}}>
  {!layout.compact&&<><span className="hhPresentationOrbitDock" data-hudhud-transport-dock="true" aria-hidden="true"/>
   <svg className="hhPresentationOrbitSpinGrip" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="50" cy="50" rx="41" ry="38" fill="none" stroke="transparent" strokeWidth="12"/></svg><span className="hhPresentationOrbitRim" aria-hidden="true"/><span className="hhPresentationOrbitRim hhPresentationOrbitRimInner" aria-hidden="true"/>
   <span className="hhPresentationOrbitRim hhPresentationOrbitRimTilt" aria-hidden="true"/></>}
  {actions.map((a,index)=>{
   const p=presentationOrbitPoint(index,actions.length,rotation,layout.radius);
   return <button key={a.id} type="button" disabled={a.disabled} aria-label={a.label} title={a.label}
    data-orbit-action={a.id} onClick={event=>{event.stopPropagation();a.run()}}
    style={layout.compact?undefined:{transform:"translate(-50%,-50%) translate3d("+p.x+"px,"+p.y+"px,0) scale("+p.scale+")",opacity:p.opacity,zIndex:p.zIndex}}>
    <OrbitIcon id={a.id} playing={isPlaying}/><span className="hhPresentationOrbitSr">{a.label}</span>
   </button>;
  })}
 </div>;
}
