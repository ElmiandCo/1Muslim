"use client";
import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from "react";
import {gameAnalogVector,type GameAnalogVector} from "../lib/game-analog-motion";
import {sendHudHudGameControl,type HudHudGameControl} from "../lib/hudhud-game-intent";

type GameKey=Extract<HudHudGameControl,{type:"key"}>["key"];
type GameAction=Extract<HudHudGameControl,{type:"action"}>["action"];
const ZERO:GameAnalogVector={x:0,y:0};

/** Holdable altitude controls; releasing a pointer must always release the key. */
function Hold({label,icon,keyName}:{label:string;icon:string;keyName:GameKey}){
 const down=useRef(false);
 const press=()=>{if(down.current)return;down.current=true;sendHudHudGameControl({type:"key",key:keyName,down:true})};
 const release=()=>{if(!down.current)return;down.current=false;sendHudHudGameControl({type:"key",key:keyName,down:false})};
 useEffect(()=>()=>release(),[]);
 const onDown=(event:PointerEvent<HTMLButtonElement>)=>{if(event.button!==0)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);press()};
 const onKeyDown=(event:KeyboardEvent<HTMLButtonElement>)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();press()}};
 const onKeyUp=(event:KeyboardEvent<HTMLButtonElement>)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();release()}};
 return <button type="button" className="shcGameAltitudeButton" aria-label={label} title={label}
  onPointerDown={onDown} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
  onKeyDown={onKeyDown} onKeyUp={onKeyUp} onBlur={release}>
  <span aria-hidden="true">{icon}</span><small>{label}</small>
 </button>;
}

/** Compact pricing-tile action buttons, not an overlay on the game picture. */
/** Pricing-style game tile. Boost latches visually; Blaster fires once per tap. */
function Action({label,icon,action}:{label:string;icon:string;action:"boost"|"fire"}){
 const [boostSelected,setBoostSelected]=useState(false);
 const selected=action==="boost"&&boostSelected;
 return <button type="button" className={"shcGameTierButton"+(selected?" shcGameTierSelected":"")}
  aria-label={action==="boost"?(selected?"Turn off boost":"Turn on boost"):"Fire blaster once"}
  aria-pressed={action==="boost"?selected:undefined}
  onClick={()=>{
   sendHudHudGameControl({type:"action",action});
   if(action==="boost")setBoostSelected(current=>!current);
  }}>
  <span className="shcGameTierIcon" aria-hidden="true">{icon}</span>
  <strong>{label}</strong>
  {action==="boost"&&<small className="shcGameBoostIndicator">{selected?"3× ON":"Tap to boost"}</small>}
  {action==="fire"&&<small className="shcGameBoostIndicator">Tap to fire</small>}
 </button>;
}

/** True pressure-sensitive analog movement, lifted from the actual game's
 * on-screen stick and moved BELOW the canvas. Touch or mouse is bounded in a
 * circle, with smooth proportional forward/sideways speed and dead-zone.
 */
function AnalogStick(){
 const [position,setPosition]=useState<GameAnalogVector>(ZERO);
 const pointer=useRef<number|null>(null);
 const heldArrows=useRef(new Set<string>());
 const neutral=()=>{
  pointer.current=null;
  heldArrows.current.clear();
  setPosition(ZERO);
  sendHudHudGameControl({type:"analog",x:0,y:0,active:false});
 };
 useEffect(()=>{
  const onBlur=()=>neutral();
  const onHidden=()=>{if(document.hidden)neutral()};
  window.addEventListener("blur",onBlur);
  document.addEventListener("visibilitychange",onHidden);
  return()=>{
   window.removeEventListener("blur",onBlur);
   document.removeEventListener("visibilitychange",onHidden);
   sendHudHudGameControl({type:"analog",x:0,y:0,active:false});
  };
 },[]);
 const update=(event:PointerEvent<HTMLDivElement>)=>{
  if(pointer.current!==event.pointerId)return;
  const rect=event.currentTarget.getBoundingClientRect();
  const vector=gameAnalogVector(event.clientX-(rect.left+rect.width/2),
   event.clientY-(rect.top+rect.height/2),Math.min(rect.width,rect.height)*.36);
  setPosition(vector);
  sendHudHudGameControl({type:"analog",...vector,active:true});
 };
 const begin=(event:PointerEvent<HTMLDivElement>)=>{
  if(event.button!==0||pointer.current!==null)return;
  event.preventDefault();
  pointer.current=event.pointerId;
  event.currentTarget.setPointerCapture(event.pointerId);
  update(event);
 };
 const finish=(event:PointerEvent<HTMLDivElement>)=>{
  if(pointer.current!==event.pointerId)return;
  neutral();
  if(event.currentTarget.hasPointerCapture(event.pointerId))
   event.currentTarget.releasePointerCapture(event.pointerId);
 };
 const keyboardVector=()=>{
  const arrows=heldArrows.current;
  const x=Number(arrows.has("ArrowRight"))-Number(arrows.has("ArrowLeft"));
  const y=Number(arrows.has("ArrowDown"))-Number(arrows.has("ArrowUp"));
  const magnitude=Math.max(1,Math.hypot(x,y));
  const vector={x:x/magnitude,y:y/magnitude};
  setPosition(vector);
  sendHudHudGameControl({type:"analog",...vector,active:arrows.size>0});
 };
 const keyDown=(event:KeyboardEvent<HTMLDivElement>)=>{
  if(!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(event.key))return;
  event.preventDefault();
  if(pointer.current!==null)return;
  heldArrows.current.add(event.key);keyboardVector();
 };
 const keyUp=(event:KeyboardEvent<HTMLDivElement>)=>{
  if(!heldArrows.current.has(event.key))return;
  event.preventDefault();
  heldArrows.current.delete(event.key);
  if(heldArrows.current.size===0)neutral();else keyboardVector();
 };
 return <div className="shcGameJoystick" role="group" tabIndex={0} aria-label="Analog movement joystick, drag to move at variable speed or use arrow keys"
  onPointerDown={begin} onPointerMove={update} onPointerUp={finish}
  onPointerCancel={finish} onLostPointerCapture={finish}
  onKeyDown={keyDown} onKeyUp={keyUp} onBlur={neutral}>
  <span className="shcGameJoystickInner" aria-hidden="true"/>
  <span className="shcGameJoystickThumb" aria-hidden="true"
    style={{transform:"translate(calc(-50% + "+Math.round(position.x*27)+"px),calc(-50% + "+Math.round(position.y*27)+"px))"}}/>
 </div>;
}

export default function HudHudGameControls({onExit}:{onExit:()=>void}){
 const exit=()=>{
  sendHudHudGameControl({type:"analog",x:0,y:0,active:false});
  onExit();
 };
 return <div className="shcGameControls" role="group" aria-label="1Muslim game controls in the original membership pricing area">
  <Action label="Boost" icon="⚡" action="boost"/>
  <Action label="Blaster" icon="✦" action="fire"/>
  <section className="shcGameTierButton shcGameAnalogTile" aria-label="Analog movement control">
   <button type="button" className="shcGameExit" onClick={exit} aria-label="Exit game" title="Exit game">×</button>
   <AnalogStick/>
   <span className="shcGameAnalogCaption">Move</span>
  </section>
 </div>;
}
