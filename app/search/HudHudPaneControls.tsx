"use client";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type RefObject} from "react";
import {useHomeEntryReady} from "./HomeIntroBoundary";
import {watchHomeViewport} from "./hudhud-home-viewport";
import {mountPaneCamera,type Pane} from "./hudhud-pane-camera";
import {useHudHudControlDock} from "./useHudHudControlDock";
import "./hudhud-control-dock.css";

export function useHomePanes(enabled:boolean,exhausted:boolean,scene:string){
 const entryReady=useHomeEntryReady();
 const root=useRef<HTMLDivElement>(null);
 const camera=useRef<ReturnType<typeof mountPaneCamera>|null>(null);
 const [opening,setOpening]=useState(!exhausted);
 const [visible,setVisible]=useState<Pane|null>(null);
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
  return()=>{unwatch();clearTimeout(timer.current);control.dispose();camera.current=null};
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
 return {root,camera,opening,visible,reveal,lowerTap};
}

type Props={
 compact?:boolean;host:RefObject<HTMLDivElement|null>;visible:Pane|null;reveal:(pane:Pane)=>void;
 listening:boolean;mic:()=>void;playing:boolean;play?:()=>void;previous?:()=>void;restart?:()=>void;onExit?:()=>void;
};
export default function HudHudPaneControls({compact,host,visible,reveal,listening,mic,playing,play,previous,restart,onExit}:Props){
 const meter=useRef<HTMLMeterElement>(null);
 const [testing,setTesting]=useState(false),[error,setError]=useState("");
 const cleanup=useRef<()=>void>(()=>{});
 const micDock=useHudHudControlDock("mic","top",()=>reveal("bottom"));
 const presentationDock=useHudHudControlDock("presentation","top",()=>reveal("top"));
 useEffect(()=>{
  const stop=()=>{if(document.hidden)cleanup.current()};
  document.addEventListener("visibilitychange",stop);
  return()=>{document.removeEventListener("visibilitychange",stop);cleanup.current()};
 },[]);
 useEffect(()=>{if(listening)cleanup.current()},[listening]);
 async function test(){
  if(testing){cleanup.current();return}
  setError("");setTesting(true);
  let active=true,frame=0,stream:MediaStream|undefined,context:AudioContext|undefined;
  const finish=()=>{
   active=false;clearTimeout(timeout);cancelAnimationFrame(frame);
   stream?.getTracks().forEach(t=>t.stop());
   if(context&&context.state!=="closed")void context.close().catch(()=>{});
   setTesting(false);cleanup.current=()=>{};
  };
  const timeout=window.setTimeout(finish,12000);cleanup.current=finish;
  try{
   context=new AudioContext();
   const ready=context.resume().catch(()=>{});
   const input=await navigator.mediaDevices.getUserMedia({audio:true});
   if(!active){input.getTracks().forEach(t=>t.stop());return}
   stream=input;await ready;if(!active)return;
   const analyser=context.createAnalyser();analyser.fftSize=512;
   context.createMediaStreamSource(input).connect(analyser);
   const data=new Float32Array(analyser.fftSize);
   const read=()=>{
    analyser.getFloatTimeDomainData(data);
    const rms=Math.sqrt(data.reduce((sum,v)=>sum+v*v,0)/data.length);
    if(meter.current)meter.current.value=Math.min(1,6*rms);
    frame=requestAnimationFrame(read);
   };
   read();clearTimeout(timeout);window.setTimeout(()=>{if(active)finish()},5000);
  }catch{if(active){finish();setError("Microphone unavailable. Check browser permissions.");reveal("bottom")}}
 }
 function fullscreen(){
  const el=host.current;if(!el)return;
  if(el.dataset.full)delete el.dataset.full;
  else el.dataset.full="true";
 }
 return <><div ref={micDock.bar} className="hhTransport hhMicTools" role="group" aria-label="Microphone controls"
  data-dock={micDock.edge} data-dock-dragging={micDock.dragging} style={micDock.style}
  data-visible={visible==="bottom"||testing||micDock.holding} onPointerDown={()=>reveal("bottom")}>
  <button type="button" className="hhDockGrip" aria-label="Move microphone controls; use arrow keys to choose an edge" {...micDock.handle}>⠿</button>
  <button type="button" onClick={()=>{cleanup.current();mic()}} aria-pressed={listening} aria-label={listening?"Turn off microphone":"Enable microphone"} data-live={listening}>
   <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/></svg>
   <small>{listening?"On":"Off"}</small>
  </button>
  <button type="button" onClick={test} disabled={listening} title={listening?"Turn off listening to test the microphone":undefined} aria-label={testing?"Stop microphone test":"Test microphone"}>{testing?"Stop":"Test"}</button>
  {testing?<meter aria-label="Live microphone level" ref={meter} min={0} max={1}/>:error?<small role="status">{error}</small>:null}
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
