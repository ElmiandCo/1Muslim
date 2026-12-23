"use client";

import {useEffect,useLayoutEffect,useRef,useState,type RefObject,type CSSProperties,type ReactNode,type PointerEvent as ReactPointerEvent,type TouchEvent as ReactTouchEvent,type KeyboardEvent as ReactKeyboardEvent} from "react";
import {hudHudSpeechShelfNext,hudHudSpeechShelfHeight,type HudHudShelfMode} from "../lib/hudhud-speech-shelf.mjs";

type Props={children:ReactNode;historyRef:RefObject<HTMLElement|null>;onReviewSwipe?:(direction:number)=>void;onExplanationExpand?:(desired?:boolean)=>void;explanationExpanded?:boolean};
type Grip={id:number;startY:number;startHeight:number;parentHeight:number;from:HudHudShelfMode};
type Touch={x:number;y:number;scrollTop:number;from:HudHudShelfMode};

/** Bottom sheet OVER existing live speech, not a new Home panel.
 * It moves only inside the Command Center speech viewport. The photo,
 * prices, mic, composer, and the Command Center itself never shift.
 */
export default function HudHudSpeechShelf({children,historyRef,onReviewSwipe,onExplanationExpand,explanationExpanded=false}:Props){
 // Never reveal live speech or chat on landing. Only a deliberate gesture opens it.
 const [mode,setMode]=useState<HudHudShelfMode>("hidden");
 const [dragHeight,setDragHeight]=useState<number|null>(null);
 const [expanded,setExpanded]=useState(false);
 // Dismissing the overlay exposes the same reading surface, not a different
 // composer or pane detent. Keep the actual scroll/keyboard geometry intact.
 const [inlineReading,setInlineReading]=useState(false);
 const openedOnce=useRef(false);
 const explanationGrip=Boolean(onExplanationExpand&&mode==="hidden");
 const previousMode=useRef<HudHudShelfMode>("hidden");
 const sheet=useRef<HTMLElement>(null);
 useEffect(()=>{
  const host=sheet.current?.closest(".hhPanes");if(!host)return;
  const moveTo=(e:Event)=>{
   const value=(e as CustomEvent).detail;
   if(value==="full"||value==="half"||value==="hidden"){
    grip.current=null;touch.current=null;setDragHeight(null);setInlineReading(false);setMode(value);
   }
  };
  const sync=()=>setExpanded(host instanceof HTMLElement&&(host.dataset.expandedPane==="bottom"||host.dataset.focusPane==="bottom"||host.dataset.chatFull==="true"));
  const observer=new MutationObserver(sync);observer.observe(host,{attributes:true,attributeFilter:["data-expanded-pane","data-focus-pane","data-chat-full","data-user-split"]});sync();
  host.addEventListener("hudhud:shelf",moveTo);
  return()=>{host.removeEventListener("hudhud:shelf",moveTo);observer.disconnect()};
 },[]);
 const grip=useRef<Grip|null>(null);
 const touch=useRef<Touch|null>(null);
 // Initial opening may start at the newest message. Subsequent detent
 // changes, overlay dismissal and exact-turn review never force the end.
 useLayoutEffect(()=>{
  if(mode==="hidden"||openedOnce.current)return;
  const scroller=historyRef.current;if(!scroller)return;
  openedOnce.current=true;scroller.scrollTop=scroller.scrollHeight;
 },[mode,historyRef,children]);
 useLayoutEffect(()=>{
  const host=sheet.current?.closest<HTMLElement>(".hhPanes");
  const leavingOpen=previousMode.current!==mode&&(mode==="hidden"||previousMode.current==="full"&&mode==="half");
  previousMode.current=mode;
  if(leavingOpen&&host&&(host.dataset.chatFull||host.dataset.expandedPane==="bottom"))host.dispatchEvent(new CustomEvent("hudhud:restore-chat-split",{detail:mode}));
  // Preserve the local unsent message and attachment across layout changes.
  // Hidden history/composer stay out of pointer and keyboard navigation.
  for(const child of Array.from(sheet.current?.children||[])){
   if(child instanceof HTMLElement&&!child.classList.contains("shcSpeechShelfGrip")){child.inert=mode==="hidden";child.hidden=mode==="hidden";}
  }
 },[mode,children]);
 const dismissOverlay=()=>{
  // No detent, split, scroll, input, speech or transcript changes here.
  setInlineReading(true);
 };
 const preserveInputFocus=(event:ReactPointerEvent<HTMLButtonElement>)=>{
  const active=document.activeElement;
  if(active instanceof HTMLElement&&active.matches("input,textarea,[contenteditable=true]")&&sheet.current?.closest(".hhPanes")?.contains(active))event.preventDefault();
 };
 const toggleConversation=()=>{
  const host=sheet.current?.closest(".hhPanes");if(!host)return;
  setInlineReading(false);host.dispatchEvent(new Event("hudhud:toggle-conversation-pane"));
 };
 // Full chat geometry is not a separate conversation. Leaving it must not
 // unmount the visible composer (and its unsent text or selected local photo).
 const move=(deltaY:number)=>{setInlineReading(false);setMode(current=>hudHudSpeechShelfNext(current,deltaY))};
 const pointerDown=(event:ReactPointerEvent<HTMLDivElement>)=>{
  if(event.pointerType==="mouse"&&event.button!==0)return;
  event.preventDefault();event.stopPropagation();
  const shelf=event.currentTarget.parentElement;
  if(!shelf)return;
  grip.current={id:event.pointerId,startY:event.clientY,
   startHeight:shelf.getBoundingClientRect().height,
   parentHeight:shelf.parentElement?.getBoundingClientRect().height||shelf.clientHeight,
   from:mode};
  try{event.currentTarget.setPointerCapture(event.pointerId)}catch{}
 };
 const pointerMove=(event:ReactPointerEvent<HTMLDivElement>)=>{
  const current=grip.current;
  if(!current||event.pointerId!==current.id)return;
  event.stopPropagation();
  if(explanationGrip){setDragHeight(Math.max(44,Math.min(64,44-(event.clientY-current.startY)*.16)));return}
  setDragHeight(Math.max(44,hudHudSpeechShelfHeight(current.startHeight,event.clientY-current.startY,current.parentHeight)));
 };
 const pointerUp=(event:ReactPointerEvent<HTMLDivElement>)=>{
  const current=grip.current;
  if(!current||event.pointerId!==current.id)return;
  grip.current=null;setDragHeight(null);
  const delta=event.clientY-current.startY;
  // A short tap on the tiny visible tab also reveals the drawer.
  if(explanationGrip){if(Math.abs(delta)<7)onExplanationExpand?.();else if(Math.abs(delta)>=32)onExplanationExpand?.(delta<0)}
  else {setInlineReading(false);if(Math.abs(delta)<7)setMode(current.from==="hidden"?"half":current.from==="half"?"full":"half");
   else setMode(hudHudSpeechShelfNext(current.from,delta));}
  try{event.currentTarget.releasePointerCapture(event.pointerId)}catch{}
  event.stopPropagation();
 };
 const pointerCancel=()=>{grip.current=null;setDragHeight(null)};
 const touchStart=(event:ReactTouchEvent<HTMLElement>)=>{
  const target=event.target;
  // The grip owns its pointer gesture; do not process it twice via touch.
  if(target instanceof Element&&target.closest(".shcSpeechShelfGrip,button,input,textarea,a"))return;
  const first=event.touches[0];if(!first)return;
  touch.current={x:first.clientX,y:first.clientY,scrollTop:historyRef.current?.scrollTop||0,from:mode};
 };
 const touchEnd=(event:ReactTouchEvent<HTMLElement>)=>{
  const first=touch.current,point=event.changedTouches[0];touch.current=null;
  const target=event.target;
  if(target instanceof Element&&target.closest(".shcSpeechShelfGrip,button,input,textarea,a"))return;
  if(!first||!point)return;
  const deltaY=point.clientY-first.y,deltaX=point.clientX-first.x;
  if(target instanceof Element&&target.closest(".shcChatViewControls"))return;
  if(Math.abs(deltaX)>58&&Math.abs(deltaX)>Math.abs(deltaY)*1.35){
   if(!onExplanationExpand)onReviewSwipe?.(deltaX<0?1:-1);return;
  }
  if(Math.abs(deltaY)<52||Math.abs(deltaY)<Math.abs(deltaX)*1.3)return;
  // A vertical gesture inside the transcript belongs to its scroll viewport,
  // including a long first/last message. Only the separate grip changes detents.
  if(target instanceof Element&&target.closest(".shcSpeechHistory"))return;
  if(first.from==="full"&&deltaY>0&&first.scrollTop>4)return;
  move(deltaY);
 };
 const keyDown=(event:ReactKeyboardEvent<HTMLDivElement>)=>{
  if(explanationGrip){if(["ArrowUp","ArrowDown","Enter"," ","Home","End"].includes(event.key)){event.preventDefault();event.stopPropagation();onExplanationExpand?.(event.key==="ArrowUp"||event.key==="End"?true:event.key==="ArrowDown"||event.key==="Home"?false:undefined)}return}
  if(event.key==="ArrowUp"){event.preventDefault();event.stopPropagation();move(-70)}
  else if(event.key==="ArrowDown"){event.preventDefault();event.stopPropagation();move(70)}
  else if(event.key==="Enter"||event.key===" "){
   event.preventDefault();event.stopPropagation();
   setMode(current=>current==="hidden"?"half":current==="half"?"full":"half");
  }
  else if(event.key==="Home"){event.preventDefault();event.stopPropagation();setMode(current=>current==="full"?"half":"hidden")}
  else if(event.key==="End"){event.preventDefault();event.stopPropagation();setMode("full")}
 };
 return <>
  <div className="shcChatViewControls" data-explanation-grip={explanationGrip} role="group" aria-label="Conversation view controls" onClick={event=>event.stopPropagation()}>
   <button type="button" className="shcChatSplitArrow" aria-label={expanded&&mode==="full"?"Restore equal visual and conversation panes":"Expand conversation pane"} aria-expanded={expanded&&mode==="full"} title={expanded&&mode==="full"?"Restore equal panes":"Expand conversation"} onClick={toggleConversation}>{expanded&&mode==="full"?"↓":"↑"}</button>
   {mode!=="hidden"&&!inlineReading&&<button type="button" aria-label="Close conversation overlay" title="Keep conversation in pane" onPointerDown={preserveInputFocus} onClick={dismissOverlay}>×</button>}
  </div>
  <section className="shcSpeechShelf" data-mode={mode} data-inline-reading={inlineReading} data-explanation-grip={explanationGrip} ref={sheet}
   data-dragging={dragHeight!==null?"true":"false"}
   style={dragHeight!==null?({"--shc-shelf-drag-height":dragHeight+"px"} as CSSProperties):undefined}
   role="region" aria-label="Earlier speech history. Swipe up to expand or down to hide."
   onTouchStart={touchStart} onTouchEnd={touchEnd} onTouchCancel={()=>{touch.current=null}}>
   <div className="shcSpeechShelfGrip" role="slider" tabIndex={0}
    aria-label={explanationGrip?"Expand or collapse explanation":"Open or close message history and controls"} aria-orientation="vertical"
    aria-valuemin={0} aria-valuemax={explanationGrip?1:2}
    aria-valuenow={explanationGrip?Number(explanationExpanded):mode==="hidden"?0:mode==="half"?1:2}
    aria-valuetext={explanationGrip?(explanationExpanded?"Expanded":"Collapsed"):mode==="hidden"?"Hidden":mode==="half"?"Half open":"Expanded"}
    onPointerDown={pointerDown} onPointerMove={pointerMove}
    onPointerUp={pointerUp} onPointerCancel={pointerCancel}
    onLostPointerCapture={pointerCancel} onKeyDown={keyDown}>
    <span className="shcSpeechShelfGripLine" aria-hidden="true"/>
   </div>
   {/* Existing hidden-mode display:none and inert keep the mounted draft private. */}
   {children}
  </section>
 </>;
}
