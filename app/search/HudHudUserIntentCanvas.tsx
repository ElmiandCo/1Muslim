"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {
 hudHudVoiceIntentPlan,hudHudKeywordFlightMs,
} from "../lib/hudhud-user-intent-typography.mjs";

type IntentWord={
 id:string;text:string;index:number;group:number;
 importance:number;holdMs:number;promote:boolean;emotion:string;
 weight:number;size:string;
};
type Props={text:string;active:boolean};
const POSITIONS=[
 [2,5],[36,10],[69,4],[68,37],[35,39],[2,36],
 [3,72],[36,75],[69,70],
] as const;

export default function HudHudUserIntentCanvas({text,active}:Props){
 const plan=useMemo(()=>hudHudVoiceIntentPlan(text),[text]);
 const [clock,setClock]=useState(()=>Date.now());
 const firstSeen=useRef(new Map<string,number>());
 const [selected,setSelected]=useState<string[]>([]);
 const [landed,setLanded]=useState<string[]>([]);
 const inFlight=useRef(new Set<string>());
 const flights=useRef(new Map<string,{element:HTMLElement;animation:Animation}>());
 const originNodes=useRef(new Map<string,HTMLSpanElement>());
 const dockNodes=useRef(new Map<string,HTMLSpanElement>());
 const oldDockRects=useRef(new Map<string,DOMRect>());
 const oldDockText=useRef(new Map<string,string>());
 const oldLanded=useRef(new Set<string>());
 const exitGhosts=useRef(new Set<HTMLElement>());
 const priorTranscript=useRef("");
 const alive=useRef(true);

 useEffect(()=>{
  alive.current=true;
  return()=>{
   alive.current=false;
   for(const flight of flights.current.values()){
    flight.animation.cancel();flight.element.remove();
   }
   flights.current.clear();
   for(const ghost of exitGhosts.current)ghost.remove();
   exitGhosts.current.clear();
  };
 },[]);

 // A new voice turn never inherits expired words from the previous one.
 useEffect(()=>{
  const next=text.trim(),previous=priorTranscript.current;
  if(!next||(previous&&next.length<previous.length*.42&&
    !previous.startsWith(next))){
   firstSeen.current.clear();setSelected([]);setLanded([]);
  }
  priorTranscript.current=next;
 },[text]);

 for(const token of plan.tokens){
  if(!firstSeen.current.has(token.id))firstSeen.current.set(token.id,clock);
 }
 useEffect(()=>{
  if(!active||!text.trim())return;
  const timer=window.setInterval(()=>setClock(Date.now()),120);
  return()=>window.clearInterval(timer);
 },[active,Boolean(text.trim())]);

 const known=new Set(plan.tokens.map(t=>t.id));
 // Progressive, long-form requests keep all settled keywords until the turn
 // ends. An explicit correction removes ONLY the targeted request group.
 useEffect(()=>{
  const ready=plan.tokens.filter(token=>token.promote&&
   clock-(firstSeen.current.get(token.id)??clock)>=token.holdMs).map(token=>token.id);
  setSelected(previous=>{
   const retain=previous.filter(id=>known.has(id));
   const next=[...retain,...ready.filter(id=>!retain.includes(id))];
   return next.length===previous.length&&next.every((id,i)=>id===previous[i])?previous:next;
  });
  if(plan.canceled.length)setLanded(previous=>previous.filter(id=>known.has(id)));
 },[plan.signature,clock]);

 const selectedIds=new Set(selected);
 const landedIds=new Set(landed);
 const inView=plan.tokens.filter(token=>{
  const elapsed=clock-(firstSeen.current.get(token.id)??clock);
  return elapsed<token.holdMs||selectedIds.has(token.id)&&!landedIds.has(token.id);
 }).slice(-9);
 const sourceTokens=plan.tokens.filter(t=>selectedIds.has(t.id));
 const byGroup=new Map<number,IntentWord[]>();
 for(const token of sourceTokens){
  const list=byGroup.get(token.group)||[];
  list.push(token);byGroup.set(token.group,list);
 }
 const finishFlight=(id:string)=>{
  const flight=flights.current.get(id);
  if(flight){flight.animation.cancel();flight.element.remove();flights.current.delete(id)}
  inFlight.current.delete(id);
  if(alive.current)setLanded(previous=>previous.includes(id)?previous:[...previous,id]);
 };
 useLayoutEffect(()=>{
  // Existing dock entries glide to their new place in 200ms, rather than
  // jumping when a spoken correction erases one particular request group.
  const next=new Map<string,DOMRect>();
  const canceledIds=[...oldDockRects.current.keys()].filter(id=>
   !known.has(id)&&oldLanded.current.has(id));
  const sequentialRemoval=plan.canceled.length>0&&canceledIds.length>0;
  const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Phase 1: the exact canceled clause fades out for 200ms.
  // Its DOM has already been removed from the semantic keyword row, but a
  // non-interactive visual snapshot occupies the old slot for this phase.
  if(sequentialRemoval&&!reducedMotion){
   for(const id of canceledIds){
    const from=oldDockRects.current.get(id),word=oldDockText.current.get(id);
    if(!from||!word)continue;
    const ghost=document.createElement("span");
    ghost.className="shcIntentDeletionGhost";
    ghost.textContent=word;ghost.setAttribute("aria-hidden","true");
    ghost.style.cssText="position:fixed;pointer-events:none;z-index:2147482000;"+
     "left:"+from.left+"px;top:"+from.top+"px;max-width:"+from.width+"px;"+
     "font:570 14px/1.45 system-ui,-apple-system,sans-serif;"+
     "color:#151b1e;background:transparent;white-space:nowrap;";
    document.body.appendChild(ghost);exitGhosts.current.add(ghost);
    const animation=ghost.animate([
      {opacity:1,transform:"scale(1)"},
      {opacity:0,transform:"scale(.96)"}
     ],{duration:200,easing:"ease-out",fill:"forwards"});
    animation.onfinish=()=>{
     ghost.remove();exitGhosts.current.delete(ghost);
    };
   }
  }
  for(const [id,node] of dockNodes.current){
   if(!known.has(id))continue;
   const rect=node.getBoundingClientRect();
   const previous=oldDockRects.current.get(id);
   next.set(id,rect);
   if(!previous||!landedIds.has(id))continue;
   const dx=previous.left-rect.left,dy=previous.top-rect.top;
   if(Math.abs(dx)+Math.abs(dy)>3&&node.animate&&!reducedMotion){
    // Phase 2: retain the old word position for the first 200ms,
    // then reorder everything else over another precise 200ms.
    node.animate(sequentialRemoval?[
     {offset:0,transform:"translate3d("+dx+"px,"+dy+"px,0)"},
     {offset:.5,transform:"translate3d("+dx+"px,"+dy+"px,0)"},
     {offset:1,transform:"translate3d(0,0,0)"}
    ]:[
     {transform:"translate3d("+dx+"px,"+dy+"px,0)"},
     {transform:"translate3d(0,0,0)"}
    ],{duration:sequentialRemoval?400:200,easing:"cubic-bezier(.2,.7,.25,1)"});
   }
  }
  oldDockRects.current=next;
  oldDockText.current=new Map(sourceTokens.map(word=>[word.id,word.text]));
  oldLanded.current=new Set(landed);
  for(const token of sourceTokens){
   if(landedIds.has(token.id)||inFlight.current.has(token.id))continue;
   const startNode=originNodes.current.get(token.id);
   const targetNode=dockNodes.current.get(token.id);
   if(!startNode||!targetNode||typeof document==="undefined"||
     window.matchMedia("(prefers-reduced-motion: reduce)").matches){
    finishFlight(token.id);continue;
   }
   const from=startNode.getBoundingClientRect(),to=targetNode.getBoundingClientRect();
   if(!from.width||!to.width){finishFlight(token.id);continue}
   const clone=document.createElement("span");
   const computed=window.getComputedStyle(startNode);
   clone.className="shcIntentFlyingKeyword";
   clone.textContent=token.text;
   clone.setAttribute("aria-hidden","true");
   clone.style.cssText="position:fixed;pointer-events:none;z-index:2147482000;white-space:nowrap;"+
    "margin:0;padding:0;box-shadow:none;background:transparent;"+
    "left:"+from.left+"px;top:"+from.top+"px;"+
    "font:"+computed.font+";letter-spacing:"+computed.letterSpacing+";"+
    "color:"+computed.color+";transform-origin:top left;will-change:transform,opacity;";
   document.body.appendChild(clone);
   inFlight.current.add(token.id);
   const dx=to.left-from.left,dy=to.top-from.top;
   const distance=Math.hypot(dx,dy),duration=hudHudKeywordFlightMs(distance);
   const scale=Math.min(1.5,Math.max(.42,to.height/Math.max(1,from.height)));
   const animation=clone.animate([
    {offset:0,opacity:1,transform:"translate3d(0,0,0) scale(1)",color:computed.color},
    {offset:.82,opacity:1,transform:"translate3d("+(dx*.82)+"px,"+(dy*.82)+"px,0) scale("+(1+(scale-1)*.82)+")"},
    {offset:1,opacity:1,transform:"translate3d("+dx+"px,"+dy+"px,0) scale("+scale+")",color:"#151b1e"}
   ],{duration,easing:"cubic-bezier(.22,.73,.22,1)",fill:"forwards"});
   flights.current.set(token.id,{element:clone,animation});
   animation.onfinish=()=>finishFlight(token.id);
   animation.oncancel=()=>{clone.remove();flights.current.delete(token.id);inFlight.current.delete(token.id)};
  }
 },[selected.join("|"),landed.join("|"),plan.signature]);

 // Discard a flying word when a targeted ordinal correction removes it.
 useEffect(()=>{
  for(const [id,flight] of flights.current){
   if(!known.has(id)){flight.animation.cancel();flight.element.remove();flights.current.delete(id);inFlight.current.delete(id)}
  }
 },[plan.signature]);

 if(!active||!text.trim())return null;
 return <section className="shcIntentCanvas" aria-label="Live words and organized request keywords">
  <span className="shcIntentScreenReader">{text}</span>
  <div className="shcIntentDock" aria-label="Current request keywords, in spoken order">
   {[...byGroup.entries()].map(([group,words])=><div className="shcIntentGroup" key={group}
      role="group" aria-label={"Request "+(group+1)}>
     {words.map((token)=><span className="shcIntentDockWord" key={token.id}
      data-landed={landedIds.has(token.id)?"true":"false"}
      ref={node=>{if(node)dockNodes.current.set(token.id,node);else dockNodes.current.delete(token.id)}}>
      {token.text}
     </span>)}
    </div>)}
  </div>
  <div className="shcIntentStage" aria-hidden="true">
   {inView.map((token,index)=>{
    const age=clock-(firstSeen.current.get(token.id)??clock);
    const nearEnd=age>=token.holdMs-350;
    const slot=POSITIONS[token.index%POSITIONS.length];
    return <span key={token.id} className="shcIntentFloatingWord"
     data-emotion={token.emotion} data-size={token.size}
     data-leaving={nearEnd?"true":"false"}
     style={{left:slot[0]+"%",top:slot[1]+"%",fontWeight:token.weight,
      animationDuration:(token.emotion==="none"?220:500)+"ms"}}
     ref={node=>{if(node)originNodes.current.set(token.id,node);else originNodes.current.delete(token.id)}}>
     {token.text}
    </span>;
   })}
  </div>
 </section>;
}
