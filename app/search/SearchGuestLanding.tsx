"use client";
import HudHudHomeTheme from "./HudHudHomeTheme";
import {HomeDrawerHeaderEntry} from "./HomeAccountDrawer";
import {useHomeRequestActivity} from "./useHomeRequestActivity";
import {jumpToHomeConversationEntry} from "./home-conversation-jump";
import "./home-account-drawer.css";
import {tryHudHudInPlaceAnswer} from "../lib/hudhud-in-place-answer";
import {interfaceAction} from "../lib/hudhud-interface";

import {paneRequest} from "../lib/hudhud-pane-request";
import {cinemaCommand} from "../lib/hudhud-cinema";
import {nasaCommand} from "../lib/hudhud-nasa";
import {hudHudLiveColorCue} from "../lib/hudhud-live-color-intent";
import {captureHomeReference} from "../lib/hudhud-live-screen-context";
import type {FusionPort} from "../lib/hudhud-fusion";
import Link from "next/link";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type FormEvent,type CSSProperties} from "react";
import AnimatedMuslimBrand from "../components/AnimatedMuslimBrand";
import SearchGuestHudHudHome from "./SearchGuestHudHudHome";
import {hudHudProfileSlideIntent} from "../lib/hudhud-profile-slide-intent.mjs";
import {homeSearchComposerHeight,homeSearchLift,homeSearchEnterSubmits} from "./home-search-composer";
import SearchCinematicRipples from "./SearchCinematicRipples";
import SearchFeatureRails from "./SearchFeatureRails";
import FridayOwnershipCelebration from "./FridayOwnershipCelebration";
import "./search-member-home.css";
import "./search-home-autogrow.css";
import "./search-home-editorial-fit.css";
import "./search-guest-member-parity.css";
import "./hudhud-profile-slide.css";
import "./search-cinematic-black.css";

type Props={
 value:string;
 onValueChange:(value:string)=>void;
 onSubmit:()=>void;
 question:string;
 requestId:number;
 voiceOn:boolean;
 onToggleVoice:()=>void;
 voiceNotice?:string;
 onSignIn:()=>void;
 onJoin:()=>void;
 onOpenResults:(question:string)=>void;
 onOpenHudHud:()=>void;
 onPhotoQuery:(question:string)=>void;
};

/**
 * Guests enter the SAME signed-in Search Home shell: header, name/welcome
 * band, Search pill, story/media stage, membership row and compact Explore.
 * Authentication affects identity and access, not geometry. The HudHud
 * guest avatar starts at the pill's RIGHT; the member Home owns the existing
 * right-to-left smhAvatarTravel animation on sign-in.
 */
