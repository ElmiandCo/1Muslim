"use client";
import {useCallback,useEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from "react";
import {ChevronDown,ChevronUp,History,Mic,RefreshCw,RotateCcw,Send} from "lucide-react";
import type {HudHudLine} from "../hudhud/HudHudFocusStage";

type Card="media"|"speech"|"details";
const DEFAULT:Card[]=["media","speech","details"];
const same=(value:unknown):value is Card[]=>Array.isArray(value)&&value.length===3&&DEFAULT.every(card=>value.includes(card));
const slotOf=(order:Card[],kind:Card)=>order.indexOf(kind)+1;
const rowSize=(kind:Card,detailExpanded:boolean,detailsCollapsed:boolean)=>{
 if(kind==="media")return "minmax(230px, 1fr)";
 if(kind==="speech")return "132px";
 return detailsCollapsed?"64px":detailExpanded?"minmax(320px, 1.1fr)":"minmax(215px, .86fr)";
};
export function useThreeHomeCards(scope:string){
 const [order,setOrder]=useState<Card[]>(DEFAULT);
 const [detailExpanded,setDetailExpanded]=useState(false);
 const [detailsCollapsed,setDetailsCollapsed]=useState(false);
 const [mediaExpanded,setMediaExpanded]=useState(false);
 const key="1muslim:home:three-card-order:v1:"+scope;
 useEffect(()=>{
  try{const saved=JSON.parse(localStorage.getItem(key)||"null");setOrder(same(saved)?saved:DEFAULT)}
  catch{setOrder(DEFAULT)}
 },[key]);
 const reorder=useCallback((kind:Card,index:number)=>{
  setOrder(previous=>{
   const next=previous.filter(card=>card!==kind);
   next.splice(Math.max(0,Math.min(2,index)),0,kind);
   try{localStorage.setItem(key,JSON.stringify(next))}catch{}
   return next;
  });
 },[key]);
 const move=useCallback((kind:Card,delta:number)=>reorder(kind,slotOf(order,kind)-1+delta),[order,reorder]);
 const style={
  "--three-card-rows":order.map(card=>rowSize(card,detailExpanded,detailsCollapsed)).join(" "),
  "--three-media-slot":slotOf(order,"media"),
  "--three-speech-slot":slotOf(order,"speech"),
  "--three-details-slot":slotOf(order,"details")
 } as CSSProperties;
 return {order,reorder,move,style,detailExpanded,setDetailExpanded,detailsCollapsed,setDetailsCollapsed,mediaExpanded,setMediaExpanded};
}
type ThreeLayout=ReturnType<typeof useThreeHomeCards>;
export function ThreeCardReorderGrip({kind,layout}:{kind:Card;layout:ThreeLayout}){
 const start=useRef<{x:number;y:number}|null>(null);
 const onDown=(event:ReactPointerEvent<HTMLButtonElement>)=>{
  if(event.button!==0)return;
  start.current={x:event.clientX,y:event.clientY};
  event.currentTarget.setPointerCapture(event.pointerId);
  event.stopPropagation();
 };
 const onUp=(event:ReactPointerEvent<HTMLButtonElement>)=>{
  const from=start.current;start.current=null;
  if(!from)return;
  if(Math.hypot(event.clientX-from.x,event.clientY-from.y)<12)return;
  const host=event.currentTarget.closest(".hhPanes[data-three-cards=true]");
  const panels=Array.from(host?.querySelectorAll<HTMLElement>("[data-three-panel]")||[])
   .filter(el=>el.parentElement===host)
   .sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top);
  if(panels.length!==3)return;
  let target=0,best=Infinity;
  panels.forEach((el,index)=>{const rect=el.getBoundingClientRect();const distance=Math.abs((rect.top+rect.bottom)/2-event.clientY);if(distance<best){best=distance;target=index}});
  layout.reorder(kind,target);
 };
 return <div className="hhThreeGrip" role="group" aria-label={"Move "+kind+" card"}>
  <button type="button" className="hhThreeDragButton" title="Drag to reorder; use Up or Down to move" aria-label={"Drag "+kind+" card to reorder"} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={()=>start.current=null} onClick={event=>event.stopPropagation()}>⠿</button>
  <button type="button" aria-label={"Move "+kind+" card up"} onClick={event=>{event.stopPropagation();layout.move(kind,-1)}} disabled={layout.order[0]===kind}>↑</button>
  <button type="button" aria-label={"Move "+kind+" card down"} onClick={event=>{event.stopPropagation();layout.move(kind,1)}} disabled={layout.order[2]===kind}>↓</button>
 </div>;
}
type ThirdProps={
 question:string;heardText:string;liveTranscript:string;answer:string;busy:boolean;night:boolean;
 onAsk?:(text:string)=>void;onMicrophone?:()=>void;layout:ThreeLayout;
};
export function HudHudHomeThirdCard({question,heardText,liveTranscript,answer,busy,night,onAsk,onMicrophone,layout}:ThirdProps){
 const [draft,setDraft]=useState("");
 const [cleared,setCleared]=useState(false);
 const [historyOpen,setHistoryOpen]=useState(false);
 const [history,setHistory]=useState<string[]>([]);
 const questionText=(question||heardText).trim();
 const userText=(liveTranscript||questionText).trim();
 useEffect(()=>{setCleared(false)},[questionText,answer]);
 useEffect(()=>{
  if(!questionText)return;
  setHistory(previous=>[questionText,...previous.filter(item=>item!==questionText)].slice(0,6));
 },[questionText]);
 const ask=(value:string)=>{
  const trimmed=value.trim().slice(0,900);
  if(!trimmed||busy||!onAsk)return;
  setCleared(false);setDraft("");onAsk(trimmed);
 };
 const touch=useRef<{distance:number;at:number}|null>(null);
 const lastTap=useRef(0);
 const onTouchStart=(event:React.TouchEvent)=>{
  if(event.touches.length!==2)return;
  const [a,b]=[event.touches[0],event.touches[1]];
  touch.current={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),at:Date.now()};
 };
 const onTouchEnd=(event:React.TouchEvent)=>{
  if(touch.current&&event.changedTouches.length){
   const t=touch.current;touch.current=null;
   if(event.touches.length===1&&event.changedTouches.length===1){
    const remaining=event.touches[0],ended=event.changedTouches[0];
    if(Math.abs(Math.hypot(remaining.clientX-ended.clientX,remaining.clientY-ended.clientY)-t.distance)>32){
     layout.setDetailExpanded(state=>!state);
    }
   }
  }
  if(event.target instanceof Element&&event.target.closest("button,input,form,textarea,a,.hhThreeGrip"))return;
  if(event.touches.length>0||event.changedTouches.length!==1)return;
  const now=Date.now();
  if(now-lastTap.current<330){layout.setDetailExpanded(state=>!state);lastTap.current=0}
  else lastTap.current=now;
 };
 return <section className="hhThirdCard" data-three-panel="details" data-expanded={layout.detailExpanded} data-collapsed={layout.detailsCollapsed} data-night={night} aria-label="Conversation and request card"
  onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onDoubleClick={event=>{if(!(event.target instanceof Element&&event.target.closest("button,input,textarea,form,a")))layout.setDetailExpanded(x=>!x)}}>
  <header className="hhThirdCardHeader">
   <ThreeCardReorderGrip kind="details" layout={layout}/>
   <span className="hhThirdCardSpacer" aria-hidden="true"/>
   <button type="button" title="Clear conversation in this card" aria-label="Reset conversation card" onClick={()=>{setCleared(true);setDraft("");setHistoryOpen(false)}}><RotateCcw size={18}/></button>
   <button type="button" title="Refresh latest question" aria-label="Refresh latest question" onClick={()=>ask(questionText)} disabled={!questionText||busy||!onAsk}><RefreshCw size={18}/></button>
   <button type="button" title="Recent topics" aria-label="Recent topics" aria-expanded={historyOpen} onClick={()=>{layout.setDetailsCollapsed(false);setHistoryOpen(v=>!v)}}><History size={18}/></button>
   <button type="button" aria-label={layout.detailsCollapsed?"Expand conversation card":"Collapse conversation card"} aria-expanded={!layout.detailsCollapsed} onClick={()=>layout.setDetailsCollapsed(x=>!x)}>{layout.detailsCollapsed?<ChevronUp size={20}/>:<ChevronDown size={20}/>}</button>
  </header>
  {!layout.detailsCollapsed&&<div className="hhThirdCardContent">
   {historyOpen&&<nav className="hhThirdCardHistory" aria-label="Recent questions">{history.map(item=><button key={item} type="button" onClick={()=>ask(item)} disabled={busy||!onAsk}>{item}</button>)}{!history.length&&<span>No recent questions yet</span>}</nav>}
   <div className="hhThirdCardThread" aria-live="polite">
    {!cleared&&userText&&<article className="hhThirdBubble hhThirdUser"><small>You</small><p>{userText}</p></article>}
    {!cleared&&answer&&<article className="hhThirdBubble hhThirdAssistant"><small>Response</small><p>{answer}</p></article>}
    {!cleared&&busy&&<p className="hhThirdBusy" role="status">Preparing your response…</p>}
    {(cleared||(!userText&&!answer))&&!busy&&<p className="hhThirdEmpty">Your conversation will appear here. Speak or ask a question below.</p>}
   </div>
   <form className="hhThirdComposer" onSubmit={event=>{event.preventDefault();ask(draft)}}>
    {onMicrophone&&<button type="button" onClick={onMicrophone} aria-label="Speak your question"><Mic size={18}/></button>}
    <input aria-label="Ask a question" placeholder="Ask anything…" value={draft} maxLength={900} onChange={event=>setDraft(event.target.value)}/>
    <button type="submit" disabled={!draft.trim()||busy||!onAsk} aria-label="Send question"><Send size={18}/></button>
   </form>
  </div>}
 </section>;
}
