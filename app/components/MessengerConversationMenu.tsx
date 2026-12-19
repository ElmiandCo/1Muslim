"use client";
import {useEffect,useId,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import "./MessengerConversationMenu.css";

type MenuPosition={top:number;left:number;width:number;maxHeight:number};

export default function MessengerConversationMenu({children,dark=false}:{children:ReactNode;dark?:boolean}){
 const trigger=useRef<HTMLButtonElement>(null);
 const panel=useRef<HTMLDivElement>(null);
 const id=useId();
 const [position,setPosition]=useState<MenuPosition|null>(null);
 const open=position!==null;
 const measure=():MenuPosition|null=>{
  const anchor=trigger.current;if(!anchor)return null;
  const rect=anchor.getBoundingClientRect(),vv=window.visualViewport;
  const x=vv?.offsetLeft??0,y=vv?.offsetTop??0,w=vv?.width??window.innerWidth,h=vv?.height??window.innerHeight;
  const width=Math.min(220,Math.max(0,w-24)),left=Math.max(x+12,Math.min(rect.right-width,x+w-width-12));
  const below=Math.max(0,y+h-12-rect.bottom-7);
  const above=Math.max(0,rect.top-y-19);
  const useAbove=below<160&&above>below;
  const maxHeight=useAbove?above:below;
  const actualHeight=Math.min(panel.current?.scrollHeight??230,maxHeight);
  return {top:useAbove?Math.max(y+12,rect.top-7-actualHeight):rect.bottom+7,left,width,maxHeight};
 };
 const close=(restore=false)=>{setPosition(null);if(restore)trigger.current?.focus()};
 useEffect(()=>{
  if(!open)return;
  const place=()=>setPosition(measure());
  place();
  panel.current?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus({preventScroll:true});
  const outside=(event:PointerEvent)=>{const target=event.target;if(target instanceof Node&&!trigger.current?.contains(target)&&!panel.current?.contains(target))close()};
  const key=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();close(true)}};
  document.addEventListener("pointerdown",outside,true);
  document.addEventListener("keydown",key);
  window.addEventListener("resize",place);
  window.addEventListener("scroll",place,true);
  window.visualViewport?.addEventListener("resize",place);
  window.visualViewport?.addEventListener("scroll",place);
  return()=>{document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",key);window.removeEventListener("resize",place);window.removeEventListener("scroll",place,true);window.visualViewport?.removeEventListener("resize",place);window.visualViewport?.removeEventListener("scroll",place)};
 },[open]);
 return <>
  <button ref={trigger} type="button" className="omConversationMenuTrigger" aria-label="Conversation options" title="Conversation options" aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>open?close(true):setPosition(measure())}>•••</button>
  {position&&createPortal(<div ref={panel} id={id} role="group" aria-label="Conversation options" className={"omConversationMenuPortal"+(dark?" isDark":"")} style={position} onTouchStart={e=>e.stopPropagation()} onTouchEnd={e=>e.stopPropagation()} onTouchCancel={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();if(e.target instanceof Element&&e.target.closest("button:not([disabled])"))close(true)}}>{children}</div>,document.body)}
 </>;
}
