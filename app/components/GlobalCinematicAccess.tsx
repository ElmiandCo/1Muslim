"use client";

import dynamic from "next/dynamic";
import {usePathname,useRouter} from "next/navigation";
import {useCallback,useEffect,useState,type ReactNode} from "react";

const HudHudAccessPresentation=dynamic(()=>import("./HudHudAccessPresentation"),{ssr:false,loading:()=>null});
const SESSION_KEY="1muslim:welcome-cinema:declined-three:v1";
const PERSISTENT_KEY="1muslim:welcome-cinema:dismissed:v2";
let dismissedInThisTab=false;

// Remember the visitor's choice across routes, refreshes, and future visits.
// The legacy session key is recognized so already-dismissed visitors do not
// get the presentation again after this update.
function hasDismissedWelcome(){
 if(dismissedInThisTab)return true;
 try{
  if(localStorage.getItem(PERSISTENT_KEY)==="dismissed"){
   dismissedInThisTab=true;return true;
  }
 }catch{}
 try{
  if(sessionStorage.getItem(SESSION_KEY)==="dismissed"){
   rememberDismissal();return true;
  }
 }catch{}
 return false;
}
function rememberDismissal(){
 dismissedInThisTab=true;
 try{localStorage.setItem(PERSISTENT_KEY,"dismissed")}catch{}
 try{sessionStorage.setItem(SESSION_KEY,"dismissed")}catch{}
}

/** Membership marketing is a skippable introduction, NOT a server authorization policy.
 * Core access, billing, private data and subscription checks remain server-controlled.
 */
export function accessEntranceExempt(pathname:string){
 const path=pathname.toLowerCase();
 return [
  "/auth","/membership","/unlocked","/preview","/api","/terms",
  "/privacy","/data-policy","/callback","/payment","/checkout",
  "/quran","/qur-an","/prayer","/salah","/qibla",
  "/learning-to-pray","/quran-recitals",".well-known"
 ].some(part=>path===part||path.startsWith(part+"/"))
 ||path.startsWith("/_next/")||path.startsWith("/favicon")||path.startsWith("/robots");
}
export default function GlobalCinematicAccess({children}:{children:ReactNode}){
 const path=usePathname()||"/";
 const router=useRouter();
 const [status,setStatus]=useState<"checking"|"show"|"ready">("checking");
 const exempt=accessEntranceExempt(path);
 useEffect(()=>{
  if(exempt){setStatus("ready");return}
  if(hasDismissedWelcome()){setStatus("ready");return}
  let active=true;
  const abort=new AbortController();
  const timeout=window.setTimeout(()=>abort.abort(),4500);
  setStatus("checking");
  // Only verified backend entitlement bypasses a first-time welcome.
  // The welcome is marketing, never an authentication or payment lock.
  void fetch("/api/stripe/status",{cache:"no-store",credentials:"same-origin",signal:abort.signal})
   .then(async response=>{
    if(!response.ok)return false;
    const data=await response.json() as {unlocked?:unknown};
    return data.unlocked===true;
   })
   .catch(()=>false)
   .then(paid=>{if(active)setStatus(paid||hasDismissedWelcome()?"ready":"show")})
   .finally(()=>window.clearTimeout(timeout));
  return()=>{active=false;window.clearTimeout(timeout);abort.abort()};
 },[path,exempt]);
 const finish=useCallback(()=>{
  // Exiting with X, browser Back, completing Not now, or viewing plans
  // all mean no repeat presentation for this browser.
  rememberDismissal();
  setStatus("ready");
 },[]);
 const seePlans=useCallback(()=>{finish();router.push("/membership")},[finish,router]);
 useEffect(()=>{
  const onPageShow=()=>{if(hasDismissedWelcome())setStatus("ready")};
  const onStorage=(event:StorageEvent)=>{
   if(event.key===PERSISTENT_KEY&&event.newValue==="dismissed"){rememberDismissal();setStatus("ready")}
  };
  window.addEventListener("pageshow",onPageShow);
  window.addEventListener("storage",onStorage);
  return()=>{window.removeEventListener("pageshow",onPageShow);window.removeEventListener("storage",onStorage)};
 },[]);
 useEffect(()=>{
  if(exempt||status==="ready")return;
  // Safari/iOS browser Back may leave this route: remember the exit so
  // returning from history never reopens the presentation.
  const onBack=()=>finish();
  // Cross-document iPhone Safari Back uses pagehide rather than popstate.
  // The choice is kept even if the visitor navigates away during this scene.
  const onLeave=()=>rememberDismissal();
  window.addEventListener("popstate",onBack);
  window.addEventListener("pagehide",onLeave);
  return()=>{window.removeEventListener("popstate",onBack);window.removeEventListener("pagehide",onLeave)};
 },[status,exempt,finish]);
 if(exempt||status==="ready")return <>{children}</>;
 if(status==="checking")return <div className="accessChecking" role="status" aria-label="Preparing 1Muslim" style={{minHeight:"100dvh",display:"grid",placeItems:"center",background:"linear-gradient(140deg,#f7fbfa,#dcebe9)",color:"#163d36",fontFamily:"system-ui,sans-serif"}}><span style={{fontWeight:850,fontSize:"clamp(28px,7vw,42px)",letterSpacing:"-.075em"}}>1Muslim<span style={{fontSize:".55em",color:"#b28b4a"}}>.Live</span></span></div>;
 return <HudHudAccessPresentation onExit={finish} onViewPlans={seePlans}/>;
}
