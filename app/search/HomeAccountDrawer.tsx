"use client";
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode,type RefObject,type PointerEvent as ReactPointerEvent,type MouseEvent as ReactMouseEvent,type CSSProperties} from "react";
import {createPortal} from "react-dom";
import SocialConnectionsWidget from "../components/SocialConnectionsWidget";
import HomeSavedChats from "./HomeSavedChats";
import AccountRecentGroups from "./AccountRecentGroups";
import AccountIncomingRecents from "./AccountIncomingRecents";
import {mountDrawerOrbFlight} from "./home-drawer-orb.mjs";
import {visibleHomeRequestActivity,type HomeRequestActivityState} from "./home-request-activity.mjs";
import {syncHomeDrawerMotion,drawerPrivateScope,drawerBoundaryFocus,drawerDragOffset,drawerShouldClose,type HomeDrawerMotion,type DrawerFocusPosition} from "./home-drawer-motion.mjs";
function LrcIcon({kind}:{kind:"home"|"bell"|"messages"|"files"|"settings"|"plugins"|"connections"|"privacy"}){
 const paths:Record<typeof kind,ReactNode>={
 home:<><path d="m3.5 11 8.5-7 8.5 7v8a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M9.5 20.5v-7h5v7"/></>,
 bell:<><path d="M6 17h12l-1.5-2.5V10a4.5 4.5 0 0 0-9 0v4.5z"/><path d="M10 20h4M12 3v2"/><circle cx="18" cy="6" r="2" className="lrcIconAccent"/></>,
 messages:<><path d="M4 5.5h16v11H9l-5 3z"/><path d="M8 10h8M8 13h5"/><circle cx="18" cy="4" r="2" className="lrcIconAccent"/></>,
 files:<><path d="M3 8h7l2 2h9v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 8V5a2 2 0 0 1 2-2h5l2 3h6"/></>,
 settings:<><circle cx="12" cy="12" r="3"/><path d="m10 2-.6 2.3-2.1 1-2.2-.9-2 3.5 1.8 1.6v2.5L3 13.7l2 3.5 2.3-.9 2.1 1L10 20h4l.6-2.7 2.1-1 2.3.9 2-3.5-1.9-1.7V9.5L21 7.9l-2-3.5-2.3.9-2.1-1L14 2z"/></>,
 plugins:<><path d="M9 3v5m6-5v5M7 8h10v3a5 5 0 0 1-10 0V8Zm5 8v5"/></>,
 connections:<><circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="m8.6 10.5 6.8-3M8.6 13.5l6.8 3"/></>,
 privacy:<><path d="M12 2 4.5 5v6c0 5 3.5 8.5 7.5 11 4-2.5 7.5-6 7.5-11V5z"/><path d="m9 12 2 2 4-4"/></>
 };
 return <svg className="lrcAnimatedGlyph" data-kind={kind} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[kind]}</svg>;
}
type AudioToggle={enabled:boolean;onToggle:()=>void;statusLabel?:string;disabled?:boolean};
export type HomeDrawerAudioControls={speaker:AudioToggle;microphone?:AudioToggle;hudhud?:AudioToggle&{status:"listening"|"speaking"|"idle"};level?:number|null};
/** Shared Home controller supplies callbacks; this drawer never starts a separate session. */
export type HomeDrawerHudHudDock={onListen:()=>void;listening:boolean;disabled?:boolean;status?:string};
type Props={audio?:HomeDrawerAudioControls;hudHudDock?:HomeDrawerHudHudDock;onSignOutRequest?:()=>void;open:boolean;night:boolean;avatarUrl:string;name:string;opener:RefObject<HTMLButtonElement|null>;onClose:()=>void;onProfile:()=>void;children?:ReactNode;guest?:boolean;privateOwnerId?:string|null;privateContent?:ReactNode;requestActivity?:HomeRequestActivityState;requestSessionId?:string;onSelectHistory?:(id:string)=>Promise<boolean>;onSelectActivity?:(id:string)=>Promise<boolean>};

