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
