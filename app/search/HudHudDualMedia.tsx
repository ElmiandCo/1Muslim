"use client";

import {useEffect,useLayoutEffect,useRef,useState,type RefObject} from "react";
import type {HudHudClipTransport} from "../components/HudHudClipPlayer";
import {beginMediaScrub} from "./hudhud-media-scrub";
import {mountPaneExchange,exchangeDuration,type HeldPane} from "./hudhud-pane-exchange";
import {mountMediaGestures} from "./hudhud-media-gestures";
import HudHudMediaControls from "./HudHudMediaControls";
import type {Pane} from "./hudhud-pane-camera";
import "./hudhud-dual-media.css";

type Props = {
 host:RefObject<HTMLDivElement|null>;
 onEditorHost?:(node:HTMLDivElement|null)=>void;
 controlHost?:HTMLDivElement|null;
 cinema:boolean;
 pinned?:boolean;
 speakerOn?:boolean;
 onExit?:()=>void;
 idleFrame?:string;
 player:HudHudClipTransport|null;
 count:number;
 index:number;
 progress:number;
 playing:boolean;
 paused:boolean;
 previewAt:(index:number)=>string|null;
 continueFinished?:()=>boolean;
 togglePause?:()=>void;
 playFrom?:(index:number,preserveSound?:boolean)=>void;
 select?:(index:number)=>void;
 reveal:(pane:Pane)=>void;
 interact:()=>void;
 tapPhoto:()=>void;
 resetCamera:()=>void;
 expandCamera?:(pane:Pane)=>void;
};