const homeDrawerBlockingSurface='.hhPanes[data-full],.smhDialogBackdrop,.smhAudioIntroOverlay,.gscBackdrop,.gscSheet[aria-modal="true"],dialog[open]:not(.smhDrawerHost *)';
function homeDrawerIsBlocked(){
 const fullscreen=document.fullscreenElement;
 return Boolean((fullscreen&&!fullscreen.closest(".smhDrawerHost"))||document.querySelector(homeDrawerBlockingSurface));
}
function isAvailableControl(node:HTMLElement|null|undefined):node is HTMLElement{
 return Boolean(node?.isConnected&&node.getClientRects().length&&getComputedStyle(node).visibility!=="hidden"&&!node.matches(":disabled")&&!node.closest("[inert]"));
}

/** Drag only the OPEN overlay. Native vertical scrolling and interactive
 * controls keep their own gestures; a small drag returns to its resting point. */
function useDrawerDismissDrag(open:boolean,drawer:RefObject<HTMLElement|null>,onClose:()=>void){
 const start=useRef<{id:number;x:number;y:number;time:number;width:number}|null>(null);
 const consumed=useRef<number|null>(null);
 const [offset,setOffset]=useState(0);
 const reset=()=>{start.current=null;setOffset(0)};
 useEffect(()=>{if(!open){start.current=null;consumed.current=null;setOffset(0)}},[open]);
 const onPointerDown=(event:ReactPointerEvent<HTMLElement>)=>{
  reset();consumed.current=null;
  if(!open||event.pointerType!=="touch"||!event.isPrimary)return;
  if(event.target instanceof Element&&event.target.closest("button,a,input,textarea,select,[role=button],video,audio")&&event.currentTarget.tagName!=="BUTTON")return;
  const width=drawer.current?.getBoundingClientRect().width||0;
  if(width>0)start.current={id:event.pointerId,x:event.clientX,y:event.clientY,time:event.timeStamp,width};
 };
 const onPointerMove=(event:ReactPointerEvent<HTMLElement>)=>{
  const from=start.current;if(!from||from.id!==event.pointerId)return;
  const dx=event.clientX-from.x,dy=event.clientY-from.y;
  if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)*1.3){reset();return}
  setOffset(drawerDragOffset(dx,dy,from.width));
 };
 const onPointerUp=(event:ReactPointerEvent<HTMLElement>)=>{
  const from=start.current;reset();
  if(!from||from.id!==event.pointerId)return;
  const dx=event.clientX-from.x,dy=event.clientY-from.y;
  if(Math.hypot(dx,dy)>10)consumed.current=event.timeStamp;
  if(drawerShouldClose(dx,dy,event.timeStamp-from.time,from.width))onClose();
 };
 const consumeClick=(event:ReactMouseEvent<HTMLElement>)=>{
  const time=consumed.current;consumed.current=null;
  return event.detail!==0&&time!==null&&event.timeStamp>=time&&event.timeStamp-time<800;
 };
 return {offset,handlers:{onPointerDown,onPointerMove,onPointerUp,onPointerCancel:reset,onLostPointerCapture:reset},consumeClick};
}

/** Compact two-line menu replacing the existing Home speaker trigger. */
export function HomeDrawerToggleIcon(){
 return <svg className="smhDrawerToggleGlyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h16M4 15h10"/></svg>;
}