export default function SearchGuestLanding({
 value,onValueChange,onSubmit,question,requestId,voiceOn,onToggleVoice,
 voiceNotice="",onSignIn,onJoin,onOpenResults,onOpenHudHud,onPhotoQuery
}:Props){
 const activity=useHomeRequestActivity(null);
 const guestHomeRoot=useRef<HTMLElement>(null);
 const selectActivity=async(id:string)=>{
  const anchor=activity.completedAnchor(id);if(!anchor)return false;
  return jumpToHomeConversationEntry(guestHomeRoot.current,anchor,()=>{const current=activity.completedAnchor(id);return current?.conversationId===anchor.conversationId&&current?.messageId===anchor.messageId});
 };
 const localCommands:FusionPort=useRef(null);
 const [publicTopic,setPublicTopic]=useState("");
 const submittedScene=useRef<ReturnType<typeof captureHomeReference>>(null);
 const micToggle=useRef<(()=>void)|null>(null);
 const micListen=useRef<(()=>void)|null>(null);
 const registerMicListen=useCallback((listen:(()=>void)|null)=>{micListen.current=listen},[]);
 const micPowerToggle=useRef<(()=>void)|null>(null);
 const registerMicPowerToggle=useCallback((toggle:(()=>void)|null)=>{micPowerToggle.current=toggle},[]);
 const [micPower,setMicPower]=useState({armed:false,active:false,available:false});
 const onMicPowerStateChange=useCallback((armed:boolean,active:boolean,available:boolean)=>{
  setMicPower({armed,active,available});
 },[]);
 const micStop=useRef<(()=>void)|null>(null);
 const registerMicStop=useCallback((stop:(()=>void)|null)=>{micStop.current=stop},[]);
 const micDecline=useRef<(()=>void)|null>(null);
 const registerMicToggle=useCallback((toggle:(()=>void)|null)=>{micToggle.current=toggle},[]);
 const registerMicDecline=useCallback((decline:(()=>void)|null)=>{micDecline.current=decline},[]);
 const [micPermissionResolved,setMicPermissionResolved]=useState(false);
 const [micActive,setMicActive]=useState(false);
 const [micStatus,setMicStatus]=useState("");
 const guestInput=useRef<HTMLTextAreaElement>(null);
 const guestMeasure=useRef<HTMLSpanElement>(null);
 const [composerHeight,setComposerHeight]=useState(40);
 const [composerOpen,setComposerOpen]=useState(false);
 useLayoutEffect(()=>{
  const editor=guestInput.current,measure=guestMeasure.current;
  if(!editor||!measure)return;
  // Invisible mirror measures without collapsing/re-expanding the real text.
  const sync=()=>{
   const height=homeSearchComposerHeight(measure.scrollHeight);
   if(editor.style.height!==height+"px")editor.style.height=height+"px";
   editor.style.overflowY=measure.scrollHeight>height+1?"auto":"hidden";
   if(document.activeElement!==editor)editor.scrollTop=editor.scrollHeight;
   setComposerHeight(current=>current===height?current:height);
  };
  sync();window.addEventListener("resize",sync);
  return()=>window.removeEventListener("resize",sync);
 },[value,composerOpen]);
 const [night,setNight]=useState(false);
 useEffect(()=>{
  const device=window.matchMedia("(prefers-color-scheme: dark)");
  const sync=(event?:Event)=>{
   const preview=event instanceof CustomEvent?event.detail?.night:undefined;
   if(typeof preview==="boolean"){setNight(preview);return}
   let mode:string|null=null;
   try{mode=localStorage.getItem("1muslim-theme-mode")||localStorage.getItem("1muslim-theme")}catch{}
   setNight(mode==="night"||mode==="dark"||(mode==="auto"&&device.matches));
  };
  sync();window.addEventListener("1muslim:theme-changed",sync);window.addEventListener("hudhud:theme-preview",sync);
  device.addEventListener("change",sync);
  return()=>{window.removeEventListener("hudhud:theme-preview",sync);window.removeEventListener("1muslim:theme-changed",sync);device.removeEventListener("change",sync)};
 },[]);

 const onMicStateChange=useCallback((active:boolean,status:string,resolved:boolean)=>{
  setMicActive(active);setMicStatus(status);setMicPermissionResolved(resolved);
 },[]);
 const submit=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  if(hudHudProfileSlideIntent(value)){setComposerOpen(false);onSignIn();return}
  if(tryHudHudInPlaceAnswer(value)){onValueChange("");return}
  submittedScene.current=captureHomeReference(value);
  if((nasaCommand(value)||interfaceAction(value))&&localCommands.current?.(value)){onValueChange("");submittedScene.current=null;return}
  if(value.trim())micStop.current?.();
  if((cinemaCommand(value)||paneRequest(value)||/\b(?:pane|screen|on the (?:left|right|top|bottom))\b/i.test(value))&&localCommands.current?.(value)){onValueChange("");submittedScene.current=null;return}
  if(hudHudLiveColorCue(value)&&localCommands.current?.(value)){onValueChange("");return}
  if(value.trim()){onSubmit();onValueChange("");setComposerOpen(false)}
 };
 return <main ref={guestHomeRoot} className={"smhPage dsPage dsHomeMode smhEditorialFit smhGuestMemberParity "+(night?"smhCinematicNight smhNight":"smhCinematicDay")}
  aria-label="1Muslim Search Home — guest">
  <SearchCinematicRipples/>
  <header className="smhHeader">
   <div className="smhHeaderLeft">
    <HomeDrawerHeaderEntry night={night} account={null} onSignIn={onSignIn} audio={{speaker:{enabled:voiceOn,onToggle:onToggleVoice},microphone:{enabled:micPower.armed,statusLabel:!micPower.armed?(micPower.available?"Off":"Unavailable"):micPower.active?"Listening":"Starting / reconnecting",disabled:!micPower.available&&!micPower.armed,onToggle:()=>micPowerToggle.current?.()}}} requestActivity={activity.requestActivity} requestSessionId={activity.requestSessionId} onSelectActivity={selectActivity} hudHudDock={{onListen:()=>micListen.current?.(),listening:micPower.active,disabled:!micPower.available,status:/^(?:Microphone|Tap the microphone|Voice recognition)/.test(micStatus)?micStatus:""}}/>
    <Link className="smhLogo" href="/search" aria-label="One Muslim.Live home">
     <AnimatedMuslimBrand/><span className="smhLogoLive">.Live</span>
    </Link>
   </div>
   <nav aria-label="Account shortcuts" className="smhUtilities">
    <HudHudHomeTheme night={night}/>
    <button type="button" className="smhHeaderSpeaker" aria-label={voiceOn?"Mute HudHud voice":"Enable HudHud voice"} title={voiceOn?"HudHud voice on":"HudHud voice off"} aria-pressed={voiceOn} onClick={onToggleVoice}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4"/>{voiceOn?<><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></>:<path d="m17 9 5 6m0-6-5 6"/>}</svg></button>
    <button className="smhOrb" type="button" aria-label="Sign in" title="Sign in" onClick={onSignIn}>
     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5"/><path d="M5.4 20c.4-4 2.7-6 6.6-6s6.2 2 6.6 6"/>
     </svg>
    </button>
    <button className="smhGuestJoin" type="button" onClick={onJoin}>Join 1Muslim</button>
   </nav>
  </header>
  {voiceNotice&&<span className="smhGuestVoiceNotice" role="status">{voiceNotice}</span>}
  <section className="smhWelcome" aria-label="Welcome to 1Muslim"
   data-search-expanded={composerHeight>58?"true":"false"}
   style={{"--smh-search-lift":homeSearchLift(composerHeight)+"px"} as CSSProperties}>
   <div className="smhGuestIdentity" aria-label="Welcome">
    <h1 className="smhName">Welcome</h1>
   </div>
   <div className="smhHeardRow smhGuestHeardRow">
    <span className="smhGuestListenDot" data-active={micActive?"true":"false"} aria-hidden="true"/>
    <button className="smhGuestListenControl" type="button" aria-pressed={micActive}
     aria-label={micActive?"Pause HudHud guest microphone":!micPermissionResolved?"Yes, enable HudHud microphone":"Enable HudHud guest microphone"}
     title={micActive?"Pause microphone":!micPermissionResolved?"Yes, request microphone access":"Tap to speak with HudHud"}
     onClick={()=>micToggle.current?.()}>
     <span>{micActive?"Listening · ask anything":!micPermissionResolved?"Yes, enable microphone":"Tap to speak with HudHud"}</span><span aria-hidden="true">⌄</span>
    </button>
    {!micPermissionResolved&&<button type="button" className="smhGuestMicLater"
     onClick={()=>micDecline.current?.()} aria-label="Not now, continue without microphone">Not now</button>}
   </div>
   <form className="smhSearchForm" data-expanded={composerHeight>58?"true":"false"} role="search" aria-label="Search with HudHud" onSubmit={submit}>
    <span className="smhGuestSearchGlyph" aria-hidden="true">
     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>
     </svg>
    </span>
    <div className="smhInputWrap">
     <textarea ref={guestInput} aria-label="Search 1Muslim with HudHud"
      placeholder="Search 1Muslim.Live" rows={1} spellCheck
      autoComplete="off" value={composerOpen?"":value} onChange={event=>onValueChange(event.target.value)}
      readOnly onFocus={()=>setComposerOpen(true)}
      onKeyDown={event=>{
       if(homeSearchEnterSubmits(event.key,event.shiftKey,event.nativeEvent.isComposing,
        window.matchMedia("(pointer:fine)").matches)){
        event.preventDefault();if(value.trim())event.currentTarget.form?.requestSubmit();
       }
      }} maxLength={900}/>
     <span className="smhGuestInputMeasure" ref={guestMeasure} aria-hidden="true">{composerOpen?" ":value||" "}</span>
    </div>
    <button className="smhSubmit" type="submit" aria-label="Ask HudHud" disabled={!value.trim()}>↗</button>
    <button className="smhAvatar smhGuestAvatar" type="button" onClick={onOpenHudHud}
     aria-label="Open HudHud companion" title="Talk with HudHud">
     <img src="/assets/hudhud-logo.PNG" alt=""/>
    </button>
   </form>
   {micStatus&&!micActive&&<span className="smhGuestMicStatus" role="status">{micStatus}</span>}
  </section>
  <div className="smhResponseSpace smhGuestResponseSpace">
   <FridayOwnershipCelebration/>
   <SearchGuestHudHudHome question={question} night={night} requestId={requestId} onRequestBegin={activity.begin} voiceOn={voiceOn} onSpeakerToggle={onToggleVoice} localCommands={localCommands} submittedScene={submittedScene}
    composer={{active:composerOpen,draft:value,onChange:onValueChange,
      onClose:()=>setComposerOpen(false),onSend:()=>guestInput.current?.form?.requestSubmit(),
      onVoiceResult:text=>onValueChange([value.trim(),text.trim()].filter(Boolean).join(" ").slice(0,900)),
      onProfileRequest:onSignIn}}
    onVoiceQuestion={onValueChange} onPublicSearch={setPublicTopic} registerMicStop={registerMicStop} registerMicToggle={registerMicToggle} registerMicListen={registerMicListen} registerMicDecline={registerMicDecline} onMicStateChange={onMicStateChange} registerMicPowerToggle={registerMicPowerToggle} onMicPowerStateChange={onMicPowerStateChange}
    onOpenResults={onOpenResults}/>
  </div>
  <div className="smhExplore" data-home-drawer-motion-surface="true">
   <SearchFeatureRails layout="editorial" query={publicTopic} onProfile={onSignIn} onPhotoQuery={onPhotoQuery}/>
   <footer style={{textAlign:"center",fontSize:14,lineHeight:1.6,padding:"20px 12px"}}>
    <Link href="/features/hudhud-ai" style={{color:"inherit",textUnderlineOffset:4}}>Meet HudHud, your Muslim AI voice assistant</Link>
   </footer>
  </div>
 </main>;
}
