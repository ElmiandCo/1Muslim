"use client";
import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent,type CSSProperties} from "react";
import HomeEntrySphere from "./HomeEntrySphere";
import {ENTRY_ORBIT_TOPICS as ENTRY_TOPICS,ENTRY_ORBIT_STEP,entryTopicStep,entryOrbitPoint,entryOrbitDelta,entrySpinStep,entryGateSettleAngle,type EntryTopic} from "../lib/hudhud-entry-launch";

/** Consistent, recognizable vector icons. No external font or emoji glyph dependency. */
export function EntryDestinationIcon({id}:{id:EntryTopic}){
 return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
  {id==="kaaba"?<>
   <path d="m3 6 9-3 9 3-9 3Z" fill="#323345" stroke="#323345"/>
   <path d="M3 6v13l9 3V9Z" fill="#202231" stroke="#202231"/>
   <path d="M12 9v13l9-3V6Z" fill="#10131d" stroke="#10131d"/>
   <path d="m3.7 10 8.3 2.8 8.3-2.8" stroke="#d8b56d" strokeWidth="2.4"/>
  </>:id==="quran"?<>
   <path d="M12 5.5c-3-2.5-6.5-2.5-10-1v14.2c3.5-1.4 7-1.4 10 1 3-2.4 6.5-2.4 10-1V4.5c-3.5-1.5-7-1.5-10 1Z" fill="var(--orbit-icon-fill)" />
   <path d="M12 5.5v14.2M5 8.6c1.5-.3 3-.1 4.2.6m-4.2 3c1.5-.3 3-.1 4.2.6M15 9.2c1.2-.7 2.7-.9 4.2-.6M15 12.8c1.2-.7 2.7-.9 4.2-.6"/>
  </>:id==="prayer"?<>
   <circle cx="12" cy="12" r="9.4" fill="var(--orbit-icon-fill)"/>
   <path d="M12 6.5v5.7l4.1 2.4M12 2.6v1.5M21.4 12h-1.5M12 21.4v-1.5M2.6 12h1.5"/>
  </>:id==="deepwatch"?<>
   <rect x="2.5" y="4.5" width="19" height="15" rx="3.5" fill="var(--orbit-icon-fill)"/>
   <path d="m10 8.7 6 3.3-6 3.3Z" fill="currentColor" strokeWidth="1"/>
  </>:id==="search"?<>
   <circle cx="10.7" cy="10.7" r="6.7" fill="var(--orbit-icon-fill)"/>
   <path d="m15.7 15.7 4.8 4.8"/>
  </>:id==="messenger"?<>
   <path d="M3 11.5a8.8 8.8 0 0 1 9-8.5c5 0 9 3.7 9 8.5S17 20 12 20c-1.2 0-2.4-.2-3.5-.6L4 21l1.3-4.5A8.1 8.1 0 0 1 3 11.5Z" fill="var(--orbit-icon-fill)"/>
   <path d="M8 11.5h8M8 14.7h5"/>
  </>:id==="shop"?<>
   <path d="M5 7.5h14l1.8 12.8H3.2L5 7.5Z" fill="var(--orbit-icon-fill)"/>
   <path d="M8.5 9V6a3.5 3.5 0 1 1 7 0v3"/>
  </>:id==="nature"?<>
   <path d="M2 19 8.5 7l4.5 7 3.5-5 5.5 10H2Z" strokeWidth="1.7"/>
   <path d="m6.2 11.2 2.3 1.6 2.2-1.6M15.5 5.7a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 0 0-4.4 0Z"/>
  </>:id==="commercial"?<>
   <path d="M3 5h18v14H3zM3 9h18M7 5l3 4m4-4 3 4" strokeWidth="1.5"/>
   <path d="m10 12 5 2.5-5 2.5z" fill="currentColor" stroke="none"/>
  </>:id==="news"?<>
   <rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h5v5H7zM15 8h3m-3 4h3M7 16h11"/>
  </>:id==="games"?<>
   <path d="M7 7h10c2.1 0 3.4 1.5 4 4l1 4c.5 2-1.5 3.4-3.3 2L16 15H8l-2.7 2c-1.8 1.4-3.8 0-3.3-2l1-4c.6-2.5 1.9-4 4-4Z" fill="var(--orbit-icon-fill)"/><path d="M5.5 11.5h5m-2.5-2.5v5"/><circle cx="16.5" cy="10.5" r=".8" fill="currentColor"/><circle cx="19" cy="13" r=".8" fill="currentColor"/>
  </>:id==="space"?<>
   <circle cx="12" cy="12" r="6.7" fill="var(--orbit-icon-fill)"/>
   <ellipse cx="12" cy="12" rx="11" ry="3.5" transform="rotate(-32 12 12)"/>
   <path d="M18.7 3.8v3.6M16.9 5.6h3.6"/>
  </>:null}
 </svg>;
}
type Motion={start:number;rotation:number;steps:number;phase:"drag"|"settle"};
type Drag={pointer:number;angle:number;rotation:number;steps:number;start:number;x:number;y:number;moved:boolean};
type Center={x:number;y:number;size:number};
const centerOf=(node:HTMLElement):Center=>{const b=node.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2,size:b.width}};
/** The carbon ring and icon transforms share one frame clock. No React
 * render or left/top layout on each finger movement. */
