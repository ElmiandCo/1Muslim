"use client";
import {useEffect,useRef} from "react";
import {usePathname,useSearchParams} from "next/navigation";
import {MAINTENANCE_ACCOUNT_EVENT,MAINTENANCE_ACCOUNT_MESSAGE} from "../lib/guest-maintenance";

export default function MaintenanceAccountNotice(){
 const dialog=useRef<HTMLDialogElement>(null);
 const path=usePathname(),params=useSearchParams();
 const request=params.get("maintenance")==="account"||params.has("auth");
 useEffect(()=>{
  const open=()=>{const el=dialog.current;if(el&&!el.open)el.showModal()};
  window.addEventListener(MAINTENANCE_ACCOUNT_EVENT,open);
  if(request)open();
  return()=>window.removeEventListener(MAINTENANCE_ACCOUNT_EVENT,open);
 },[path,request]);
 const close=()=>{
  dialog.current?.close();
  const url=new URL(window.location.href);
  if(url.searchParams.has("maintenance")||url.searchParams.has("auth")){
   url.searchParams.delete("maintenance");url.searchParams.delete("auth");url.searchParams.delete("next");
   window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
  }
 };
 return <dialog ref={dialog} aria-labelledby="guest-maintenance-heading" aria-describedby="guest-maintenance-description"
  onCancel={e=>{e.preventDefault();close()}}
  onClick={e=>{if(e.target===e.currentTarget)close()}}
  style={{border:"1px solid #cbd0d8",borderRadius:24,width:"min(420px,calc(100% - 36px))",padding:0,background:"#fff",color:"#171723",boxShadow:"0 24px 90px #11182744",margin:"auto"}}>
  <style>{`dialog:has(#guest-maintenance-heading)::backdrop{background:rgba(18,17,32,.54);backdrop-filter:blur(6px)}@media(prefers-reduced-motion:no-preference){dialog:has(#guest-maintenance-heading)[open]{animation:guest-notice-in .2s ease-out}@keyframes guest-notice-in{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}}`}</style>
  <section style={{padding:"26px 24px 24px",textAlign:"center"}}>
   <div aria-hidden="true" style={{width:48,height:48,margin:"0 auto 17px",borderRadius:"50%",background:"radial-gradient(circle at 35% 25%,#fff,#ddd6fe 23%,#8974e8 57%,#37236a 90%)",boxShadow:"0 0 22px #9b82ef77"}}/>
   <p style={{fontSize:11,fontWeight:700,letterSpacing:2,color:"#6954aa",textTransform:"uppercase",margin:"0 0 9px"}}>Temporary guest mode</p>
   <h2 id="guest-maintenance-heading" style={{fontSize:25,lineHeight:1.16,letterSpacing:"-.04em",margin:"0 0 12px"}}>We're updating 1Muslim.Live</h2>
   <p id="guest-maintenance-description" style={{color:"#535363",lineHeight:1.55,margin:"0 0 22px",fontSize:15}}>{MAINTENANCE_ACCOUNT_MESSAGE}</p>
   <button type="button" autoFocus onClick={close} style={{width:"100%",border:0,borderRadius:13,background:"#292044",color:"#fff",fontWeight:650,fontSize:15,padding:"14px 16px",cursor:"pointer"}}>Continue as guest</button>
  </section>
 </dialog>
}
