"use client";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from "react";
import {createClient} from "../../utils/supabase/client";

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
   ],{duration:590,easing:"cubic-bezier(.18,.82,.18,1)",fill:"none"});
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
 useEffect(()=>{
  const root=threePanelRoot(scope);
  if(!root||typeof IntersectionObserver==="undefined")return;
  const ratios=new Map<Card,number>();
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    const kind=(entry.target as HTMLElement).dataset.threePanel as Card|undefined;
    if(kind)ratios.set(kind,entry.intersectionRatio);
   }
   let focus:Card=order[0],best=-1;
   for(const kind of order){
    const ratio=ratios.get(kind)??0;
    if(ratio>best){best=ratio;focus=kind}
   }
   if(best>=0)root.dataset.threeFocus=focus;
  },{threshold:[0,0.25,0.5,0.75,1]});
  panels(root).forEach(node=>observer.observe(node));
  root.dataset.threeFocus=order[0];
  return()=>observer.disconnect();
 },[scope,order]);
 return {order,reorder,move,style,detailExpanded,setDetailExpanded,detailsCollapsed,setDetailsCollapsed,mediaExpanded,setMediaExpanded};
}
type ThreeLayout=ReturnType<typeof useThreeHomeCards>;
export function ThreeCardReorderGrip({kind,layout}:{kind:Card;layout:ThreeLayout}){
 const drag=useRef<{id:number;x:number;y:number;moved:boolean}|null>(null);
 const dragged=useRef(false);
 const drop=(event:ReactPointerEvent<HTMLDivElement>)=>{
  const start=drag.current;
  drag.current=null;
  dragged.current=Boolean(start?.moved);
  if(!start||!start.moved)return;
  const root=event.currentTarget.closest<HTMLElement>('.hhPanes[data-three-cards="true"]');
  if(!root)return;
  const hit=panels(root).find(node=>{
   const box=node.getBoundingClientRect();
   return event.clientY>=box.top&&event.clientY<=box.bottom;
  });
  const target=hit?.dataset.threePanel as Card|undefined;
  if(!target||target===kind)return;
  layout.reorder(kind,layout.order.indexOf(target));
 };
 return <div className="hhThreeGrip" role="group" aria-label={"Rearrange "+kind+" card"}
  onPointerDown={event=>{
   dragged.current=false;
   drag.current={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
   event.currentTarget.setPointerCapture(event.pointerId);
  }}
  onPointerMove={event=>{
   const start=drag.current;
   if(!start||start.id!==event.pointerId)return;
   if(Math.hypot(event.clientX-start.x,event.clientY-start.y)>12)start.moved=true;
  }}
  onPointerUp={drop} onPointerCancel={()=>{drag.current=null}}>
  <button type="button" aria-label={"Move "+kind+" card up"} onClick={event=>{event.stopPropagation();if(dragged.current){dragged.current=false;return}layout.move(kind,-1)}}
   disabled={layout.order[0]===kind} title="Move card up">↑</button>
  <button type="button" aria-label={"Move "+kind+" card down"} onClick={event=>{event.stopPropagation();if(dragged.current){dragged.current=false;return}layout.move(kind,1)}}
   disabled={layout.order[2]===kind} title="Move card down">↓</button>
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
 const [photo,setPhoto]=useState<File|null>(null);
 const [preview,setPreview]=useState("");
 const [notice,setNotice]=useState("");
 const [photoAnswer,setPhotoAnswer]=useState("");
 const [photoQuestion,setPhotoQuestion]=useState("");
 const [sendingPhoto,setSendingPhoto]=useState(false);
 const fileInput=useRef<HTMLInputElement>(null);
 const questionText=(question||heardText).trim();
 const userText=(liveTranscript||questionText).trim();
 useEffect(()=>{setCleared(false)},[questionText,answer]);
 useEffect(()=>{
  if(!questionText)return;
  setHistory(previous=>[questionText,...previous.filter(item=>item!==questionText)].slice(0,6));
 },[questionText]);
 const ask=(value:string)=>{
  const trimmed=value.trim().slice(0,900);
  if(photo){void sendPhoto(trimmed);return}
  if(!trimmed||busy||!onAsk)return;
  setPhotoAnswer("");setPhotoQuestion("");
  setCleared(false);setDraft("");onAsk(trimmed);
 };
 const attach=(event:React.ChangeEvent<HTMLInputElement>)=>{
  const file=event.target.files?.[0];
  event.target.value="";
  if(!file)return;
  if(!file.type.startsWith("image/")||file.size>20*1024*1024){setNotice("Choose a photo under 20 MB.");return}
  setPhoto(file);setNotice("");
 };
 useEffect(()=>{
  if(!photo){setPreview("");return}
  const url=URL.createObjectURL(photo);
  setPreview(url);
  return()=>URL.revokeObjectURL(url);
 },[photo]);
 const sendPhoto=async(value:string)=>{
  if(!photo||sendingPhoto||busy)return;
  const questionForPhoto=(value.trim()||"What is in this photo?").slice(0,900);
  setSendingPhoto(true);setNotice("");setCleared(false);
  try{
   const db=createClient();
   const {data:{user}}=await db.auth.getUser();
   if(!user||user.is_anonymous){setNotice("Sign in to send a photo with your question.");return}
   const id=crypto.randomUUID();
   const safeName=photo.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100)||"photo.jpg";
   const path=user.id+"/"+id+"/"+safeName;
   const uploaded=await db.storage.from("one-files-private").upload(path,photo,{contentType:photo.type||"application/octet-stream",upsert:false});
   if(uploaded.error)throw Error("The photo could not be saved.");
   const inserted=await db.from("one_files").insert({id,owner_id:user.id,name:photo.name.slice(0,180),kind:"Photos",mime_type:photo.type||"image/jpeg",byte_size:photo.size,storage_path:path});
   if(inserted.error){await db.storage.from("one-files-private").remove([path]);throw Error("The photo could not be saved.")}
   const response=await fetch("/api/hudhud/photo-ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,question:questionForPhoto})});
   const payload=await response.json().catch(()=>null) as {answer?:string;error?:string}|null;
   if(!response.ok||!payload?.answer)throw Error(payload?.error||"HudHud could not read that photo.");
   setPhotoQuestion(questionForPhoto);setPhotoAnswer(payload.answer);setDraft("");setPhoto(null);
  }catch(error){setNotice(error instanceof Error?error.message:"The photo could not be sent.")}
  finally{setSendingPhoto(false)}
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
   <button type="button" title="Recent topics" aria-label="Recent topics" aria-expanded={historyOpen} onClick={()=>{layout.setDetailsCollapsed(false);setHistoryOpen(v=>!v)}}><span aria-hidden="true">◷</span></button>
   <button type="button" aria-label={layout.detailsCollapsed?"Expand conversation card":"Collapse conversation card"} aria-expanded={!layout.detailsCollapsed} onClick={()=>layout.setDetailsCollapsed(x=>!x)}>{layout.detailsCollapsed?<span aria-hidden="true">⌃</span>:<span aria-hidden="true">⌄</span>}</button>
  </header>
  {!layout.detailsCollapsed&&<div className="hhThirdCardContent">
   {historyOpen&&<nav className="hhThirdCardHistory" aria-label="Recent questions">{history.map(item=><button key={item} type="button" onClick={()=>ask(item)} disabled={busy||!onAsk}>{item}</button>)}{!history.length&&<span>No recent questions yet</span>}</nav>}
   <div className="hhThirdCardThread" aria-live="polite">
    {!cleared&&(photoQuestion||userText)&&<article className="hhThirdBubble hhThirdUser"><small>You</small><p>{photoQuestion||userText}</p></article>}
    {!cleared&&(photoAnswer||answer)&&<article className="hhThirdBubble hhThirdAssistant"><small>Response</small><p>{photoAnswer||answer}</p></article>}
    {!cleared&&(busy||sendingPhoto)&&<p className="hhThirdBusy" role="status">{sendingPhoto?"Reading your photo…":"Preparing your response…"}</p>}
    {(cleared||(!userText&&!answer&&!photoAnswer))&&!busy&&!sendingPhoto&&<p className="hhThirdEmpty">Your conversation will appear here. Speak or ask a question below.</p>}
   </div>
   {photo&&<div className="hhThirdPhotoPreview">
    {preview&&<img src={preview} alt="Selected photo preview"/>}
    <span title={photo.name}>Photo ready to send</span>
    <button type="button" aria-label="Remove photo" onClick={()=>{setPhoto(null);setNotice("")}}>×</button>
   </div>}
   {notice&&<small className="hhThirdPhotoNotice" role="status">{notice}</small>}
   <form className="hhThirdComposer" onSubmit={event=>{event.preventDefault();ask(draft)}}>
    <button type="button" className="hhThirdPhotoAdd" aria-label="Add a photo" onClick={()=>fileInput.current?.click()}>＋</button>
    <input ref={fileInput} type="file" accept="image/*" hidden onChange={attach} aria-label="Choose a photo"/>
    <input aria-label="Ask a question" placeholder="Ask anything…" value={draft} maxLength={900} onChange={event=>setDraft(event.target.value)}/>
    <button type="submit" disabled={(!draft.trim()&&!photo)||busy||sendingPhoto||(!photo&&!onAsk)} aria-label="Send question"><span aria-hidden="true">➤</span></button>
   </form>
  </div>}
 </section>;
}
