"use client";
import {useLayoutEffect,useRef} from "react";

/** Keep the newest whole rows inside the lower pane. Reserve line boxes for
 * unspoken words so a boundary update can't reorder or collide with a word.
 * The accessible transcript and the speech clock are deliberately untouched. */
export function useCaptionRows(revision:string){
 const ref=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const host=ref.current;
  if(!host)return;
  const fit=()=>{
   if(!host.clientWidth||!host.clientHeight)return;
   const rows=Array.from(host.children) as HTMLElement[];
   if(!rows.length)return;
   for(const row of rows)delete row.dataset.archived;
   host.style.removeProperty("--hh-fit");
   const overflow=()=>host.scrollHeight>host.clientHeight+1||host.scrollWidth>host.clientWidth+1;
   if(!overflow())return;
   // Scale together first. When space is tight, retire complete oldest
   // phrases instead of clipping a partial line or squeezing text sideways.
   for(const ratio of [.91,.82,.74]){
    host.style.setProperty("--hh-fit",String(ratio));
    if(!overflow())return;
   }
   for(const row of rows.slice(0,-1)){
    row.dataset.archived="true";
    if(!overflow())return;
   }
  };
  fit();
  const box=new ResizeObserver(fit);box.observe(host);
  let mounted=true;
  void document.fonts?.ready.then(()=>{if(mounted)fit()});
  return()=>{mounted=false;box.disconnect()};
 },[revision]);
 return ref;
}

/** Bottom-aligned speech rows reserve every word from the first boundary.
 * Measure only at phrase boundaries. Move the whole stack by the same offset
 * so wrapped lines can't collide, even when a new phrase interrupts a rise. */
export function useNarrationRows(revision:string,paused:boolean){
 const ref=useRef<HTMLDivElement>(null);
 const previous=useRef(new Map<HTMLElement,number>());
 const motion=useRef<Animation[]>([]);
 useLayoutEffect(()=>{
  const preference=window.matchMedia("(prefers-reduced-motion: reduce), (update: slow)");
  const cancel=()=>{
   for(const animation of motion.current)animation.cancel();
   motion.current=[];
  };
  const changed=()=>{if(preference.matches)cancel()};
  preference.addEventListener("change",changed);
  return()=>{preference.removeEventListener("change",changed);cancel()};
 },[]);
 useLayoutEffect(()=>{
  const host=ref.current;
  const rows=host?Array.from(host.children) as HTMLElement[]:[];
  const old=previous.current;
  const anchor=rows.find(row=>old.has(row));
  const next=new Map<HTMLElement,number>();
  if(host&&rows.length){
   const bottom=host.clientHeight;
   for(const row of rows)next.set(row,bottom-row.offsetTop);
  }
  previous.current=next;
  // An interrupted animation still contributes to the visible position.
  const shift=anchor&&motion.current.length?getComputedStyle(anchor).translate.split(" ")[1]:"";
  const remaining=parseFloat(shift)||0;
  const distance=anchor?next.get(anchor)!-old.get(anchor)!+remaining:0;
  for(const animation of motion.current)animation.cancel();
  motion.current=[];
  if(distance<1||!anchor?.animate||window.matchMedia("(prefers-reduced-motion: reduce), (update: slow)").matches)return;
  motion.current=rows.map(row=>row.animate(
   [{translate:"0 "+distance+"px"},{translate:"0 0"}],
   {duration:390,easing:"cubic-bezier(.2,.72,.25,1)"}
  ));
 },[revision]);
 useLayoutEffect(()=>{
  for(const animation of motion.current){
   if(paused&&animation.playState==="running")animation.pause();
   else if(!paused&&animation.playState==="paused")animation.play();
  }
 },[revision,paused]);
 return ref;
}
