"use client";
import {useEffect,useLayoutEffect,useRef,useState,type RefObject,type CSSProperties,type ReactNode,type PointerEvent as ReactPointerEvent,type KeyboardEvent as ReactKeyboardEvent} from "react";
import {hudHudSpeechShelfNext,hudHudSpeechShelfHeight,hudHudSpeechShelfRelease,type HudHudShelfMode} from "../lib/hudhud-speech-shelf.mjs";
type Props={children:ReactNode;historyRef:RefObject<HTMLElement|null>;onExplanationExpand?:(desired?:boolean)=>void;explanationExpanded?:boolean};
type Grip={id:number;startX:number;startY:number;startHeight:number;parentHeight:number;from:HudHudShelfMode;lastY:number;lastAt:number;velocityY:number};
/** Independent, absolute overlay: only the actual grip opens it. */
export default function HudHudSpeechShelf({children,historyRef,onExplanationExpand,explanationExpanded=false}:Props){
 const [mode,setMode]=useState<HudHudShelfMode>("hidden");
 const [dragHeight,setDragHeight]=useState<number|null>(null);
 const [expanded,setExpanded]=useState(false);
 const sheet=useRef<HTMLElement>(null),grip=useRef<Grip|null>(null);
 const previousMode=useRef<HudHudShelfMode>("hidden");
 const close=()=>{grip.current=null;setDragHeight(null);setMode("hidden")};
 useEffect(()=>{
  const host=sheet.current?.closest(".hhPanes");if(!host)return;
  const moveTo=(e:Event)=>{if((e as CustomEvent).detail==="hidden")close()};
  const sync=()=>setExpanded(host instanceof HTMLElement&&(host.dataset.expandedPane==="bottom"||host.dataset.focusPane==="bottom"||host.dataset.chatFull==="true"));
  const observer=new MutationObserver(sync);observer.observe(host,{attributes:true,attributeFilter:["data-expanded-pane","data-focus-pane","data-chat-full","data-user-split"]});sync();
  host.addEventListener("hudhud:shelf",moveTo);
  return()=>{host.removeEventListener("hudhud:shelf",moveTo);observer.disconnect()};
 },[]);
 useLayoutEffect(()=>{
  for(const child of Array.from(sheet.current?.children||[])){
   if(child instanceof HTMLElement&&!child.classList.contains("shcSpeechShelfGrip")){child.inert=mode==="hidden";child.hidden=mode==="hidden";}
  }
 },[mode,children]);
 useEffect(()=>{
  const opening=previousMode.current==="hidden"&&mode!=="hidden";previousMode.current=mode;
  if(!opening)return;
  const scroller=historyRef.current;
  if(scroller)scroller.scrollTop=scroller.scrollHeight;
  const frame=window.requestAnimationFrame(()=>{
   if(scroller)scroller.scrollTo({top:scroller.scrollHeight,behavior:"instant"});
   sheet.current?.dispatchEvent(new Event("hudhud:history-overlay-opened"));
  });
  return()=>window.cancelAnimationFrame(frame);
 },[mode,historyRef]);
 const toggleConversation=()=>{
  if(onExplanationExpand){onExplanationExpand();return}
  sheet.current?.closest(".hhPanes")?.dispatchEvent(new Event("hudhud:toggle-conversation-pane"));
 };
 const pointerDown=(event:ReactPointerEvent<HTMLDivElement>)=>{
  if(!event.isPrimary||event.pointerType==="mouse"&&event.button!==0)return;
  event.preventDefault();event.stopPropagation();
  const shelf=event.currentTarget.parentElement;if(!shelf)return;
  grip.current={id:event.pointerId,startX:event.clientX,startY:event.clientY,startHeight:shelf.getBoundingClientRect().height,
   parentHeight:shelf.parentElement?.getBoundingClientRect().height||shelf.clientHeight,from:mode,lastY:event.clientY,lastAt:event.timeStamp,velocityY:0};
  try{event.currentTarget.setPointerCapture(event.pointerId)}catch{}
 };
 const pointerMove=(event:ReactPointerEvent<HTMLDivElement>)=>{
  const current=grip.current;if(!current||event.pointerId!==current.id)return;
  event.stopPropagation();
  const dx=event.clientX-current.startX,dy=event.clientY-current.startY,elapsed=event.timeStamp-current.lastAt;
  if(elapsed>0){current.velocityY=(event.clientY-current.lastY)/elapsed;current.lastY=event.clientY;current.lastAt=event.timeStamp}
  if(Math.abs(dy)<8||Math.abs(dy)<Math.abs(dx)*1.35)return;
  setDragHeight(Math.max(44,hudHudSpeechShelfHeight(current.startHeight,dy,current.parentHeight)));
 };
 const pointerUp=(event:ReactPointerEvent<HTMLDivElement>)=>{
  const current=grip.current;if(!current||event.pointerId!==current.id)return;
  grip.current=null;setDragHeight(null);
  const elapsed=event.timeStamp-current.lastAt;
  const velocity=elapsed>120?0:elapsed>8&&Math.abs(event.clientY-current.lastY)>2?(event.clientY-current.lastY)/elapsed:current.velocityY;
  setMode(hudHudSpeechShelfRelease(current.from,event.clientX-current.startX,event.clientY-current.startY,velocity));
  try{event.currentTarget.releasePointerCapture(event.pointerId)}catch{}
  event.stopPropagation();
 };
 const pointerCancel=()=>{grip.current=null;setDragHeight(null)};
 // Accessible keyboard equivalent on the actual handle only.
 const keyDown=(event:ReactKeyboardEvent<HTMLDivElement>)=>{
  if(!["ArrowUp","ArrowDown","Home","End","Escape"].includes(event.key))return;
  event.preventDefault();event.stopPropagation();
  if(event.key==="Escape"||event.key==="Home")close();
  else if(event.key==="End")setMode("full");
  else setMode(current=>hudHudSpeechShelfNext(current,event.key==="ArrowUp"?-70:70));
 };
 const paneExpanded=onExplanationExpand?explanationExpanded:expanded;
 return <>
  <div className="shcChatViewControls" data-explanation-grip={false} role="group" aria-label="Speech view controls" onClick={event=>event.stopPropagation()}>
   <button type="button" className="shcChatSplitArrow" aria-label={paneExpanded?"Restore equal visual and speech panes":"Expand speech pane"} aria-expanded={paneExpanded} title={paneExpanded?"Restore equal panes":"Expand speech"} onClick={toggleConversation}>{paneExpanded?"↓":"↑"}</button>
   {mode!=="hidden"&&<button type="button" aria-label="Close conversation overlay" title="Close conversation overlay" onClick={close}>×</button>}
  </div>
  <section className="shcSpeechShelf" data-mode={mode} data-explanation-grip={false} ref={sheet}
   data-dragging={dragHeight!==null?"true":"false"}
   style={dragHeight!==null?({"--shc-shelf-drag-height":dragHeight+"px"} as CSSProperties):undefined}
   role="region" aria-label="Conversation history overlay. Drag the handle up or down.">
   <div className="shcSpeechShelfGrip" role="slider" tabIndex={0}
    aria-label="Drag to open or close conversation history" aria-orientation="vertical"
    aria-valuemin={0} aria-valuemax={2} aria-valuenow={mode==="hidden"?0:mode==="half"?1:2}
    aria-valuetext={mode==="hidden"?"Hidden":mode==="half"?"Half open":"Expanded"}
    onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerCancel}
    onLostPointerCapture={pointerCancel} onKeyDown={keyDown}>
    <span className="shcSpeechShelfGripLine" aria-hidden="true"/>
   </div>
   {children}
  </section>
 </>;
}
