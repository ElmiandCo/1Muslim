"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {hudHudDirectionRequest,hudHudDirectionBeat,HUDHUD_DIRECTION_PREVIEW_MS,type HudHudDirectionMode} from "../lib/hudhud-direction-intent.mjs";
import ProfileQiblaCompass from "../components/ProfileQiblaCompass";
type Mode=Exclude<HudHudDirectionMode,null>;
type Candidate={key:string;mode:Mode;direct:boolean};
type Choice={scope:string;dismissed:string[];held:Candidate|null};
const empty=(scope:string):Choice=>({scope,dismissed:[],held:null});
export function useHudHudDirectionPreview({enabled,session,question,narration,activeChar,sceneIndex}:{enabled:boolean;session:string;question:string;narration:string;activeChar:number;sceneIndex:number}){
 const scope=JSON.stringify([session,question]);
 const scopeRef=useRef(scope);scopeRef.current=scope;
 const direct=hudHudDirectionRequest(question);
 const beat=direct?null:hudHudDirectionBeat(narration,activeChar);
 const candidate:Candidate|null=direct?{key:"direct",mode:direct,direct:true}:beat?{key:sceneIndex+":"+beat.start+":"+beat.mode,mode:beat.mode,direct:false}:null;
 const [saved,setSaved]=useState<Choice>(()=>empty(scope));
 const choice=saved.scope===scope?saved:empty(scope);
 const available=enabled?(choice.held||(candidate&&!choice.dismissed.includes(candidate.key)?candidate:null)):null;
 const preview=available&&!available.direct&&!choice.held?available.key:"";
 useEffect(()=>{
  if(!preview)return;
  let remaining=HUDHUD_DIRECTION_PREVIEW_MS,last=performance.now();
  const tick=()=>{
   const now=performance.now();if(!document.hidden)remaining-=Math.max(0,now-last);last=now;
   if(remaining<=0){
    clearInterval(timer);if(scopeRef.current!==scope)return;
    setSaved(old=>{const next=old.scope===scope?old:empty(scope);return next.held?next:{...next,dismissed:[...new Set([...next.dismissed,preview])]}});
   }
  };
  const timer=window.setInterval(tick,200);
  const visibility=()=>{last=performance.now()};
  document.addEventListener("visibilitychange",visibility);
  return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",visibility)};
 },[preview,scope]);
 const keep=()=>{if(available)setSaved(old=>({...((old.scope===scope)?old:empty(scope)),held:available}))};
 const dismiss=()=>{
  if(!available)return;
  setSaved(old=>{const next=old.scope===scope?old:empty(scope);return {...next,held:null,dismissed:[...new Set([...next.dismissed,available.key,...(candidate?[candidate.key]:[])])]}});
 };
 return {mode:available?.mode||null,direct:!!direct,held:!!(available&&(available.direct||choice.held)),keep,dismiss};
}
/** Keep the outgoing dial mounted only for the short fade, while the actual
 * current visual and narration remain mounted underneath. */
export function HudHudDirectionLayer({mode,held,onKeep,onDismiss}:{mode:HudHudDirectionMode;held:boolean;onKeep:()=>void;onDismiss:()=>void}){
 const [retained,setRetained]=useState<HudHudDirectionMode>(mode);
 useLayoutEffect(()=>{
  if(mode){setRetained(mode);return}
  if(!retained)return;
  const delay=matchMedia("(prefers-reduced-motion: reduce)").matches?0:280;
  const timer=window.setTimeout(()=>setRetained(null),delay);
  return()=>clearTimeout(timer);
 },[mode,retained]);
 const shown=mode||retained;
 if(!shown)return null;
 return <div className="hhDirectionLayer" data-state={mode?"open":"closing"} inert={!mode||undefined}
  aria-hidden={!mode} aria-label={shown==="qibla"?"Qibla preview":"Compass preview"} onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
  <div className="hhDirectionViewport"><ProfileQiblaCompass key={shown} embedded autoActivate active={!!mode} mode={shown} onActivate={onKeep}/></div>
  <div className="hhDirectionControls">
   {!held&&<button type="button" onClick={onKeep}>Keep open</button>}
   <button type="button" onClick={onDismiss} aria-label="Close compass and continue presentation">Continue ↗</button>
  </div>
 </div>;
}