function DirectionEntryOrbitMenu({selected,onSelect,onSpinStart,onSpinEnd,captured=false,focused=false}:{selected:EntryTopic;onSelect:(id:EntryTopic)=>void;onSpinStart?:()=>void;onSpinEnd?:()=>void;captured?:boolean;focused?:boolean}){
 const active=Math.max(0,ENTRY_TOPICS.findIndex(x=>x.id===selected));
 const menu=useRef<HTMLDivElement>(null),rotor=useRef<HTMLDivElement>(null),latch=useRef<HTMLSpanElement>(null);
 const buttons=useRef<(HTMLButtonElement|null)[]>([]);
 const drag=useRef<Drag|null>(null),motion=useRef<Motion|null>(null),center=useRef<Center|null>(null);
 const [spinning,setSpinning]=useState(false);
 const moving=useRef(false),frame=useRef(0),suppressClickUntil=useRef(0),wheelAt=useRef(0);
 const selectRef=useRef(onSelect);selectRef.current=onSelect;
 const startRef=useRef(onSpinStart);startRef.current=onSpinStart;
 const endRef=useRef(onSpinEnd);endRef.current=onSpinEnd;
 const cancelFrame=()=>{if(frame.current)cancelAnimationFrame(frame.current);frame.current=0};
 const clearPaint=()=>{
  for(const button of buttons.current){button?.style.removeProperty("--orbit-live-x");button?.style.removeProperty("--orbit-live-y")}
  rotor.current?.style.removeProperty("--orbit-live-angle");
  if(menu.current)menu.current.dataset.motion="idle";
 };
 const paint=(m:Motion)=>{
  const visualIndex=entryTopicStep(m.start,-m.steps);
  const visualTopic=ENTRY_TOPICS[visualIndex].id;
  const offset=m.rotation-m.steps*ENTRY_ORBIT_STEP;
  const size=center.current?.size||0;
  if(!size)return;
  rotor.current?.style.setProperty("--orbit-live-angle",(m.rotation-m.start*ENTRY_ORBIT_STEP)+"deg");
  if(latch.current)latch.current.dataset.kaaba=String(visualTopic==="kaaba");
  for(let index=0;index<ENTRY_TOPICS.length;index++){
   const node=buttons.current[index];if(!node)continue;
   const p=entryOrbitPoint(index,visualIndex,visualTopic,offset);
   node.style.setProperty("--orbit-live-x",((p.x-50)*size/100).toFixed(3)+"px");
   node.style.setProperty("--orbit-live-y",((p.y-50)*size/100).toFixed(3)+"px");
   const next=String(index===visualIndex);if(node.dataset.selected!==next)node.dataset.selected=next;
  }
 };
 const beginMotion=(m:Motion)=>{
  motion.current=m;moving.current=true;
  if(menu.current){menu.current.dataset.spinning="true";menu.current.dataset.motion=m.phase}
  setSpinning(true);
 };
 useLayoutEffect(()=>{
  if(spinning||moving.current)return;
  clearPaint();
  for(let i=0;i<buttons.current.length;i++){const node=buttons.current[i];if(node)node.dataset.selected=String(i===active)}
  if(latch.current)latch.current.dataset.kaaba=String(selected==="kaaba");
 },[active,selected,spinning,focused]);
 useEffect(()=>()=>{cancelFrame();drag.current=null;motion.current=null;moving.current=false},[]);
 useEffect(()=>{
  if(!focused)return;
  cancelFrame();drag.current=null;motion.current=null;
  if(moving.current)endRef.current?.();
  moving.current=false;setSpinning(false);clearPaint();
 },[focused]);
 const angleAt=(x:number,y:number)=>{
  const b=center.current;if(!b)return null;
  const dx=x-b.x,dy=y-b.y;
  // The center has no useful angular coordinate; crossing it must not flip
  // the ring by 180 degrees. Resume from the next valid radial sample.
  if(Math.hypot(dx,dy)<b.size*.12)return null;
  return Math.atan2(dy,dx)*180/Math.PI;
 };
 const settle=(start:number,from:number,steps:number,commit:boolean)=>{
  cancelFrame();beginMotion({start,rotation:from,steps,phase:"settle"});
  const target=steps*ENTRY_ORBIT_STEP;
  const duration=Math.min(380,Math.max(140,140+Math.abs(target-from)*1.25));
  const finish=()=>{
   paint({start,rotation:target,steps,phase:"settle"});
   frame.current=0;motion.current=null;moving.current=false;
   if(commit)selectRef.current(ENTRY_TOPICS[entryTopicStep(start,-steps)].id);
   endRef.current?.();setSpinning(false);
  };
  if(matchMedia("(prefers-reduced-motion: reduce)").matches||Math.abs(target-from)<.05){finish();return}
  const began=performance.now();
  const tick=(now:number)=>{
   const progress=Math.min(1,Math.max(0,(now-began)/duration));
   if(progress>=1){finish();return}
   const m:Motion={start,rotation:entryGateSettleAngle(from,target,progress),steps,phase:"settle"};
   motion.current=m;paint(m);frame.current=requestAnimationFrame(tick);
  };
  paint({start,rotation:from,steps,phase:"settle"});frame.current=requestAnimationFrame(tick);
 };
 const pick=(index:number)=>{
  if(focused||moving.current||!menu.current)return;
  if(index===active){selectRef.current(ENTRY_TOPICS[index].id);return}
  center.current=centerOf(menu.current);
  const delta=entryOrbitDelta(-active*ENTRY_ORBIT_STEP,-index*ENTRY_ORBIT_STEP);
  startRef.current?.();
  settle(active,0,Math.round(delta/ENTRY_ORBIT_STEP),true);
 };
 const start=(e:PointerEvent<HTMLDivElement>)=>{
  if(focused||e.button!==0||!e.isPrimary||!menu.current)return;
  center.current=centerOf(menu.current);
  const a=angleAt(e.clientX,e.clientY);if(a===null)return;
  // A finger can catch the moving gate at its current visual angle, instead
  // of being rejected until a previous snap has completed.
  const caught=moving.current&&motion.current?.phase==="settle"?motion.current:null;
  if(moving.current&&!caught)return;
  if(caught)cancelFrame();
  drag.current={pointer:e.pointerId,angle:a,rotation:caught?.rotation||0,steps:caught?.steps||0,start:caught?.start??active,x:e.clientX,y:e.clientY,moved:!!caught};
  // Capture on the original target, preserving the ordinary tap/click.
  try{(e.target as Element).setPointerCapture(e.pointerId)}catch{}
  if(caught){
   beginMotion({...caught,phase:"drag"});
   try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
  }
 };
 const move=(e:PointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  const raw=e.nativeEvent;
  const samples=typeof raw.getCoalescedEvents==="function"?raw.getCoalescedEvents():[];
  for(const sample of samples.length?samples:[raw]){
   const a=angleAt(sample.clientX,sample.clientY);
   if(a===null){d.angle=NaN;continue}
   if(Number.isFinite(d.angle))d.rotation+=entryOrbitDelta(d.angle,a);
   d.angle=a;
  }
  if(!d.moved){
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<3)return;
   d.moved=true;startRef.current?.();
   beginMotion({start:d.start,rotation:d.rotation,steps:d.steps,phase:"drag"});
   try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
  }
  if(e.cancelable)e.preventDefault();
  d.steps=entrySpinStep(d.start,d.steps,d.rotation);
  motion.current={start:d.start,rotation:d.rotation,steps:d.steps,phase:"drag"};
  if(!frame.current)frame.current=requestAnimationFrame(()=>{
   frame.current=0;const current=motion.current;
   if(current?.phase==="drag")paint(current);
  });
 };
 const stop=(e:PointerEvent<HTMLDivElement>,commit:boolean)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  drag.current=null;
  if(!d.moved)return;
  suppressClickUntil.current=performance.now()+350;
  settle(d.start,d.rotation,commit?d.steps:0,commit);
 };
 return <div ref={menu} className="hhEntryOrbitMenu" aria-label="Rotate to choose an entrance destination"
  data-soft-lock={selected!=="kaaba"} data-spinning={spinning} data-focused={focused}
  onPointerDown={start} onPointerMove={move} onPointerUp={e=>stop(e,true)} onPointerCancel={e=>stop(e,false)}
  onLostPointerCapture={e=>{if(e.target===e.currentTarget)stop(e,false)}}
  onClickCapture={e=>{if(e.detail>0&&(moving.current||performance.now()<suppressClickUntil.current)){e.preventDefault();e.stopPropagation()}}}
  onWheel={e=>{
   if(focused||moving.current||Math.abs(e.deltaY)+Math.abs(e.deltaX)<12||performance.now()-wheelAt.current<160)return;
   wheelAt.current=performance.now();pick(entryTopicStep(active,(e.deltaX||e.deltaY)>0?1:-1));
  }}>
  <div className="hhEntryGateMechanism" aria-hidden="true">
   <div className="hhEntryGateMist"/>
   <div ref={rotor} className="hhEntryGateRotor" style={{"--orbit-rest-angle":(-active*ENTRY_ORBIT_STEP)+"deg"} as CSSProperties}>
    <span className="hhEntryCarbonRim"/><span className="hhEntryGateTrack"/><span className="hhEntryGateSegments"/>
   </div>
   {[{angle:12,seconds:29,radius:0},{angle:91,seconds:47,radius:2},{angle:204,seconds:63,radius:5},{angle:287,seconds:37,radius:1}].map(s=><span key={s.angle} className="hhEntrySatellite" style={{"--sat-angle":s.angle+"deg","--sat-duration":s.seconds+"s","--sat-inset":s.radius+"%"} as CSSProperties}><i/></span>)}
   <span ref={latch} className="hhEntryGateLatch" data-kaaba={selected==="kaaba"}/>
  </div>
  <svg className="hhEntryOrbitGesture" viewBox="0 0 400 400" aria-hidden="true">
   <circle cx="200" cy="200" r="163" fill="none" stroke="transparent" strokeWidth="100"/>
  </svg>
  {selected!=="kaaba"&&<svg key={selected} className="hhEntryFeatureLink" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
   <path d="M200 64 V158" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 5" strokeLinecap="round"/>
   <circle cx="200" cy="158" r="3" fill="currentColor"/>
  </svg>}
  <div className="hhEntryOrbitItems" role="group" aria-label="Entrance destinations">
   {ENTRY_TOPICS.map((item,index)=>{
    const hidden=focused&&item.id!=="kaaba";
    const point=entryOrbitPoint(index,active,selected);
    const pos=hidden?{x:50,y:50}:point;
    const vector={x:(point.x-50)*.13,y:(point.y-50)*.13};
    return <button ref={node=>{buttons.current[index]=node}} type="button" key={item.id} data-topic={item.id} data-selected={selected===item.id} data-captured={item.id==="kaaba"&&captured}
     aria-pressed={selected===item.id} aria-label={"Select "+item.label} title={item.label}
     data-collapsed={hidden} disabled={hidden} tabIndex={hidden?-1:0} aria-hidden={hidden||undefined}
     style={{"--orbit-x":pos.x+"%","--orbit-y":pos.y+"%","--orbit-rest-x":(pos.x-50)+"cqw","--orbit-rest-y":(pos.y-50)+"cqw","--float-x":vector.x+"px","--float-y":vector.y+"px","--float-time":(2.9+(index%5)*.51)+"s","--float-delay":(-index*.43)+"s","--exit-x":((point.x<50?-1:1)*(90+(index%3)*9))+"vw","--exit-y":Math.round((point.y-50)*.82)+"vh","--exit-bend":Math.round((point.y-50)*.25)+"vh","--exit-time":(0.84+(index%4)*.11)+"s"} as CSSProperties}
     onClick={()=>pick(index)}
     onKeyDown={e=>{if(!focused&&(e.key==="ArrowLeft"||e.key==="ArrowRight")){e.preventDefault();const next=entryTopicStep(active,e.key==="ArrowRight"?1:-1);pick(next);menu.current?.querySelector<HTMLButtonElement>('[data-topic="'+ENTRY_TOPICS[next].id+'"]')?.focus({preventScroll:true})}}}>
     <span className="hhEntryOrbitIcon"><EntryDestinationIcon id={item.id}/></span>
     <span className="hhEntryOrbitLabel">{item.label}</span>
    </button>
   })}
  </div>
 </div>;
}

/** Preserve the dedicated Qibla sensor view while normal entrance navigation
 * uses independent 3D axes. Globe rotation never fabricates a compass bearing. */
export default function HomeEntryOrbitMenu(props:Parameters<typeof DirectionEntryOrbitMenu>[0]&{loaded?:boolean}){
 return props.focused?<DirectionEntryOrbitMenu {...props}/>:<HomeEntrySphere selected={props.selected} loaded={props.loaded} onSelect={props.onSelect} onSpinStart={props.onSpinStart} onSpinEnd={props.onSpinEnd} Icon={EntryDestinationIcon}/>;
}