type HeaderEntryProps={
 night:boolean;
 audio?:HomeDrawerAudioControls;
 /** One actual Home orb; its renderer follows the mounted data-hudhud-drawer-dock target. */
 hudHudDock?:HomeDrawerHudHudDock;
 /** Existing member Home sign-out confirmation; never call auth from the drawer. */
 onSignOutRequest?:()=>void;
 openerRef?:RefObject<HTMLButtonElement|null>;
 /** Actual controller-owned, ephemeral request state. Never pass raw prompts or a global session. */
 requestActivity?:HomeRequestActivityState;
 requestSessionId?:string;
 onSelectHistory?:(id:string)=>Promise<boolean>;
 onSelectActivity?:(id:string)=>Promise<boolean>;
 /** Only actual authorized Drive/ReCents content from the existing content owner. */
 privateContent?:ReactNode;
 blocked?:boolean;
} & (
 {account:null;onSignIn:()=>void;onOpenProfile?:never} |
 {account:{id:string;name:string;avatarUrl:string};onOpenProfile:()=>void;onSignIn?:never}
);
/** Single existing-drawer entry for either Home header. Account changes reset
 * the drawer session, and the guest path never mounts private content.
 * The shared Home owner may place the trigger in the original speaker slot. */
export function HomeDrawerHeaderEntry(props:HeaderEntryProps){
 return <HomeDrawerHeaderSession key={props.account?.id?"member:"+props.account.id:"guest"} {...props}/>;
}
function HomeDrawerHeaderSession({night,account,onSignIn,onOpenProfile,privateContent,audio,hudHudDock,onSignOutRequest,openerRef,requestActivity,requestSessionId,onSelectHistory,onSelectActivity,blocked=false}:HeaderEntryProps){
 const [open,setOpen]=useState(false);
 const localOpener=useRef<HTMLButtonElement>(null);
 // Stable identity independent of which external opener ref is supplied.
 const drawerInstance=useRef(Symbol("liverecents-owner"));
 const opener=openerRef||localOpener;
 const visible=open&&!blocked;
 useEffect(()=>{if(blocked)setOpen(false)},[blocked]);
 const toggle=()=>{if(open){setOpen(false);return}if(!blocked&&!homeDrawerIsBlocked()){window.dispatchEvent(new CustomEvent("1muslim:liverecents-open",{detail:{owner:drawerInstance.current}}));setOpen(true)}};
 useEffect(()=>{const closeOther=(event:Event)=>{if((event as CustomEvent).detail?.owner!==drawerInstance.current)setOpen(false)};window.addEventListener("1muslim:liverecents-open",closeOther);return()=>window.removeEventListener("1muslim:liverecents-open",closeOther)},[]);
 return <>
  <button type="button" ref={opener} className={audio?"smhHeaderSpeaker smhHomeDrawerToggle":"smhOrb hhHomeTheme smhHomeDrawerToggle"} aria-label={visible?"Close Home drawer":"Open Home drawer"} title={visible?"Close menu":"Open menu"} aria-expanded={visible} aria-controls="smhAccountDrawer" disabled={blocked} onClick={toggle}><HomeDrawerToggleIcon/></button>
  <HomeAccountDrawer audio={audio} hudHudDock={hudHudDock} onSignOutRequest={account?onSignOutRequest:undefined} open={visible} night={night} avatarUrl={account?.avatarUrl||""} name={account?.name||"Guest"} guest={!account} privateOwnerId={account?.id||null}
   opener={opener} onClose={()=>setOpen(false)} onProfile={()=>{setOpen(false);if(account)onOpenProfile?.();else onSignIn?.()}}
   privateContent={privateContent} requestActivity={requestActivity} requestSessionId={requestSessionId} onSelectHistory={onSelectHistory} onSelectActivity={onSelectActivity}/>
 </>;
}

