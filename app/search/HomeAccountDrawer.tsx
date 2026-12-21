"use client";
import {useEffect,useRef,useState,type ReactNode,type RefObject} from "react";
import {createPortal} from "react-dom";
import SocialConnectionsWidget from "../components/SocialConnectionsWidget";
import {syncHomeDrawerMotion,type HomeDrawerMotion} from "./home-drawer-motion.mjs";
type Props={open:boolean;night:boolean;avatarUrl:string;name:string;opener:RefObject<HTMLButtonElement|null>;onClose:()=>void;onProfile:()=>void;children?:ReactNode};

/** Compact abstract side-panel glyph; current Home header owner mounts beside the theme control. */
export function HomeDrawerToggleIcon(){
 return <svg className="smhDrawerToggleGlyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8.5 4.5 4.8 8.2a5.4 5.4 0 0 0 0 7.6l3.7 3.7M15.5 4.5l3.7 3.7a5.4 5.4 0 0 1 0 7.6l-3.7 3.7M10 9.5l4 2.5-4 2.5"/></svg>;
}

/** A navigation surface, not a second HudHud session. It never touches the
 * presenter, recognition, playback, volume state or search lifecycle. */
export default function HomeAccountDrawer({open,night,avatarUrl,name,opener,onClose,onProfile,children}:Props){
 const [motion,setMotion]=useState<HomeDrawerMotion>(()=>({open,side:"left",hasOpened:open}));
 // Adjust on a prop transition before commit, not after an entrance frame.
 // Opening alternates the edge; closing preserves the edge. Home is never remounted.
 if(motion.open!==open)setMotion(syncHomeDrawerMotion(motion,open));
 const [mounted,setMounted]=useState(false);
 const [plugins,setPlugins]=useState(false);
 const closeButton=useRef<HTMLButtonElement>(null);
 const drawer=useRef<HTMLElement>(null);
 const closeRef=useRef(onClose);closeRef.current=onClose;
 useEffect(()=>{setMounted(true)},[]);
 useEffect(()=>{
  if(!open)return;
  const frame=requestAnimationFrame(()=>closeButton.current?.focus({preventScroll:true}));
  const keyboard=(event:KeyboardEvent)=>{
   if(document.querySelector("dialog[open],.gscSheet[aria-modal=true]"))return;
   if(event.key==="Escape"){event.preventDefault();closeRef.current();return}
   if(event.key!=="Tab")return;
   const nodes=Array.from(drawer.current?.querySelectorAll<HTMLElement>("button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex=\"0\"]")||[]).filter(node=>node.getClientRects().length>0);
   if(opener.current?.getClientRects().length)nodes.unshift(opener.current);
   const first=nodes[0],last=nodes[nodes.length-1];
   if(!first||!last)return;
   if(event.shiftKey&&(document.activeElement===first||!drawer.current?.contains(document.activeElement))){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&(document.activeElement===last||!drawer.current?.contains(document.activeElement))){event.preventDefault();first.focus()}
  };
  window.addEventListener("keydown",keyboard);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener("keydown",keyboard);opener.current?.focus({preventScroll:true})};
 },[open,opener]);
 const settings=(section:string)=>{
  onClose();
  requestAnimationFrame(()=>window.dispatchEvent(new CustomEvent("1muslim:open-settings",{detail:{section}})));
 };
 if(!mounted)return null;
 return createPortal(<div className="smhDrawerHost" data-open={open?"true":"false"} data-side={motion.side} data-night={night?"true":"false"}>
  <aside ref={drawer} id="smhAccountDrawer" className="smhDrawer" aria-label="Account and plugins" aria-hidden={!open} inert={!open}>
   <header className="smhDrawerHeader">
    <button type="button" className="smhDrawerAvatar" onClick={onProfile} aria-label="Open your profile"><img src={avatarUrl} alt=""/><span><strong>{name}</strong><small>Your 1Muslim account</small></span></button>
    <button type="button" ref={closeButton} className="smhDrawerClose" onClick={onClose} aria-label="Close account menu">×</button>
   </header>
   <nav aria-label="Your HudHud account">
    <button type="button" className="smhDrawerRow" aria-expanded={plugins} aria-controls="smhDrawerPlugins" onClick={()=>setPlugins(value=>!value)}>
     <span className="smhDrawerIcon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3v5m6-5v5M7 8h10v3a5 5 0 0 1-10 0V8Zm5 8v5"/></svg></span><span>Plugins<small>Connect your own apps</small></span><i aria-hidden="true">{plugins?"⌄":"›"}</i>
    </button>
    {plugins&&<section id="smhDrawerPlugins" className="smhDrawerPluginPanel" aria-label="Plugin availability"><SocialConnectionsWidget/></section>}
    <button type="button" className="smhDrawerRow" onClick={()=>settings("live")}><span className="smhDrawerIcon" aria-hidden="true">◎</span><span>Connected accounts<small>Manage connections</small></span><i aria-hidden="true">›</i></button>
    <button type="button" className="smhDrawerRow" onClick={()=>settings("app")}><span className="smhDrawerIcon" aria-hidden="true">⌘</span><span>Permissions & privacy<small>Control your app preferences</small></span><i aria-hidden="true">›</i></button>
    <button type="button" className="smhDrawerRow" onClick={()=>settings("home")}><span className="smhDrawerIcon" aria-hidden="true">⚙</span><span>Account settings<small>Your profile and HudHud</small></span><i aria-hidden="true">›</i></button>
   </nav>
   <div className="smhDrawerAdmin">{children}</div>
   <footer>1Muslim.Live · HudHud</footer>
  </aside>
  {open&&<button type="button" className="smhDrawerDismiss" onClick={onClose} aria-label="Return to the ongoing presentation"/>}
 </div>,document.body);
}
