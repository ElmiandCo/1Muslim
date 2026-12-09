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
 player:HudHudClipTransport|null;
 count:number;
 index:number;
 progress:number;
 playing:boolean;
 paused:boolean;
 previewAt:(index:number)=>string|null;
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
 const scrub=useRef<ReturnType<typeof beginMediaScrub>|null>(null);

 // Only the small control strip subscribes to the provider clock.
 useLayoutEffect(()=>{
  scrub.current=null;
  if(!player){setClock(undefined);return}
  const sample=()=>{
   if(document.hidden)return;
   const next=player.snapshot();
   setClock(old=>old&&old.playing===next.playing&&old.currentTime===next.currentTime&&
    old.duration===next.duration&&old.canSeek===next.canSeek?old:next);
  };
  sample();
  const timer=window.setInterval(sample,150);
  return()=>window.clearInterval(timer);
 },[player]);

 function toggle(){
  if(player){
   if(player.snapshot().playing)player.pause();else player.play();
  }else if(playing||paused)togglePause?.();
  else if(count)playFrom?.(index,true);
  else props.tapPhoto();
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
  const surface=root?.querySelector<HTMLElement>(cinema?".hhCinema":".shcStableRoot");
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
  surface.addEventListener("pointermove",hover);
  const controller=mountMediaGestures({
   host:root,surface,onTransfer:next=>latest.current.transfer(next),
   onActivity:activity,
   onTap:()=>{
    activity();
    if(!cinema)latest.current.props.reveal("top");
    if(!latest.current.props.player)latest.current.toggle();
   }
  });
  gestures.current=controller;
  const reset=()=>controller.reset();
  root.addEventListener("hudhud:reset-framing",reset);
  return()=>{
   surface.removeEventListener("pointermove",hover);
   root.removeEventListener("hudhud:reset-framing",reset);
   controller.dispose();gestures.current=null;
  };
 },[host,cinema]);
 useLayoutEffect(()=>{
  gestures.current?.reset();
 },[player]);
 const transport=player?clock:null;
 return <HudHudMediaControls pane={pane} activity={activity}
  playing={transport?.playing??playing} canPlay={!!player||Boolean(count&&playFrom)}
  canSeek={player?!!transport?.canSeek:count>1&&!!select&&!!playFrom}
  unit={player?"seconds":"slides"} nativeControls={!!player}
  currentTime={player?transport?.currentTime??0:index+progress}
  duration={player?transport?.duration??0:count}
  previewAt={player?undefined:value=>props.previewAt(Math.min(count-1,Math.floor(value)))}
  onToggle={toggle} onScrubStart={start} onScrubEnd={finish}
  onReset={()=>{props.resetCamera();gestures.current?.reset()}} onRotate={()=>gestures.current?.rotate()}
  onTransfer={()=>transfer(pane==="top"?"bottom":"top")}/>;
}
