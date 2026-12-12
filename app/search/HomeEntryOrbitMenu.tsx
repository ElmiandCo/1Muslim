"use client";
import {useRef,type PointerEvent,type CSSProperties} from "react";
import {ENTRY_TOPICS,entryTopicStep,type EntryTopic} from "../lib/hudhud-entry-launch";
export default function HomeEntryOrbitMenu({selected,onSelect}:{selected:EntryTopic;onSelect:(id:EntryTopic)=>void}){
 const active=Math.max(0,ENTRY_TOPICS.findIndex(x=>x.id===selected));
 const menu=useRef<HTMLDivElement>(null);
 const drag=useRef<{pointer:number;angle:number;remainder:number;index:number}|null>(null);
 const angle=(e:PointerEvent<SVGSVGElement>)=>{
  const b=menu.current?.getBoundingClientRect();
  return b?Math.atan2(e.clientY-b.top-b.height/2,e.clientX-b.left-b.width/2)*180/Math.PI:0;
 };
 const stop=(e:PointerEvent<SVGSVGElement>)=>{if(drag.current?.pointer===e.pointerId)drag.current=null};
 return <div ref={menu} className="hhEntryOrbitMenu" aria-label="Rotate to choose an entrance destination"
  onWheel={e=>{if(Math.abs(e.deltaY)+Math.abs(e.deltaX)>12)onSelect(ENTRY_TOPICS[entryTopicStep(active,(e.deltaX||e.deltaY)>0?1:-1)].id)}}>
  <svg className="hhEntryOrbitGesture" viewBox="0 0 400 400" aria-hidden="true"
   onPointerDown={e=>{if(e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);drag.current={pointer:e.pointerId,angle:angle(e),remainder:0,index:active}}}
   onPointerMove={e=>{const d=drag.current;if(!d||d.pointer!==e.pointerId)return;const a=angle(e);
    d.remainder+=((a-d.angle+540)%360)-180;d.angle=a;
    if(Math.abs(d.remainder)>=32){const step=d.remainder>0?1:-1;d.remainder-=step*32;d.index=entryTopicStep(d.index,step);onSelect(ENTRY_TOPICS[d.index].id)}
   }}
   onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
   <circle cx="200" cy="200" r="190" fill="none" stroke="transparent" strokeWidth="24"/>
  </svg>
  <div className="hhEntryOrbitItems" role="group" aria-label="Entrance destinations">
   {ENTRY_TOPICS.map((item,index)=>{
    const a=(index-active)*Math.PI/4-Math.PI/2;
    return <button type="button" key={item.id} data-selected={selected===item.id}
     aria-pressed={selected===item.id} aria-label={"Select "+item.label} title={item.label}
     style={{"--orbit-x":(50+47*Math.cos(a))+"%","--orbit-y":(50+47*Math.sin(a))+"%"} as CSSProperties}
     onClick={()=>onSelect(item.id)}
     onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();const next=ENTRY_TOPICS[entryTopicStep(active,e.key==="ArrowRight"?1:-1)];onSelect(next.id)}}}>
     <span aria-hidden="true">{item.icon}</span>
    </button>
   })}
  </div>
 </div>;
}
