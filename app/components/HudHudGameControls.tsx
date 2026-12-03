"use client";
import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from "react";
import {sendHudHudGameControl,type HudHudGameControl} from "../lib/hudhud-game-intent";

type GameKey=Extract<HudHudGameControl,{type:"key"}>["key"];
function Hold({label,icon,keyName,className=""}:{label:string;icon:string;keyName:GameKey;className?:string}){
 const active=useRef(false);
 const press=()=>{if(active.current)return;active.current=true;sendHudHudGameControl({type:"key",key:keyName,down:true})};
 const release=()=>{if(!active.current)return;active.current=false;sendHudHudGameControl({type:"key",key:keyName,down:false})};
 useEffect(()=>()=>release(),[]);
 const down=(event:PointerEvent<HTMLButtonElement>)=>{if(event.button!==0)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);press()};
 const keyDown=(event:KeyboardEvent<HTMLButtonElement>)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();press()}};
 const keyUp=(event:KeyboardEvent<HTMLButtonElement>)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();release()}};
 return <button type="button" className={"shcGameKey "+className} aria-label={label} title={label}
  onPointerDown={down} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
  onKeyDown={keyDown} onKeyUp={keyUp} onBlur={release}><span aria-hidden="true">{icon}</span><small>{label}</small></button>;
}
function Action({label,icon,action}:{label:string;icon:string;action:Extract<HudHudGameControl,{type:"action"}>["action"]}){
 const [handRaised,setHandRaised]=useState(false);
 const actualLabel=action==="hand"&&handRaised?"Lower hand":label;
 return <button type="button" className="shcGameAction" aria-pressed={action==="hand"?handRaised:undefined}
  onClick={()=>{sendHudHudGameControl({type:"action",action});if(action==="hand")setHandRaised(value=>!value)}} aria-label={actualLabel}>
  <span aria-hidden="true">{icon}</span><span>{actualLabel}</span></button>;
}
export default function HudHudGameControls({onExit}:{onExit:()=>void}){
 return <div className="shcGameControls" role="group" aria-label="One Muslim game controls outside the game display">
  <div className="shcGameControlHeader"><strong>1Muslim Game</strong><button type="button" onClick={onExit} className="shcGameExit">✕ Exit game</button></div>
  <div className="shcGameControlBody">
   <div className="shcGameActionRegion" role="group" aria-label="Game actions">
    <Action label="Fly / Land" icon="↟" action="fly"/>
    <Action label="Boost" icon="⚡" action="boost"/>
    <Action label="Blaster" icon="✦" action="fire"/>
    <Action label="Shield" icon="◇" action="shield"/>
    <Action label="Raise hand" icon="✋" action="hand"/>
   </div>
   <div className="shcGameDriveRegion" role="group" aria-label="Move the character">
    <Hold label="Forward" icon="↑" keyName="w" className="shcGameForward"/>
    <Hold label="Left" icon="←" keyName="a" className="shcGameLeft"/>
    <Hold label="Backward" icon="↓" keyName="s" className="shcGameBackward"/>
    <Hold label="Right" icon="→" keyName="d" className="shcGameRight"/>
   </div>
   <div className="shcGameAltitudeRegion" role="group" aria-label="Jump and altitude">
    <Hold label="Jump / Up" icon="⇧" keyName="Space"/>
    <Hold label="Down" icon="⇩" keyName="c"/>
   </div>
  </div>
  <p className="shcGameControlsHint">Hold arrows to move · drag inside the scene to look around · Exit returns to HudHud.</p>
 </div>;
}
