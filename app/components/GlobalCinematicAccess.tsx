"use client";

import dynamic from "next/dynamic";
import {usePathname,useRouter} from "next/navigation";
import {useCallback,useEffect,useState,type ReactNode} from "react";

const HudHudAccessPresentation=dynamic(()=>import("./HudHudAccessPresentation"),{ssr:false,loading:()=>null});
const SESSION_KEY="1muslim:welcome-cinema:declined-three:v1";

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
  try{if(sessionStorage.getItem(SESSION_KEY)==="dismissed"){setStatus("ready");return}}catch{}
  let active=true;
  const abort=new AbortController();
  const timeout=window.setTimeout(()=>abort.abort(),4500);
  setStatus("checking");
  // Only a verified backend entitlement bypasses the presentation for paying
  // members. Failure or guest status means the FREE three-choice path is shown.
  void fetch("/api/stripe/status",{cache:"no-store",credentials:"same-origin",signal:abort.signal})
   .then(async response=>{
    if(!response.ok)return false;
    const data=await response.json() as {unlocked?:unknown};
    return data.unlocked===true;
   })
   .catch(()=>false)
   .then(paid=>{if(active)setStatus(paid?"ready":"show")})
   .finally(()=>window.clearTimeout(timeout));
  return()=>{active=false;window.clearTimeout(timeout);abort.abort()};
 },[path,exempt]);
 const finish=useCallback(()=>{
  try{sessionStorage.setItem(SESSION_KEY,"dismissed")}catch{}
  setStatus("ready");
 },[]);
 const seePlans=useCallback((plan:"lifetime"|"unlocked"|"business")=>{router.push("/membership?plan="+plan)},[router]);
 if(exempt||status==="ready")return <>{children}</>;
 if(status==="checking")return <div className="accessChecking" role="status" aria-label="Preparing 1Muslim" style={{minHeight:"100dvh",display:"grid",placeItems:"center",background:"linear-gradient(140deg,#f7fbfa,#dcebe9)",color:"#163d36",fontFamily:"system-ui,sans-serif"}}><span style={{fontWeight:850,fontSize:"clamp(28px,7vw,42px)",letterSpacing:"-.075em"}}>1Muslim<span style={{fontSize:".55em",color:"#b28b4a"}}>.Live</span></span></div>;
 return <HudHudAccessPresentation onExit={finish} onViewPlans={seePlans}/>;
}
