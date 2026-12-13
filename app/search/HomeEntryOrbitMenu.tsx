"use client";
import {useEffect,useRef,useState,type PointerEvent,type CSSProperties} from "react";
import {ENTRY_TOPICS,ENTRY_ORBIT_STEP,entryTopicStep,entryOrbitPoint,entryOrbitDelta,entrySpinStep,entryGateSettleAngle,type EntryTopic} from "../lib/hudhud-entry-launch";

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
  </>:id==="space"?<>
   <circle cx="12" cy="12" r="6.7" fill="var(--orbit-icon-fill)"/>
   <ellipse cx="12" cy="12" rx="11" ry="3.5" transform="rotate(-32 12 12)"/>
   <path d="M18.7 3.8v3.6M16.9 5.6h3.6"/>
  </>:null}
 </svg>;
}
type Motion={start:number;rotation:number;steps:number;phase:"drag"|"settle"};
type Drag={pointer:number;angle:number;rotation:number;steps:number;start:number;x:number;y:number;moved:boolean};

/** A single RAF owner for a continuously rotating mechanical gate. The parent
 * only commits a destination when the wheel settles, not while crossing one.
 * Therefore a fly-by cannot start a commercial or request device permissions. */
export default function HomeEntryOrbitMenu({selected,onSelect,onSpinStart,onSpinEnd,captured=false,focused=false}:{selected:EntryTopic;onSelect:(id:EntryTopic)=>void;onSpinStart?:()=>void;onSpinEnd?:()=>void;captured?:boolean;focused?:boolean}){
 const active=Math.max(0,ENTRY_TOPICS.findIndex(x=>x.id===selected));
 const menu=useRef<HTMLDivElement>(null),drag=useRef<Drag|null>(null);
 const [motion,setMotion]=useState<Motion|null>(null);
 const moving=useRef(false),frame=useRef(0);
 const suppressClickUntil=useRef(0),wheelAt=useRef(0);
 const selectRef=useRef(onSelect);selectRef.current=onSelect;
 const startRef=useRef(onSpinStart);startRef.current=onSpinStart;
 const endRef=useRef(onSpinEnd);endRef.current=onSpinEnd;
 const cancelFrame=()=>{if(frame.current)cancelAnimationFrame(frame.current);frame.current=0};
 useEffect(()=>()=>{cancelFrame();drag.current=null;moving.current=false},[]);
 useEffect(()=>{
  if(!focused)return;
  cancelFrame();drag.current=null;
  if(moving.current)endRef.current?.();
  moving.current=false;setMotion(null);
 },[focused]);
 const angle=(e:PointerEvent<HTMLDivElement>)=>{
  const b=menu.current?.getBoundingClientRect();
  return b?Math.atan2(e.clientY-b.top-b.height/2,e.clientX-b.left-b.width/2)*180/Math.PI:0;
 };
 const settle=(start:number,from:number,steps:number,commit:boolean)=>{
  cancelFrame();moving.current=true;
  const target=steps*ENTRY_ORBIT_STEP;
  const duration=Math.min(540,Math.max(220,220+Math.abs(target-from)*1.35));
  const finish=()=>{
   frame.current=0;moving.current=false;setMotion(null);
   if(commit)selectRef.current(ENTRY_TOPICS[entryTopicStep(start,-steps)].id);
   endRef.current?.();
  };
  if(matchMedia("(prefers-reduced-motion: reduce)").matches||Math.abs(target-from)<.05){finish();return}
  const began=performance.now();
  const tick=(now:number)=>{
   const progress=Math.min(1,Math.max(0,(now-began)/duration));
   if(progress>=1){finish();return}
   setMotion({start,rotation:entryGateSettleAngle(from,target,progress),steps,phase:"settle"});
   frame.current=requestAnimationFrame(tick);
  };
  setMotion({start,rotation:from,steps,phase:"settle"});
  frame.current=requestAnimationFrame(tick);
 };
 const pick=(index:number)=>{
  if(focused||moving.current)return;
  if(index===active){selectRef.current(ENTRY_TOPICS[index].id);return}
  const delta=entryOrbitDelta(-active*ENTRY_ORBIT_STEP,-index*ENTRY_ORBIT_STEP);
  startRef.current?.();
  settle(active,0,Math.round(delta/ENTRY_ORBIT_STEP),true);
 };
 const start=(e:PointerEvent<HTMLDivElement>)=>{
  if(focused||moving.current||e.button!==0||!e.isPrimary)return;
  drag.current={pointer:e.pointerId,angle:angle(e),rotation:0,steps:0,start:active,x:e.clientX,y:e.clientY,moved:false};
 };
 const move=(e:PointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  const a=angle(e);
  d.rotation+=entryOrbitDelta(d.angle,a);d.angle=a;
  if(!d.moved){
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return;
   d.moved=true;moving.current=true;startRef.current?.();
   try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
  }
  if(e.cancelable)e.preventDefault();
  d.steps=entrySpinStep(d.start,d.steps,d.rotation);
  if(!frame.current)frame.current=requestAnimationFrame(()=>{
   frame.current=0;const current=drag.current;
   if(current?.moved)setMotion({start:current.start,rotation:current.rotation,steps:current.steps,phase:"drag"});
  });
 };
 const stop=(e:PointerEvent<HTMLDivElement>,commit:boolean)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  drag.current=null;
  if(!d.moved)return;
  suppressClickUntil.current=performance.now()+450;
  settle(d.start,d.rotation,commit?d.steps:0,commit);
 };
 const visualIndex=motion?entryTopicStep(motion.start,-motion.steps):active;
 const visualTopic=ENTRY_TOPICS[visualIndex].id;
 const offset=motion?motion.rotation-motion.steps*ENTRY_ORBIT_STEP:0;
 const rotation=motion?motion.rotation-motion.start*ENTRY_ORBIT_STEP:-active*ENTRY_ORBIT_STEP;
 return <div ref={menu} className="hhEntryOrbitMenu" aria-label="Rotate to choose an entrance destination"
  data-soft-lock={selected!=="kaaba"} data-spinning={!!motion} data-motion={motion?.phase||"idle"} data-focused={focused}
  onPointerDown={start} onPointerMove={move} onPointerUp={e=>stop(e,true)} onPointerCancel={e=>stop(e,false)} onLostPointerCapture={e=>stop(e,false)}
  onClickCapture={e=>{if(moving.current||performance.now()<suppressClickUntil.current){e.preventDefault();e.stopPropagation()}}}
  onWheel={e=>{
   if(focused||moving.current||Math.abs(e.deltaY)+Math.abs(e.deltaX)<12||performance.now()-wheelAt.current<160)return;
   wheelAt.current=performance.now();pick(entryTopicStep(active,(e.deltaX||e.deltaY)>0?1:-1));
  }}>
  <div className="hhEntryGateMechanism" aria-hidden="true">
   <div className="hhEntryGateMist"/>
   <div className="hhEntryGateRotor" style={{transform:"rotate("+rotation+"deg)"}}>
    <span className="hhEntryCarbonRim"/><span className="hhEntryGateTrack"/><span className="hhEntryGateSegments"/>
   </div>
   <span className="hhEntryGateLatch" data-kaaba={visualTopic==="kaaba"}/>
  </div>
  <svg className="hhEntryOrbitGesture" viewBox="0 0 400 400" aria-hidden="true">
   <circle cx="200" cy="200" r="163" fill="none" stroke="transparent" strokeWidth="100"/>
  </svg>
  {visualTopic!=="kaaba"&&<svg key={visualTopic} className="hhEntryFeatureLink" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
   <path d="M200 64 V158" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 5" strokeLinecap="round"/>
   <circle cx="200" cy="158" r="3" fill="currentColor"/>
  </svg>}
  <div className="hhEntryOrbitItems" role="group" aria-label="Entrance destinations">
   {ENTRY_TOPICS.map((item,index)=>{
    const hidden=focused&&item.id!=="kaaba";
    const point=entryOrbitPoint(index,visualIndex,visualTopic,offset);
    const pos=hidden?{x:50,y:50}:point;
    const vector={x:(point.x-50)*.13,y:(point.y-50)*.13};
    return <button type="button" key={item.id} data-topic={item.id} data-selected={visualTopic===item.id} data-captured={item.id==="kaaba"&&captured}
     aria-pressed={selected===item.id} aria-label={item.id==="commercial"?"Select One Muslim commercial":"Select "+item.label} title={item.id==="commercial"?"One Muslim commercial":item.label}
     data-collapsed={hidden} disabled={hidden} tabIndex={hidden?-1:0} aria-hidden={hidden||undefined}
     style={{"--orbit-x":pos.x+"%","--orbit-y":pos.y+"%","--float-x":vector.x+"px","--float-y":vector.y+"px","--float-time":(3.4+(index%5)*.67)+"s","--float-delay":(-index*.43)+"s"} as CSSProperties}
     onClick={()=>pick(index)}
     onKeyDown={e=>{if(!focused&&(e.key==="ArrowLeft"||e.key==="ArrowRight")){e.preventDefault();const next=entryTopicStep(active,e.key==="ArrowRight"?1:-1);pick(next);menu.current?.querySelector<HTMLButtonElement>('[data-topic="'+ENTRY_TOPICS[next].id+'"]')?.focus({preventScroll:true})}}}>
     <span className="hhEntryOrbitIcon"><EntryDestinationIcon id={item.id}/></span>
     <span className="hhEntryOrbitLabel">{item.label}</span>
    </button>
   })}
  </div>
 </div>;
}
