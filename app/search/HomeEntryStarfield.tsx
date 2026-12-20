"use client";
import {useEffect,useRef,useState,type CSSProperties,type RefObject} from "react";
import {createPortal} from "react-dom";
import {ENTRY_STAR_LAYERS,entryStarOffset,entryStarPoints} from "../lib/hudhud-entry-stars";
import "./hudhud-entry-stars.css";

const layers=ENTRY_STAR_LAYERS.map(layer=>({...layer,points:entryStarPoints(layer.count,layer.seed,layer.minSize,layer.maxSize)}));

/** A decorative sibling in the existing entrance overlay, above the split
 * background but behind the photo, dial and controls. No shared shell edits. */
export default function HomeEntryStarfield({anchor}:{anchor:RefObject<HTMLDivElement|null>}){
 const [overlay,setOverlay]=useState<HTMLElement|null>(null);
 const field=useRef<HTMLDivElement>(null);
 useEffect(()=>{setOverlay(anchor.current?.closest<HTMLElement>(".hhEntryOverlay")??null)},[anchor]);
 useEffect(()=>{
  const node=field.current;if(!overlay||!node)return;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame=0,latest:{x:number;y:number}|null=null;
  const reset=()=>{
   if(frame)cancelAnimationFrame(frame);
   frame=0;latest=null;
   node.style.setProperty("--entry-star-x","0px");
   node.style.setProperty("--entry-star-y","0px");
  };
  const sample=(event:PointerEvent)=>{
   if(!event.isPrimary||reduced.matches||document.hidden||overlay.dataset.state!=="ready")return;
   latest={x:event.clientX,y:event.clientY};
   if(!frame)frame=requestAnimationFrame(()=>{
    frame=0;
    if(!latest||reduced.matches||document.hidden||overlay.dataset.state!=="ready"){reset();return}
    const box=overlay.getBoundingClientRect();
    const shift=entryStarOffset(latest.x,latest.y,box.left,box.top,box.width,box.height);
    node.style.setProperty("--entry-star-x",shift.x.toFixed(2)+"px");
    node.style.setProperty("--entry-star-y",shift.y.toFixed(2)+"px");
   });
  };
  const release=(event:PointerEvent)=>{if(event.pointerType!=="mouse")reset()};
  const visibility=()=>{if(document.hidden)reset()};
  // Observe the original event in capture without taking ownership of it.
  const passive={passive:true,capture:true};
  overlay.addEventListener("pointerdown",sample,passive);
  overlay.addEventListener("pointermove",sample,passive);
  overlay.addEventListener("pointerup",release,passive);
  overlay.addEventListener("pointercancel",reset,passive);
  overlay.addEventListener("pointerleave",reset);
  window.addEventListener("blur",reset);
  document.addEventListener("visibilitychange",visibility);
  reduced.addEventListener("change",reset);
  return ()=>{
   reset();
   overlay.removeEventListener("pointerdown",sample,true);
   overlay.removeEventListener("pointermove",sample,true);
   overlay.removeEventListener("pointerup",release,true);
   overlay.removeEventListener("pointercancel",reset,true);
   overlay.removeEventListener("pointerleave",reset);
   window.removeEventListener("blur",reset);
   document.removeEventListener("visibilitychange",visibility);
   reduced.removeEventListener("change",reset);
  };
 },[overlay]);
 if(!overlay)return null;
 return createPortal(<div ref={field} className="hhEntryStarfield" aria-hidden="true">
  {layers.map((layer,index)=><div key={layer.seed} className="hhEntryStarLayer" data-depth={index} style={{"--entry-star-depth":layer.depth} as CSSProperties}>
   {layer.points.map((star,i)=><span key={i} className="hhEntryStar" data-gold={star.gold} style={{left:star.x+"%",top:star.y+"%",width:star.size,height:star.size,opacity:star.opacity}}/>)}
  </div>)}
 </div>,overlay);
}
