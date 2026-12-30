"use client";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type ChangeEvent,type CSSProperties} from "react";

type Card="media"|"speech"|"details";
const DEFAULT:Card[]=["media","speech","details"];
const same=(value:unknown):value is Card[]=>Array.isArray(value)&&value.length===3&&DEFAULT.every(card=>value.includes(card));
const slotOf=(order:Card[],kind:Card)=>order.indexOf(kind)+1;
const rowSize=(kind:Card,detailExpanded:boolean,detailsCollapsed:boolean)=>{
 if(kind==="media")return "minmax(230px, 1fr)";
 if(kind==="speech")return "142px";
 return detailsCollapsed?"58px":detailExpanded?"minmax(330px, 1.2fr)":"minmax(215px, .86fr)";
};
type BeforeMove={rects:Map<Card,DOMRect>;kind:Card;root:HTMLElement};
function threePanelRoot(scope:string){
 return Array.from(document.querySelectorAll<HTMLElement>('.hhPanes[data-three-cards="true"]'))
  .find(root=>root.dataset.threeScope===scope);
}
function panels(root:HTMLElement){
 return Array.from(root.children).filter((child):child is HTMLElement=>child instanceof HTMLElement)
  .filter(child=>child.dataset.threePanel!==undefined);
}
export function useThreeHomeCards(scope:string){
 const [order,setOrder]=useState<Card[]>(DEFAULT);
 const [detailExpanded,setDetailExpanded]=useState(false);
 const [detailsCollapsed,setDetailsCollapsed]=useState(false);
 const [mediaExpanded,setMediaExpanded]=useState(false);
 const pending=useRef<BeforeMove|null>(null);
 const key="1muslim:home:three-card-order:v1:"+scope;
 useEffect(()=>{
  try{const saved=JSON.parse(localStorage.getItem(key)||"null");setOrder(same(saved)?saved:DEFAULT)}
  catch{setOrder(DEFAULT)}
 },[key]);
 const reorder=useCallback((kind:Card,index:number)=>{
  const next=order.filter(card=>card!==kind);
  next.splice(Math.max(0,Math.min(2,index)),0,kind);
  if(next.every((item,i)=>order[i]===item))return;
  const root=threePanelRoot(scope);
  if(root){
   const rects=new Map<Card,DOMRect>();
   panels(root).forEach(node=>rects.set(node.dataset.threePanel as Card,node.getBoundingClientRect()));
   pending.current={rects,kind,root};
   root.dataset.reordering="true";
  }
  setOrder(next);
  try{localStorage.setItem(key,JSON.stringify(next))}catch{}
 },[order,key,scope]);
 const move=useCallback((kind:Card,delta:number)=>reorder(kind,slotOf(order,kind)-1+delta),[order,reorder]);
 useLayoutEffect(()=>{
  const work=pending.current;
  if(!work)return;
  pending.current=null;
  const {root,rects,kind}=work;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for(const node of panels(root)){
   const previous=rects.get(node.dataset.threePanel as Card);
   if(!previous)continue;
   const current=node.getBoundingClientRect();
   const dx=previous.left-current.left,dy=previous.top-current.top;
   if(reduced||Math.abs(dx)<1&&Math.abs(dy)<1)continue;
   node.animate([
    {transform:`translate3d(${dx}px,${dy}px,0)`,filter:"brightness(1.05)"},
    {transform:"translate3d(0,0,0)",filter:"brightness(1)"}
   ],{duration:590,easing:"cubic-bezier(.18,.82,.18,1)",fill:"both"});
  }
  const moved=panels(root).find(node=>node.dataset.threePanel===kind);
  if(moved&&!reduced){
   const current=moved.getBoundingClientRect();
   const old=rects.get(kind);
   const headingOffset=120;
   // Follow the moved card only when a swipe or arrow would carry it outside
   // the safe viewport. Don't jump away from a card already fully in view.
   if(old&&Math.abs(current.top-old.top)>90&&
     (current.top<headingOffset||current.bottom>window.innerHeight-80)){
    const dy=current.top<headingOffset?current.top-headingOffset:current.bottom-(window.innerHeight-80);
    window.scrollBy({top:Math.max(-175,Math.min(175,dy)),behavior:"smooth"});
   }
  }
  const timer=window.setTimeout(()=>{delete root.dataset.reordering},640);
  return()=>window.clearTimeout(timer);
 },[order]);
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
 return <div className="hhThreeGrip" role="group" aria-label={"Rearrange "+kind+" card"}>
  <button type="button" aria-label={"Move "+kind+" card up"} onClick={event=>{event.stopPropagation();layout.move(kind,-1)}}
   disabled={layout.order[0]===kind} title="Move card up">↑</button>
  <button type="button" aria-label={"Move "+kind+" card down"} onClick={event=>{event.stopPropagation();layout.move(kind,1)}}
   disabled={layout.order[2]===kind} title="Move card down">↓</button>
 </div>;
}
const MAX_IMAGE=10*1024*1024;
type ThirdProps={
 question:string;heardText:string;liveTranscript:string;answer:string;busy:boolean;night:boolean;
 onAsk?:(text:string)=>void;layout:ThreeLayout;
};
export function HudHudHomeThirdCard({question,heardText,liveTranscript,answer,busy,night,onAsk,layout}:ThirdProps){
 const [draft,setDraft]=useState("");
 const [cleared,setCleared]=useState(false);
 const [historyOpen,setHistoryOpen]=useState(false);
 const [history,setHistory]=useState<string[]>([]);
 const [photo,setPhoto]=useState<File|null>(null);
 const [preview,setPreview]=useState("");
 const [notice,setNotice]=useState("");
 const fileInput=useRef<HTMLInputElement>(null);
 const questionText=(question||heardText).trim();
 const userText=(liveTranscript||questionText).trim();
 useEffect(()=>{setCleared(false)},[questionText,answer]);
 useEffect(()=>{
  if(!questionText)return;
  setHistory(previous=>[questionText,...previous.filter(item=>item!==questionText)].slice(0,6));
 },[questionText]);
 const ask=(value:string)=>{
  if(photo){setNotice("Remove the photo to send text. Image sending is not connected here yet.");return}
  const trimmed=value.trim().slice(0,900);
  if(!trimmed||busy||!onAsk)return;
  setCleared(false);setDraft("");setNotice("");onAsk(trimmed);
 };
 useEffect(()=>{
  if(!photo){setPreview("");return}
  const objectUrl=URL.createObjectURL(photo);
  setPreview(objectUrl);
  return()=>URL.revokeObjectURL(objectUrl);
 },[photo]);
 const attach=(event:ChangeEvent<HTMLInputElement>)=>{
  const chosen=event.target.files?.[0];
  event.target.value="";
  if(!chosen)return;
  if(!chosen.type.startsWith("image/")||chosen.size>MAX_IMAGE){setNotice("Choose an image under 10 MB.");return}
  setPhoto(chosen);setNotice("Photo preview only. Image sending is not connected here yet.");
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
   <button type="button" title="Clear conversation in this card" aria-label="Reset conversation card" onClick={()=>{setCleared(true);setDraft("");setHistoryOpen(false)}}><span aria-hidden="true">↶</span></button>
   <button type="button" title="Refresh latest question" aria-label="Refresh latest question" onClick={()=>ask(questionText)} disabled={!questionText||busy||!onAsk}><span aria-hidden="true">↻</span></button>
   <button type="button" title="Recent topics" aria-label="Recent topics" aria-expanded={historyOpen} onClick={()=>{layout.setDetailsCollapsed(false);setHistoryOpen(v=>!v)}}><span aria-hidden="true">◷</span></button>
   <button type="button" aria-label={layout.detailsCollapsed?"Expand conversation card":"Collapse conversation card"} aria-expanded={!layout.detailsCollapsed} onClick={()=>layout.setDetailsCollapsed(x=>!x)}>{layout.detailsCollapsed?<span aria-hidden="true">⌃</span>:<span aria-hidden="true">⌄</span>}</button>
  </header>
  {!layout.detailsCollapsed&&<div className="hhThirdCardContent">
   {historyOpen&&<nav className="hhThirdCardHistory" aria-label="Recent questions">{history.map(item=><button key={item} type="button" onClick={()=>ask(item)} disabled={busy||!onAsk}>{item}</button>)}{!history.length&&<span>No recent questions yet</span>}</nav>}
   <div className="hhThirdCardThread" aria-live="polite">
    {!cleared&&userText&&<article className="hhThirdBubble hhThirdUser"><small>You</small><p>{userText}</p></article>}
    {!cleared&&answer&&<article className="hhThirdBubble hhThirdAssistant"><small>Response</small><p>{answer}</p></article>}
    {!cleared&&busy&&<p className="hhThirdBusy" role="status">Preparing your response…</p>}
    {(cleared||(!userText&&!answer))&&!busy&&<p className="hhThirdEmpty">Your conversation will appear here. Speak or ask a question below.</p>}
   </div>
   {photo&&<div className="hhThirdPhotoPreview">
    {preview&&<img src={preview} alt="Selected photo preview"/>}
    <span title={photo.name}>Photo preview</span>
    <button type="button" aria-label="Remove photo" onClick={()=>{setPhoto(null);setNotice("")}}>×</button>
   </div>}
   {notice&&<small className="hhThirdPhotoNotice" role="status">{notice}</small>}
   <form className="hhThirdComposer" onSubmit={event=>{event.preventDefault();ask(draft)}}>
    <button type="button" className="hhThirdPhotoAdd" aria-label="Add a photo" onClick={()=>fileInput.current?.click()}>＋</button>
    <input ref={fileInput} type="file" accept="image/*" hidden onChange={attach} aria-label="Choose a photo"/>
    <input aria-label="Ask a question" placeholder="Ask anything…" value={draft} maxLength={900} onChange={event=>setDraft(event.target.value)}/>
    <button type="submit" disabled={!draft.trim()||busy||!onAsk||!!photo} aria-label="Send question"><span aria-hidden="true">➤</span></button>
   </form>
  </div>}
 </section>;
}
