"use client";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type RefObject} from "react";
import {useHomeEntryReady} from "./HomeIntroBoundary";
import {watchHomeViewport} from "./hudhud-home-viewport";
import {mountPaneCamera,type Pane} from "./hudhud-pane-camera";
import {useHudHudControlDock} from "./useHudHudControlDock";
import "./hudhud-control-dock.css";
import DesktopWorkspaceControls from "./DesktopWorkspaceControls";

export function useHomePanes(enabled:boolean,exhausted:boolean,scene:string){
 const entryReady=useHomeEntryReady();
 const root=useRef<HTMLDivElement>(null);
 const camera=useRef<ReturnType<typeof mountPaneCamera>|null>(null);
 const [opening,setOpening]=useState(!exhausted);
 const [visible,setVisible]=useState<Pane|null>(null);
 const [bottomExpanded,setBottomExpanded]=useState(false);
 const timer=useRef(0);
 const lowerTap=useRef<(()=>void)|null>(null);
 const reveal=useCallback((pane:Pane)=>{
  setVisible(pane);clearTimeout(timer.current);
  timer.current=window.setTimeout(()=>setVisible(null),root.current?.dataset.mediaPane?3000:5200);
 },[]);
 useLayoutEffect(()=>{
  if(!enabled||!root.current)return;
  const unwatch=watchHomeViewport(root.current);
  const control=mountPaneCamera(root.current,reveal,()=>lowerTap.current?.());
  camera.current=control;
  const el=root.current;
  const sync=()=>setBottomExpanded(el.dataset.expandedPane==="bottom"||el.dataset.focusPane==="bottom"||el.dataset.chatFull==="true");
  const observer=new MutationObserver(sync);observer.observe(el,{attributes:true,attributeFilter:["data-expanded-pane","data-focus-pane","data-chat-full"]});sync();
  return()=>{observer.disconnect();unwatch();clearTimeout(timer.current);control.dispose();camera.current=null};
 },[enabled,reveal]);
 useLayoutEffect(()=>{
  if(!enabled||!opening||!entryReady)return;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!exhausted&&window.scrollY>0)window.scrollTo({top:0,behavior:reduced?"instant":"smooth"});
  if(exhausted||reduced){setOpening(false);return}
  const id=window.setTimeout(()=>setOpening(false),3220);
  return()=>clearTimeout(id);
 },[enabled,exhausted,opening,entryReady]);
 useLayoutEffect(()=>{
  camera.current?.cancelLowerTap();
  camera.current?.setZoom("top",1);camera.current?.setZoom("bottom",1);
 },[scene]);
 useLayoutEffect(()=>{if(exhausted)camera.current?.reset()},[exhausted]);
 return {root,camera,opening,visible,reveal,lowerTap,bottomExpanded};
}

type Props={
 compact?:boolean;host:RefObject<HTMLDivElement|null>;visible:Pane|null;reveal:(pane:Pane)=>void;
 listening:boolean;mic:()=>void;playing:boolean;play?:()=>void;previous?:()=>void;restart?:()=>void;onExit?:()=>void;
 onPanelToggle?:()=>void;panelExpanded?:boolean;following?:boolean;onFollowToggle?:()=>void;
};
export default function HudHudPaneControls({compact,host,visible,reveal,listening,mic,playing,play,previous,restart,onExit,onPanelToggle,panelExpanded=false,following=false,onFollowToggle}:Props){
 const micDock=useHudHudControlDock("mic","top",()=>reveal("bottom"));
 const presentationDock=useHudHudControlDock("presentation","top",()=>reveal("top"));
 function fullscreen(){
  const el=host.current;if(!el)return;
  if(el.dataset.full)delete el.dataset.full;
  else el.dataset.full="true";
 }
 return <><DesktopWorkspaceControls host={host}/><div ref={micDock.bar} className="hhTransport hhMicTools" role="group" aria-label="Microphone controls"
  data-dock={micDock.edge} data-dock-dragging={micDock.dragging} style={micDock.style}
  data-visible={visible==="bottom"||Boolean(onFollowToggle)||micDock.holding} data-explanation-tools={Boolean(onFollowToggle)} onPointerDown={()=>reveal("bottom")}>
  {onPanelToggle?<button type="button" className="hhExplanationToggle" aria-label={panelExpanded?"Collapse explanation pane":"Expand explanation pane"} aria-expanded={panelExpanded} onClick={onPanelToggle}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M5 5h14M5 19h14"/><path d={panelExpanded?"m8 10 4 4 4-4":"m8 14 4-4 4 4"}/></svg></button>:<button type="button" className="hhDockGrip" aria-label="Move microphone controls; use arrow keys to choose an edge" {...micDock.handle}>⠿</button>}
  <button type="button" onClick={mic} aria-pressed={listening} aria-label={listening?"Turn off microphone":"Enable microphone"} data-live={listening}>
   <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/></svg>
   <small>{listening?"On":"Off"}</small>
  </button>
  {onFollowToggle&&<button type="button" className="hhFollowHudHud" data-following={following} aria-pressed={following} aria-label={following?"Stop following HudHud":"Follow HudHud"} title={following?"Stop following HudHud":"Follow HudHud"} onClick={onFollowToggle}>
   <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle className="hhFollowRing" cx="12" cy="12" r="7"/><path className="hhFollowSpokes" d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle className="hhFollowCore" cx="12" cy="12" r="2" fill="currentColor" stroke="none"/></svg>
  </button>}
 </div>
 <div ref={presentationDock.bar} className="hhTransport hhPresentationTools" role="group" aria-label="Presentation controls"
  data-dock={presentationDock.edge} data-dock-dragging={presentationDock.dragging} style={presentationDock.style}
  data-visible={visible==="top"||presentationDock.holding||Boolean(onExit)} onPointerDown={()=>reveal("top")}>
  <button type="button" className="hhDockGrip" aria-label="Move presentation controls; use arrow keys to choose an edge" {...presentationDock.handle}>⠿</button>
  {!compact&&<>
  <button type="button" aria-label="Previous scene" disabled={!previous} onClick={previous}>❮</button>
  <button type="button" aria-label={playing?"Pause":"Play"} disabled={!play} onClick={play}>
   <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
    <path d={playing?"M5 4h5v16H5zM14 4h5v16h-5z":"M6 3v18l15-9z"}/>
   </svg>
  </button>
  <button type="button" aria-label="Restart presentation" disabled={!restart} onClick={restart}>↻</button>
  </>}
  <button type="button" aria-label="Toggle full screen" onClick={fullscreen}>⛶</button>
  {onExit&&<button type="button" aria-label="Exit presentation" onClick={onExit}>×</button>}
 </div></>;
}
