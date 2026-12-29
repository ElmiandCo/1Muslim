"use client";
import type {ReactNode} from "react";
import {HUDHUD_GAME_OPEN_EVENT} from "../lib/hudhud-game-intent";

type MiniAppKind="shop"|"games"|"watch"|"stories"|"news"|"quran";
type MiniApp={label:string;kind:MiniAppKind;href?:string;event?:string};
const APPS:readonly MiniApp[]=[
 {label:"1Shop",kind:"shop",href:"/shop"},
 {label:"Games",kind:"games",event:HUDHUD_GAME_OPEN_EVENT},
 {label:"DeepWatch",kind:"watch",href:"/deepwatch"},
 {label:"Stories",kind:"stories",href:"/stories"},
 {label:"1News",kind:"news",href:"/qibla/newsroom"},
 {label:"Qur’an",kind:"quran",href:"/quran-library"},
];

function MiniGlyph({kind}:{kind:MiniAppKind}){
 const glyph:Record<MiniAppKind,ReactNode>={
  shop:<><path d="M4 9h16l-1 11H5L4 9Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></>,
  games:<><path d="M7 9h10a4 4 0 0 1 4 3l1 5a2.5 2.5 0 0 1-4 2l-3-3H9l-3 3a2.5 2.5 0 0 1-4-2l1-5a4 4 0 0 1 4-3Z"/><path d="M7 12v5m-2.5-2.5h5"/><circle cx="16.5" cy="12.5" r=".8" fill="currentColor" stroke="none"/><circle cx="19" cy="15" r=".8" fill="currentColor" stroke="none"/></>,
  watch:<><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3V9Z" fill="currentColor" stroke="none"/></>,
  stories:<><path d="m12 2 1.7 6.3L20 10l-6.3 1.7L12 18l-1.7-6.3L4 10l6.3-1.7L12 2Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/></>,
  news:<><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"/></>,
  quran:<><path d="M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1m0-14c2-2 5-2 9-1v14c-4-1-7-1-9 1V6Z"/><path d="M6 9h3m6 0h3"/></>,
 };
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{glyph[kind]}</svg>;
}

/** Discoverable first-party entry points; not account-specific rewards or orders. */
export default function LiveRecentsMiniApps({onNavigate,onClose}:{onNavigate:(href:string)=>void;onClose:()=>void}){
 const open=(app:MiniApp)=>{
  const event=app.event;
  if(event){
   // The Home game controller lives in SearchHudHudCardStack. Image Studio
   // can unmount that controller; do not dispatch a game event into the void.
   // Use the existing real Game Labs page only while that host is absent.
   if(!document.querySelector(".hhPanes[data-orb-mode],.hhPassThrough[data-orb-mode]")){
    onNavigate("/onekid/games");return;
   }
   onClose();
   requestAnimationFrame(()=>window.dispatchEvent(new Event(event)));
  }else if(app.href)onNavigate(app.href);
 };
 return <nav className="smhDrawerMiniApps" aria-label="Explore 1Muslim">
  <h2>Explore</h2>
  <div className="smhDrawerMiniAppGrid">{APPS.map(app=><button type="button" key={app.kind} onClick={()=>open(app)} aria-label={"Open "+app.label}>
   <span className="smhDrawerMiniAppIcon" data-kind={app.kind}><MiniGlyph kind={app.kind}/></span>
   <span className="smhDrawerMiniAppLabel">{app.label}</span>
  </button>)}</div>
 </nav>;
}
