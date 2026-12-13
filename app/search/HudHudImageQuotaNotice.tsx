"use client";
import {useEffect,useRef,useState} from "react";
import {IMAGE_QUOTA_EVENT,parseImageQuotaNotice,imageQuotaMessage,type ImageQuotaNotice} from "../lib/hudhud-image-quota-notice";

/** Non-blocking notification shared by guest/member Home and classic Search.
 * Never changes narration, entitlement, current image or presentation controls. */
export default function HudHudImageQuotaNotice(){
 const [notice,setNotice]=useState<ImageQuotaNotice|null>(null);
 const recent=useRef({key:"",at:0});
 useEffect(()=>{
  const onNotice=(event:Event)=>{
   const next=parseImageQuotaNotice((event as CustomEvent).detail);
   if(!next)return;
   const key=next.scope+":"+next.resetAt;
   const now=Date.now();
   if(recent.current.key===key&&now-recent.current.at<15000)return;
   recent.current={key,at:now};setNotice(next);
  };
  window.addEventListener(IMAGE_QUOTA_EVENT,onNotice);
  return()=>window.removeEventListener(IMAGE_QUOTA_EVENT,onNotice);
 },[]);
 useEffect(()=>{
  if(!notice)return;
  const remaining=notice.resetAt?Date.parse(notice.resetAt)-Date.now():12000;
  const timer=window.setTimeout(()=>setNotice(null),Math.max(0,Math.min(12000,remaining)));
  return()=>window.clearTimeout(timer);
 },[notice]);
 if(!notice)return null;
 return <aside role="status" aria-live="polite" aria-atomic="true" data-hudhud-image-quota={notice.scope}
  style={{position:"fixed",top:"calc(env(safe-area-inset-top, 0px) + 12px)",left:"50%",transform:"translateX(-50%)",
   width:"min(92vw, 520px)",zIndex:1000,background:"#17243a",color:"#fff",borderRadius:16,
   padding:"12px 44px 12px 16px",boxShadow:"0 6px 24px #0003",fontSize:14,lineHeight:1.5}}>
  <strong style={{display:"block",fontSize:15}}>Image-search limit reached</strong>
  <span>{imageQuotaMessage(notice)}</span>
  <button type="button" aria-label="Dismiss image-search limit notice" onClick={()=>setNotice(null)}
   style={{position:"absolute",right:8,top:8,width:32,height:32,border:"none",background:"transparent",color:"inherit",fontSize:22}}>×</button>
 </aside>;
}