// The content stays mounted. Only grid placement changes, including for
// cross-origin players whose playback state would be lost on reparenting.
export default function HudHudDualMedia(props:Props){
 const {host,cinema,player,count,index,playing,paused,progress,select,playFrom,togglePause}=props;
 const [pane,setPane]=useState<Pane>("top");
 const [detailOpen,setDetailOpen]=useState(false);
 const dragStart=useRef<{y:number;open:boolean}|null>(null);
 const visualDetail=props.previewAt(index);
 function beginDetailDrag(event:import("react").PointerEvent<HTMLButtonElement>){
  if(event.button!==0)return;
  dragStart.current={y:event.clientY,open:detailOpen};
  event.currentTarget.setPointerCapture(event.pointerId);
  event.stopPropagation();
 }
 function endDetailDrag(event:React.PointerEvent<HTMLButtonElement>){
  const start=dragStart.current;dragStart.current=null;
  if(!start)return;
  const distance=start.y-event.clientY;
  if(Math.abs(distance)>28)setDetailOpen(distance>0);
  else setDetailOpen(!start.open);
  event.stopPropagation();
 }
 const [activity,setActivity]=useState(0);
 const [clock,setClock]=useState(()=>player?.snapshot());
 const gestures=useRef<ReturnType<typeof mountMediaGestures>|null>(null);
 const secondary=useRef<typeof gestures.current>(null);
 const orientation=useRef(0);
 const otherAngle=useRef(0);
 const rotate=(angle:number,both:boolean)=>{
  orientation.current+=angle;
  gestures.current?.rotate(orientation.current);
  if(both){otherAngle.current+=angle;secondary.current?.rotate(otherAngle.current)}
 };
 const exchange=useRef<ReturnType<typeof mountPaneExchange>|null>(null);
 const scrub=useRef<ReturnType<typeof beginMediaScrub>|null>(null);
 const cancelReturn=()=>exchange.current?.cancelPreview();

 // Only the small control strip subscribes to the provider clock.
 useLayoutEffect(()=>{
  scrub.current=null;
  if(!player){setClock(undefined);return}
  const sample=()=>{
   if(document.hidden)return;
   const next=player.snapshot();
   setClock(old=>old&&old.ready===next.ready&&old.playing===next.playing&&old.currentTime===next.currentTime&&
    old.duration===next.duration&&old.canSeek===next.canSeek?old:next);
  };
  sample();
  const timer=window.setInterval(sample,150);
  return()=>window.clearInterval(timer);
 },[player]);

 function toggle(){
  if(player){
   if(player.snapshot().playing)player.pause();else if(player.playWithSound)player.playWithSound();else player.play();
  }else if(count&&props.speakerOn===false)playFrom?.(index,false);
  else if(playing||paused)togglePause?.();
  else if(count&&props.continueFinished?.())return;
  else if(count)playFrom?.(index,false);
  else if(!props.pinned)props.tapPhoto();
 }
 function start(){
  props.interact();
  scrub.current??=beginMediaScrub(props);
 }
 function finish(value:number|null){
  const commit=scrub.current;
  scrub.current=null;
  if(!document.hidden)commit?.(props,value);
 }
 function transfer(next:Pane,held?:HeldPane,automatic=false,duration=exchangeDuration){
  if(!automatic)cancelReturn();
  if(!exchange.current?.move(next,held,duration))return false;
  setPane(next);
  if(!automatic)props.interact();
  return true;
 }
 const latest=useRef({toggle,transfer,props});
 latest.current={toggle,transfer,props};
 // On direct entry the parent's host ref is attached after child layout
 // effects. Bind once the host and both pane surfaces have been committed.
 useEffect(()=>{
  const root=host.current;
  const surface=root?.querySelector<HTMLElement>(props.pinned?".hhPinPrimary":cinema?".hhCinema":".shcStableRoot");
  const second=root?.querySelector<HTMLElement>(props.pinned?".hhPinSecondary":".shcRestoredCommandDock");
  if(!root||!surface||!second)return;
  // Keep placement on the stable Home host across slide / player remounts.
  // Explicitly positioned pairs have their own order until the pins clear.
  const previous=root.dataset.mediaPane==="bottom"?"bottom":"top";
  const initial=props.pinned?"top":previous;
  root.dataset.mediaPane=initial;
  setPane(initial);
  exchange.current=mountPaneExchange(root,surface,second);
  const intro=()=>{
   if(latest.current.props.idleFrame&&!props.pinned&&!cinema)exchange.current?.preview();
  };
  root.addEventListener("hudhud:intro-exchange",intro);
  const activity=()=>{
   cancelReturn();
   latest.current.props.interact();
   setActivity(n=>n+1);
  };
  // The collapsed Play button opens the bar on click. Expanding under a
  // finger on pointerdown would redirect the eventual tap to the seek track.
  const resting=(event:PointerEvent)=>event.target instanceof Element&&
   !!event.target.closest(".hhControlDock[data-open=false]");
  const press=(event:PointerEvent)=>{
   if(resting(event))latest.current.props.interact();
   else activity();
  };
  let lastHover=0;
  const hover=(event:PointerEvent)=>{
   if(event.pointerType!=="mouse"||event.timeStamp-lastHover<250||resting(event))return;
   lastHover=event.timeStamp;
   setActivity(n=>n+1);
  };
  const keyboardFocus=(event:FocusEvent)=>{if(event.target instanceof HTMLElement&&event.target.matches(":focus-visible"))activity()};
  root.addEventListener("focusin",keyboardFocus);
  root.addEventListener("hudhud:presenter-activity",activity);
  root.addEventListener("hudhud:split-pinch-start",activity);
  root.addEventListener("pointermove",hover);
  root.addEventListener("pointerdown",press,{passive:true});
  secondary.current=mountMediaGestures({
   host:root,surface:second,onActivity:activity,onTap:activity,
   onTransfer:(next,held)=>latest.current.transfer(next==="top"?"bottom":"top",held)
  });
  const controller=mountMediaGestures({
   host:root,surface,onTransfer:(next,held)=>latest.current.transfer(next,held),
   onActivity:activity,
   onTap:()=>{
    activity();
    if(!cinema)latest.current.props.reveal("top");
    if(!root.querySelector(".hhControlDock .hhVisualTrack")&&!latest.current.props.player&&!latest.current.props.pinned)latest.current.toggle();
   }
  });
  gestures.current=controller;
  const reset=()=>{cancelReturn();controller.reset();secondary.current?.reset();orientation.current=otherAngle.current=0};
  controller.rotate(orientation.current);
  secondary.current?.rotate(otherAngle.current);
  const turn=(e:Event)=>{
   const {angle,both,pane:logicalPane}=(e as CustomEvent).detail||{};
   if(![90,-90,180,-180,270,-270].includes(angle))return;
   if(!both&&logicalPane==="bottom"){otherAngle.current+=angle;secondary.current?.turnBy(angle)}
   else if(!both&&logicalPane==="top"){orientation.current+=angle;controller.turnBy(angle)}
   else rotate(angle,both);activity();
  };
  const home=()=>latest.current.transfer("top");
  root.addEventListener("hudhud:rotate",turn);
  root.addEventListener("hudhud:home-position",home);
  const desktopPosition=(event:Event)=>{
   const {pane,instant}=(event as CustomEvent).detail||{};
   if(pane!=="top"&&pane!=="bottom")return;
   event.preventDefault();latest.current.transfer(pane,undefined,false,instant?0:exchangeDuration);
  };
  root.addEventListener("hudhud:desktop-position",desktopPosition);
  root.addEventListener("hudhud:reset-framing",reset);
  return()=>{
   cancelReturn();
   root.removeEventListener("hudhud:intro-exchange",intro);
   exchange.current?.dispose();exchange.current=null;
   if(props.pinned)root.dataset.mediaPane=previous;
   if(root.dataset.mediaPane==="top")delete root.dataset.mediaPane;
   root.removeEventListener("focusin",keyboardFocus);
   root.removeEventListener("hudhud:presenter-activity",activity);
   root.removeEventListener("hudhud:split-pinch-start",activity);
   root.removeEventListener("pointermove",hover);
   root.removeEventListener("pointerdown",press);
   secondary.current?.dispose();secondary.current=null;
   root.removeEventListener("hudhud:reset-framing",reset);
   root.removeEventListener("hudhud:rotate",turn);
   root.removeEventListener("hudhud:home-position",home);
   root.removeEventListener("hudhud:desktop-position",desktopPosition);
   controller.dispose();gestures.current=null;
  };
 },[host,cinema,props.pinned]);
 useEffect(()=>{if(!props.idleFrame)cancelReturn()},[props.idleFrame]);
 const transport=player?clock:null;
 return <><div className="hhDesktopVisualDetails" data-open={detailOpen?"true":"false"}>
  <button type="button" className="hhDesktopVisualGrip" aria-label={detailOpen?"Expand image panel":"Reveal additional visual detail"} aria-expanded={detailOpen} onPointerDown={beginDetailDrag} onPointerUp={endDetailDrag} onPointerCancel={()=>{dragStart.current=null}}><span/></button>
  {detailOpen&&visualDetail&&<div className="hhDesktopVisualDetailCard"><img src={visualDetail} alt="Current presentation visual" loading="lazy"/><p>Current presentation visual</p></div>}
 </div><HudHudMediaControls onEditorHost={props.onEditorHost} controlHost={props.controlHost} pane={pane} activity={activity}
  playing={transport?.playing??(playing&&props.speakerOn!==false)} onExit={props.onExit} canPlay={player?transport?.ready!==false:Boolean(count&&playFrom)}
  canSeek={player?!!transport?.canSeek:count>1&&!!select&&!!playFrom}
  unit={player?"seconds":"slides"} nativeControls={!!player}
  currentTime={player?transport?.currentTime??0:index+progress}
  duration={player?transport?.duration??0:count}
  previewAt={player?undefined:value=>props.previewAt(Math.min(count-1,Math.floor(value)))}
  onToggle={toggle} onScrubStart={start} onScrubEnd={finish}
  onReset={()=>{cancelReturn();host.current?.dispatchEvent(new Event("hudhud:reset-split"));props.resetCamera();orientation.current=otherAngle.current=0;gestures.current?.reset();secondary.current?.reset()}}
  onExpand={props.expandCamera?()=>{cancelReturn();props.expandCamera?.(pane)}:undefined}
  onRotate={()=>{cancelReturn();rotate(90,true)}}
  onTransfer={()=>transfer(pane==="top"?"bottom":"top")}/></>;
}
