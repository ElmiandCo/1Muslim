"use client";
import {useRef,useState,type PointerEvent,type CSSProperties} from "react";
import {ENTRY_TOPICS,ENTRY_ORBIT_STEP,entryTopicStep,entryOrbitPoint,entryOrbitDelta,entrySpinStep,type EntryTopic} from "../lib/hudhud-entry-launch";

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
export default function HomeEntryOrbitMenu({selected,onSelect,captured=false,focused=false}:{selected:EntryTopic;onSelect:(id:EntryTopic)=>void;captured?:boolean;focused?:boolean}){
 const active=Math.max(0,ENTRY_TOPICS.findIndex(x=>x.id===selected));
 const menu=useRef<HTMLDivElement>(null);
 const drag=useRef<{pointer:number;angle:number;rotation:number;steps:number;start:number;x:number;y:number;moved:boolean}|null>(null);
 const [motion,setMotion]=useState({offset:0,dragging:false});
 const suppressClickUntil=useRef(0),wheelAt=useRef(0);
 const angle=(e:PointerEvent<HTMLDivElement>)=>{
  const b=menu.current?.getBoundingClientRect();
  return b?Math.atan2(e.clientY-b.top-b.height/2,e.clientX-b.left-b.width/2)*180/Math.PI:0;
 };
 const start=(e:PointerEvent<HTMLDivElement>)=>{
  if(focused||e.button!==0||!e.isPrimary)return;
  drag.current={pointer:e.pointerId,angle:angle(e),rotation:0,steps:0,start:active,x:e.clientX,y:e.clientY,moved:false};
 };
 const move=(e:PointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  const a=angle(e);
  d.rotation+=entryOrbitDelta(d.angle,a);d.angle=a;
  if(!d.moved){
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return;
   d.moved=true;
   try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
  }
  if(e.cancelable)e.preventDefault();
  const steps=entrySpinStep(d.start,d.steps,d.rotation);
  if(steps!==d.steps){d.steps=steps;onSelect(ENTRY_TOPICS[entryTopicStep(d.start,-steps)].id)}
  setMotion({offset:d.rotation-d.steps*ENTRY_ORBIT_STEP,dragging:true});
 };
 const stop=(e:PointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  drag.current=null;
  if(d.moved)suppressClickUntil.current=performance.now()+450;
  setMotion({offset:0,dragging:false});
 };
 return <div ref={menu} className="hhEntryOrbitMenu" aria-label="Rotate to choose an entrance destination"
  data-soft-lock={selected!=="kaaba"} data-spinning={motion.dragging} data-focused={focused}
  onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
  onClickCapture={e=>{if(performance.now()<suppressClickUntil.current){e.preventDefault();e.stopPropagation()}}}
  onWheel={e=>{
   if(focused||Math.abs(e.deltaY)+Math.abs(e.deltaX)<12||performance.now()-wheelAt.current<160)return;
   wheelAt.current=performance.now();onSelect(ENTRY_TOPICS[entryTopicStep(active,(e.deltaX||e.deltaY)>0?1:-1)].id);
  }}>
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
    const point=entryOrbitPoint(index,active,selected,motion.offset);
    const pos=hidden?{x:50,y:50}:point;
    const vector={x:(point.x-50)*.13,y:(point.y-50)*.13};
    return <button type="button" key={item.id} data-topic={item.id} data-selected={selected===item.id} data-captured={item.id==="kaaba"&&captured}
     aria-pressed={selected===item.id} aria-label={item.id==="commercial"?"Select One Muslim commercial":"Select "+item.label} title={item.id==="commercial"?"One Muslim commercial":item.label}
     data-collapsed={hidden} disabled={hidden} tabIndex={hidden?-1:0} aria-hidden={hidden||undefined}
     style={{"--orbit-x":pos.x+"%","--orbit-y":pos.y+"%","--float-x":vector.x+"px","--float-y":vector.y+"px","--float-time":(3.4+(index%5)*.67)+"s","--float-delay":(-index*.43)+"s"} as CSSProperties}
     onClick={()=>onSelect(item.id)}
     onKeyDown={e=>{if(!focused&&(e.key==="ArrowLeft"||e.key==="ArrowRight")){e.preventDefault();const next=ENTRY_TOPICS[entryTopicStep(active,e.key==="ArrowRight"?1:-1)];onSelect(next.id);menu.current?.querySelector<HTMLButtonElement>('[data-topic="'+next.id+'"]')?.focus({preventScroll:true})}}}>
     <span className="hhEntryOrbitIcon"><EntryDestinationIcon id={item.id}/></span>
     <span className="hhEntryOrbitLabel">{item.label}</span>
    </button>
   })}
  </div>
 </div>;
}
