"use client";
import {useEffect,useLayoutEffect,useRef,type RefObject} from "react";
import {interfaceAction,contextualRecap} from "../lib/hudhud-interface";
import {HUDHUD_USAGE_REQUEST} from "../lib/hudhud-usage-rewards.mjs";
import {setHomeTheme} from "./HudHudHomeTheme";
import type {mountPaneCamera} from "./hudhud-pane-camera";
import "./hudhud-adaptive.css";

type Host=RefObject<HTMLDivElement|null>;
type Config={root:Host;camera:RefObject<ReturnType<typeof mountPaneCamera>|null>;
 busy:boolean;night:boolean;enabled:boolean;reset:()=>void;spoken:string;demo:boolean;
 say?:(text:string)=>void;request?:(q:string)=>void;answer:string;subject:string;stopDemo?:()=>void};
export function useHudHudAdaptive(c:Config){
 const {root,busy,enabled,demo,spoken}=c;
 const undo=useRef<(()=>void)|null>(null);
 const count=useRef(0);
 useEffect(()=>{
  const host=root.current;
  if(!host||!enabled||busy)return;
  let clock=0,down=false;
  const wake=(event?:Event)=>{
   delete host.dataset.sleeping;
   clearTimeout(clock);
   if(event?.type==="pointerdown")down=true;
   if(event?.type==="pointerup"||event?.type==="pointercancel"||event?.type==="visibilitychange")down=false;
   if(!down&&!document.hidden)clock=window.setTimeout(()=>{
    if(document.hidden)return;
    if(Array.from(host.querySelectorAll("video")).some(video=>!video.paused&&!video.ended)){wake();return}
    host.dataset.sleeping="true";
   },10000);
  };
  const events=["scroll","pointerdown","pointerup","pointercancel","keydown","input","wheel","touchmove","1muslim:hudhud:user-sound-start","visibilitychange"];
  events.forEach(event=>window.addEventListener(event,wake,true));wake();
  return()=>{clearTimeout(clock);delete host.dataset.sleeping;events.forEach(event=>window.removeEventListener(event,wake,true))};
 },[busy,enabled,root]);
 const themeDemo=demo&&/theme button/i.test(spoken)&&!/back to your theme/i.test(spoken);
 const paneDemo=demo&&/expand the picture/i.test(spoken)&&!/restore both panes/i.test(spoken);
 useLayoutEffect(()=>{
  const host=root.current;if(!host||!themeDemo)return;
  const toggle=host.closest("main")?.querySelector(".hhHomeTheme");
  toggle?.setAttribute("data-demonstrating","true");
  const event=(night?:boolean)=>window.dispatchEvent(new CustomEvent("hudhud:theme-preview",{detail:{night}}));
  event(!host.closest(".smhNight"));
  return()=>{toggle?.removeAttribute("data-demonstrating");event()};
 },[themeDemo,root]);
 useLayoutEffect(()=>{
  const host=root.current;if(!host||!paneDemo)return;
  const before=host.dataset.focusPane;
  host.dataset.focusPane="top";host.dataset.demoFocus="true";
  return()=>{delete host.dataset.demoFocus;if(before)host.dataset.focusPane=before;else delete host.dataset.focusPane};
 },[paneDemo,root]);
 return (words:string)=>{
  const action=interfaceAction(words),host=root.current,cam=c.camera.current;
  if(action?.kind==="usage"){
   if(!host?.querySelector(".hhUsageRewardOverlay")&&!host?.classList.contains("hhPanes"))return false;
   window.dispatchEvent(new Event(HUDHUD_USAGE_REQUEST));return true;
  }
  if(!action||!host||!cam||!enabled)return false;
  if(demo)c.stopDemo?.();
  const send=(name:string,detail:unknown)=>host.dispatchEvent(new CustomEvent(name,{detail}));
  const chat=(mode:string)=>send("hudhud:shelf",mode);
  const before=host.dataset.focusPane,prior=host.querySelector<HTMLElement>(".shcSpeechShelf")?.dataset.mode||"hidden";
  const restore=()=>{if(before)host.dataset.focusPane=before;else delete host.dataset.focusPane;chat(prior)};
  switch(action.kind){
   case "undo":undo.current?.();undo.current=null;break;
   case "theme":undo.current=()=>setHomeTheme(c.night);setHomeTheme(action.night);break;
   case "chat":undo.current=restore;delete host.dataset.focusPane;chat(action.mode);break;
   case "focus":
    undo.current=restore;
    if(action.expanded)cam.command("expand upper pane","");
    else {delete host.dataset.focusPane;delete host.dataset.full;cam.setZoom("top",1);send("hudhud:reset-framing",null)}
    break;
   case "rotate":{
    if(!host.querySelector("[data-media-gestures]")){c.say?.("Open a picture first, then ask me to rotate it.");break}
    const rotate=(angle:number)=>send("hudhud:rotate",{angle,both:action.both});
    undo.current=()=>rotate(-action.angle);rotate(action.angle);break;
   }
   case "reset":
    undo.current=restore;host.dataset.restoring="true";cam.reset();chat("hidden");send("hudhud:home-position",null);c.reset();
    window.setTimeout(()=>delete host.dataset.restoring,1050);break;
   case "discover":{
    const choices=["Show me a visual presentation about the northern lights","Show me how a blue whale lives in the ocean","Show me the moon and explain its phases"];
    c.request?.(choices[count.current++%choices.length]);break;
   }
   case "present":
    if(!c.subject||!c.answer)return false;
    c.request?.("Show me a visual presentation about "+c.subject);break;
   case "recap":c.say?.(contextualRecap(c.answer));break;
  }
  return true;
 };
}