const requestActivityLabels={running:"Working on your request…",completed:"Request completed",failed:"Request unsuccessful",cancelled:"Request cancelled"} as const;
function HomeRequestActivity({state,ownerId,sessionId,onSelect}:{state?:HomeRequestActivityState;ownerId:string|null;sessionId?:string;onSelect?:(id:string)=>Promise<boolean>}){
 const [unavailable,setUnavailable]=useState(false);
 const [selecting,setSelecting]=useState<string|null>(null);
 const rows=visibleHomeRequestActivity(state,ownerId,sessionId);
 if(!rows.length)return null;
 return <section className="smhLiveRequests" aria-label="Current session request activity">
  <h3>HudHud activity</h3>
  <ul>{rows.map(row=>{
   const content=<><span className="smhLiveRequestDot" aria-hidden="true"/>
    <span><strong role={row.status==="running"&&!row.anchor?"status":undefined}>{row.anchor?.title??requestActivityLabels[row.status]}</strong><small role={row.status==="running"&&row.anchor?"status":undefined}>{[row.anchor?.category,row.anchor?requestActivityLabels[row.status]:null,"This session"].filter(Boolean).join(" · ")}</small></span></>;
   return <li key={row.id} data-status={row.status} className="smhLiveRequest">
    {row.anchor&&row.status==="completed"&&onSelect?<button type="button" className="smhLiveRequestOpen" aria-label={"Jump to "+row.anchor.title+" question"} disabled={selecting!==null} onClick={async()=>{if(selecting)return;setSelecting(row.id);try{setUnavailable(!await onSelect(row.id))}catch{setUnavailable(true)}finally{setSelecting(null)}}}>{content}</button>:content}
   </li>;
  })}</ul>
  {unavailable&&<p role="status">That message is no longer available in this session.</p>}
 </section>;
}

/** A navigation surface, not a second HudHud session. It never touches the
 * presenter, recognition, playback, volume state or search lifecycle. */
