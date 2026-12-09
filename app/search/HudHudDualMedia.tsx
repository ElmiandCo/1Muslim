"use client";

import {useLayoutEffect,useRef,useState,type RefObject} from "react";
import type {HudHudClipTransport} from "../components/HudHudClipPlayer";
import {beginMediaScrub} from "./hudhud-media-scrub";
import {mountMediaGestures} from "./hudhud-media-gestures";
import HudHudMediaControls from "./HudHudMediaControls";
import type {Pane} from "./hudhud-pane-camera";
import "./hudhud-dual-media.css";

type Props = {
 host:RefObject<HTMLDivElement|null>;
 cinema:boolean;
 pinned?:boolean;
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
};

// The content stays mounted. Only grid placement changes, including for
// cross-origin players whose playback state would be lost on reparenting.
export default function HudHudDualMedia(props:Props){
 const {host,cinema,player,count,index,playing,paused,progress,select,playFrom,togglePause}=props;
 const [pane,setPane]=useState<Pane>("top");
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
 const previousIdle=useRef(props.idleFrame);
 useLayoutEffect(()=>{
  if(props.idleFrame&&previousIdle.current&&previousIdle.current!==props.idleFrame){
   setPane(current=>current==="top"?"bottom":"top");
  }
  previousIdle.current=props.idleFrame;
 },[props.idleFrame]);
 const scrub=useRef<ReturnType<typeof beginMediaScrub>|null>(null);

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
  }else if(playing||paused)togglePause?.();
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
 function transfer(next:Pane){
  const root=host.current;
  if(!root||next===pane)return;
  delete root.dataset.focusPane;
  setPane(next);
  props.interact();
 }
 const latest=useRef({toggle,transfer,props});
 latest.current={toggle,transfer,props};
 useLayoutEffect(()=>{
  const root=host.current;
  if(!root)return;
  root.dataset.mediaPane=pane;
  return()=>{delete root.dataset.mediaPane};
 },[host,pane]);
 useLayoutEffect(()=>{
  const root=host.current;
  const surface=root?.querySelector<HTMLElement>(props.pinned?".hhPinPrimary":cinema?".hhCinema":".shcStableRoot");
  if(!root||!surface)return;
  const activity=()=>{
   latest.current.props.interact();
   setActivity(n=>n+1);
  };
  let lastHover=0;
  const hover=(event:PointerEvent)=>{
   if(event.pointerType!=="mouse"||event.timeStamp-lastHover<250)return;
   lastHover=event.timeStamp;
   setActivity(n=>n+1);
  };
  const second=root.querySelector<HTMLElement>(props.pinned?".hhPinSecondary":".shcRestoredCommandDock");
  root.addEventListener("pointermove",hover);
  root.addEventListener("pointerdown",activity,{passive:true});
  if(second){
   secondary.current=mountMediaGestures({
    host:root,surface:second,onActivity:activity,onTap:activity,
    onTransfer:next=>latest.current.transfer(next==="top"?"bottom":"top")
   });
  }
  const controller=mountMediaGestures({
   host:root,surface,onTransfer:next=>latest.current.transfer(next),
   onActivity:activity,
   onTap:()=>{
    activity();
    if(!cinema)latest.current.props.reveal("top");
    if(!latest.current.props.player&&!latest.current.props.pinned)latest.current.toggle();
   }
  });
  gestures.current=controller;
  const reset=()=>{controller.reset();secondary.current?.reset();orientation.current=otherAngle.current=0};
  controller.rotate(orientation.current);
  secondary.current?.rotate(otherAngle.current);
  const turn=(e:Event)=>{
   const {angle,both}=(e as CustomEvent).detail||{};
   if(![90,-90,180,-180,270,-270].includes(angle))return;
   rotate(angle,both);activity();
  };
  const home=()=>setPane("top");
  root.addEventListener("hudhud:rotate",turn);
  root.addEventListener("hudhud:home-position",home);
  root.addEventListener("hudhud:reset-framing",reset);
  return()=>{
   root.removeEventListener("pointermove",hover);
   root.removeEventListener("pointerdown",activity);
   secondary.current?.dispose();secondary.current=null;
   root.removeEventListener("hudhud:reset-framing",reset);
   root.removeEventListener("hudhud:rotate",turn);
   root.removeEventListener("hudhud:home-position",home);
   controller.dispose();gestures.current=null;
  };
 },[host,cinema,props.pinned]);
 const transport=player?clock:null;
 return <HudHudMediaControls pane={pane} activity={activity}
  playing={transport?.playing??playing} canPlay={player?transport?.ready!==false:Boolean(count&&playFrom)}
  canSeek={player?!!transport?.canSeek:count>1&&!!select&&!!playFrom}
  unit={player?"seconds":"slides"} nativeControls={!!player}
  currentTime={player?transport?.currentTime??0:index+progress}
  duration={player?transport?.duration??0:count}
  previewAt={player?undefined:value=>props.previewAt(Math.min(count-1,Math.floor(value)))}
  onToggle={toggle} onScrubStart={start} onScrubEnd={finish}
  onReset={()=>{props.resetCamera();orientation.current=otherAngle.current=0;gestures.current?.reset();secondary.current?.reset()}}
  onRotate={()=>rotate(90,true)}
  onTransfer={()=>transfer(pane==="top"?"bottom":"top")}/>;
}