export default function HomeAccountDrawer({audio,hudHudDock,onSignOutRequest,open,night,avatarUrl,name,opener,onClose,onProfile,children,guest=false,privateOwnerId=null,privateContent,requestActivity,requestSessionId,onSelectHistory,onSelectActivity}:Props){
 const [motion,setMotion]=useState<HomeDrawerMotion>(()=>({open,side:"left",hasOpened:open}));
 // Adjust on a prop transition before commit, not after an entrance frame.
 // Opening and closing use the same left edge. Home is never remounted.
 const [mounted,setMounted]=useState(false);
 const [plugins,setPlugins]=useState(false);
 if(motion.open!==open){
  setMotion(syncHomeDrawerMotion(motion,open));
  if(!open)setPlugins(false);
 }
 // UI mount gating only. Every content endpoint must still authorize the owner.
 const privateScope=drawerPrivateScope(open,guest,privateOwnerId);
 const closeButton=useRef<HTMLButtonElement>(null);
 const firstControl=useRef<HTMLButtonElement>(null);
 const lastControl=useRef<HTMLButtonElement>(null);
 const drawer=useRef<HTMLElement>(null);
 const dockTarget=useRef<HTMLButtonElement>(null);
 const dockFlight=useRef<ReturnType<typeof mountDrawerOrbFlight>|null>(null);
 const dockEnabled=Boolean(hudHudDock);
 useLayoutEffect(()=>{
  if(!open||!dockEnabled){dockFlight.current?.close();return}
  const root=opener.current?.closest<HTMLElement>("main.smhPage"),target=dockTarget.current,panel=drawer.current;
  if(!mounted||!root||!target||!panel)return;
  dockFlight.current?.dispose();
  dockFlight.current=mountDrawerOrbFlight({root,target,panel,isBlocked:()=>homeDrawerIsBlocked()||Boolean(document.querySelector('.sf-wrap,[role="dialog"][aria-modal="true"]'))});
 },[open,mounted,dockEnabled,opener]);
 useLayoutEffect(()=>()=>{dockFlight.current?.dispose();dockFlight.current=null},[]);
 const restoreAfterBlock=useRef(false);
 const closeRef=useRef(onClose);closeRef.current=onClose;
 const drag=useDrawerDismissDrag(open,drawer,()=>{if(!homeDrawerIsBlocked())closeRef.current()});
 useEffect(()=>{setMounted(true)},[]);
 useEffect(()=>{
  if(!open)return;
  let closingForSurface=false;
  const closeForBlockingSurface=()=>{
   if(!closingForSurface&&homeDrawerIsBlocked()){
    closingForSurface=true;
    restoreAfterBlock.current=true;
    closeRef.current();
   }
  };
  closeForBlockingSurface();
  const frame=requestAnimationFrame(()=>{if(!closingForSurface)closeButton.current?.focus({preventScroll:true})});
  const keyboard=(event:KeyboardEvent)=>{
   if(event.defaultPrevented||event.isComposing)return;
   if(homeDrawerIsBlocked()){closeForBlockingSurface();return}
   // Drawer-owned native dialogs and video fullscreen retain their own keys.
   if(document.fullscreenElement||drawer.current?.querySelector('dialog[open],[aria-modal="true"]'))return;
   if(event.key==="Escape"){event.preventDefault();closeRef.current();return}
   if(event.key!=="Tab")return;
   const active=document.activeElement;
   const position:DrawerFocusPosition=active===opener.current?"opener":active===firstControl.current?"first":active===lastControl.current?"last":"other";
   const boundary=drawerBoundaryFocus(position,event.shiftKey);
   const target=boundary==="first"?firstControl.current:boundary==="last"?lastControl.current:boundary==="opener"?opener.current:null;
   // Native Tab navigation inside the drawer remains untouched, including
   // every shadow/native video control. Intercept only the explicit boundaries.
   if(isAvailableControl(target)){event.preventDefault();target.focus({preventScroll:true})}
  };
  // Only observe potential fullscreen/modal additions and attributes while open.
  // Ignore text-node/transcript churn, never move/reparent or pause the presenter.
  const observer=new MutationObserver(records=>{
   if(records.some(record=>record.type==="attributes"||Array.from(record.addedNodes).some(node=>node instanceof Element&&(node.matches(homeDrawerBlockingSurface)||Boolean(node.querySelector(homeDrawerBlockingSurface))))))closeForBlockingSurface();
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-full","open","aria-modal"]});
  document.addEventListener("fullscreenchange",closeForBlockingSurface);
  window.addEventListener("keydown",keyboard);
  return()=>{
   cancelAnimationFrame(frame);observer.disconnect();
   document.removeEventListener("fullscreenchange",closeForBlockingSurface);
   window.removeEventListener("keydown",keyboard);
   if(!closingForSurface&&!homeDrawerIsBlocked()&&isAvailableControl(opener.current))opener.current.focus({preventScroll:true});
  };
 },[open,opener]);
 // A modal owns focus while it is open. If its opener was a removed
 // private drawer control, restore the real header button only after the
 // external surface closes AND focus is otherwise lost.
 useEffect(()=>{
  if(open||!restoreAfterBlock.current)return;
  let frame=0;
  const restore=()=>{
   if(homeDrawerIsBlocked()||frame)return;
   frame=requestAnimationFrame(()=>{
    frame=0;
    if(homeDrawerIsBlocked())return;
    const active=document.activeElement;
    if((!active||active===document.body||active===document.documentElement||!active.isConnected)&&isAvailableControl(opener.current))opener.current.focus({preventScroll:true});
    restoreAfterBlock.current=false;
    observer.disconnect();
    document.removeEventListener("fullscreenchange",restore);
   });
  };
  const observer=new MutationObserver(restore);
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-full","open","aria-modal"]});
  document.addEventListener("fullscreenchange",restore);
  restore();
  return()=>{cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener("fullscreenchange",restore)};
 },[open,opener]);
 const navigate=(href:string)=>{onClose();window.location.assign(href)};
 const settings=(section:string)=>{
  // Give Settings a stable, connected focus return target, not an unmounted row.
  if(isAvailableControl(opener.current))opener.current.focus({preventScroll:true});
  onClose();
  requestAnimationFrame(()=>{if(opener.current?.isConnected)window.dispatchEvent(new CustomEvent("1muslim:open-settings",{detail:{section}}))});
 };
 // Never keep closed drawer copies mounted in the DOM. Multiple Home entry
 // surfaces may exist during responsive transitions; only the active drawer
 // should own a search field, activity privacy control and saved chats.
 if(!mounted||!open)return null;
 return createPortal(<div className="smhDrawerHost" data-open={open?"true":"false"} data-side={motion.side} data-night={night?"true":"false"} data-dragging={drag.offset!==0?"true":"false"} style={{"--smh-drawer-drag":drag.offset+"px"} as CSSProperties}>
  <aside ref={drawer} id="smhAccountDrawer" className="smhDrawer" aria-label="Live ReCents menu" aria-hidden={!open} inert={!open} {...drag.handlers}>
   <header className="smhDrawerHeader">
    <button type="button" ref={firstControl} className="smhDrawerAvatar" onClick={onProfile} aria-label={guest?"Sign in to 1Muslim":"Open your profile"}>{!guest&&avatarUrl&&<img src={avatarUrl} alt=""/>}<span><strong>{name}</strong><small>{guest?"Sign in for private files and activity":"Your 1Muslim account"}</small></span></button>
    <button type="button" ref={closeButton} className="smhDrawerClose" onClick={onClose} aria-label="Close account menu"><HomeDrawerToggleIcon/></button>
   </header>
   {audio&&<section className="smhDrawerAudio" aria-label="Live audio controls">
    <div className="smhDrawerAudioRow">
     <button type="button" aria-pressed={audio.speaker.enabled} onClick={audio.speaker.onToggle}><span>Speaker</span><small>{audio.speaker.enabled?"On":"Off"}</small></button>
     {audio.microphone&&<button type="button" aria-pressed={audio.microphone.enabled} disabled={audio.microphone.disabled} onClick={audio.microphone.onToggle}><span>Mic</span><small>{audio.microphone.statusLabel??(audio.microphone.enabled?"On":"Off")}</small></button>}
     {audio.hudhud&&<button type="button" aria-pressed={audio.hudhud.enabled} onClick={audio.hudhud.onToggle}><span>HudHud</span><small>{audio.hudhud.enabled?audio.hudhud.status:"Off"}</small></button>}
    </div>
    {typeof audio.level==="number"&&Number.isFinite(audio.level)&&<div className="smhDrawerMeter" aria-label="Audio level">
     <meter min={0} max={1} value={Math.min(1,Math.max(0,audio.level))}/>
    </div>}
   </section>}
   <nav className="smhDrawerPinned" aria-label="Pinned">
    <h2>Pinned</h2>
    <button type="button" className="smhDrawerRow smhPinnedHome" onClick={onClose}><span className="smhDrawerIcon" aria-hidden="true"><LrcIcon kind="home"/></span><span>Home<small>Return to your HudHud screen</small></span><i aria-hidden="true">›</i></button>
    <button type="button" className="smhDrawerRow" onClick={()=>privateScope?navigate("/notifications"):onProfile()}><span className="smhDrawerIcon" aria-hidden="true"><LrcIcon kind="bell"/></span><span>Notifications</span><i aria-hidden="true">›</i></button>
    <button type="button" className="smhDrawerRow" onClick={()=>privateScope?navigate("/messages"):onProfile()}><span className="smhDrawerIcon" aria-hidden="true"><LrcIcon kind="messages"/></span><span>Messages</span><i aria-hidden="true">›</i></button>
    <button type="button" className="smhDrawerRow" onClick={()=>navigate("/drive")}><span className="smhDrawerIcon" aria-hidden="true"><LrcIcon kind="files"/></span><span>Files<small>Open your Files workspace</small></span><i aria-hidden="true" className="smhFilesPlus">+</i></button>
    <button type="button" className="smhDrawerRow" onClick={()=>settings("home")}><span className="smhDrawerIcon" aria-hidden="true"><LrcIcon kind="settings"/></span><span>Settings</span><i aria-hidden="true">›</i></button>
   </nav>
   {/* The existing Home renderer owns the visible orb. This is only its physical, accessible target. */}
   {hudHudDock&&<button type="button" ref={dockTarget} className="smhDrawerHudHudDock" data-hudhud-drawer-dock="true" data-listening={hudHudDock.listening?"true":"false"} aria-label={hudHudDock.listening?"HudHud is listening":"Talk to HudHud"} disabled={hudHudDock.disabled} onClick={hudHudDock.onListen}><span aria-hidden="true">{hudHudDock.listening?"Listening":"Talk to HudHud"}</span></button>}
   {hudHudDock?.status&&<p className="smhDrawerHudHudStatus" role="status">{hudHudDock.status}</p>}
   <h2 className="smhRecentScreenReader">1LiveReCents</h2>
   {open&&(guest||privateScope)&&<HomeRequestActivity state={requestActivity} ownerId={guest?null:privateScope} sessionId={requestSessionId} onSelect={onSelectActivity?async id=>{const selected=await onSelectActivity(id);if(selected)onClose();return selected}:undefined}/>}
   {!privateScope&&<p className="smhDrawerEmpty">Sign in for your recent app activity.</p>}
   {privateScope&&<AccountIncomingRecents key={privateScope} ownerId={privateScope} onNavigate={navigate}/>}
   {privateScope&&<AccountRecentGroups key={privateScope} ownerId={privateScope} onNavigate={navigate}/>}
   {privateScope&&<HomeSavedChats key={privateScope} ownerId={privateScope} onSelect={onSelectHistory?async id=>{const selected=await onSelectHistory(id);if(selected)onClose();return selected}:undefined}/>}
   {privateScope&&<nav aria-label="Your HudHud account">
    <button type="button" className="smhDrawerRow" aria-expanded={plugins} aria-controls="smhDrawerPlugins" onClick={()=>setPlugins(value=>!value)}>
     <span className="smhDrawerIcon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3v5m6-5v5M7 8h10v3a5 5 0 0 1-10 0V8Zm5 8v5"/></svg></span><span>Plugins<small>Connect your own apps</small></span><i aria-hidden="true">{plugins?"⌄":"›"}</i>
    </button>
    {open&&plugins&&<section key={privateScope} id="smhDrawerPlugins" className="smhDrawerPluginPanel" aria-label="Plugin availability"><SocialConnectionsWidget/></section>}
    <button type="button" className="smhDrawerRow" onClick={()=>settings("live")}><span className="smhDrawerIcon" aria-hidden="true"><LrcIcon kind="connections"/></span><span>Connected accounts<small>Manage connections</small></span><i aria-hidden="true">›</i></button>
    <button type="button" className="smhDrawerRow" onClick={()=>settings("app")}><span className="smhDrawerIcon" aria-hidden="true"><LrcIcon kind="privacy"/></span><span>Permissions & privacy<small>Control your app preferences</small></span><i aria-hidden="true">›</i></button>
    <button type="button" className="smhDrawerRow" onClick={()=>settings("home")}><span className="smhDrawerIcon" aria-hidden="true"><LrcIcon kind="settings"/></span><span>Account settings<small>Your profile and HudHud</small></span><i aria-hidden="true">›</i></button>
   </nav>}
   {privateScope&&privateContent&&<section key={privateScope} className="smhDrawerPrivateContent" aria-label="Your private files and activity">{privateContent}</section>}
   {/* Legacy non-private controls may stay mounted on this draft. The integrated
       header entry never reparents live HudHud controls into this slot. */}
   {!guest&&<div className="smhDrawerAdmin">{children}</div>}
   <footer>{privateScope&&onSignOutRequest?<>
    <button type="button" className="smhDrawerReturn" onClick={onClose}>Return to Home</button>
    <button type="button" ref={lastControl} className="smhDrawerReturn smhDrawerSignOut" onClick={onSignOutRequest}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5"/><path d="M14 8l4 4-4 4M18 12H8"/></svg>Sign out</button>
   </>:<button type="button" ref={lastControl} className="smhDrawerReturn" onClick={onClose}>Return to Home</button>}</footer>
  </aside>
  {open&&<button type="button" className="smhDrawerDismiss" tabIndex={-1} {...drag.handlers} onClick={event=>{if(!drag.consumeClick(event))onClose()}} aria-label="Return to the ongoing presentation"/>}
 </div>,document.body);
}
