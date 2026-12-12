"use client";
import {useEffect,useState,useRef} from "react";
import {usePathname,useSearchParams} from "next/navigation";
import {ANALYTICS_CHOICE_KEY,ANALYTICS_CHOICE_EVENT,GOOGLE_TAG_MANAGER_ID,consentState,publicAnalyticsPage,readAnalyticsChoice,saveAnalyticsChoice,type AnalyticsChoice} from "../lib/google-tag-analytics";

type TagWindow=Window&{dataLayer?:unknown[];__oneMuslimTagLoaded?:boolean};
const tagScriptId="one-muslim-google-tag-manager";
function queue(){const w=window as TagWindow;return w.dataLayer??(w.dataLayer=[])}
function gtag(..._args:unknown[]){queue().push(arguments)}
function useChoice(){
 const [choice,setChoice]=useState<AnalyticsChoice|null>(null);
 useEffect(()=>{
  const sync=()=>setChoice(readAnalyticsChoice());
  sync();window.addEventListener(ANALYTICS_CHOICE_EVENT,sync);
  window.addEventListener("storage",sync);window.addEventListener("pageshow",sync);
  return()=>{window.removeEventListener(ANALYTICS_CHOICE_EVENT,sync);window.removeEventListener("storage",sync);window.removeEventListener("pageshow",sync)};
 },[]);
 return choice;
}
export function GoogleAnalyticsPreferences(){
 const choice=useChoice();
 return <div style={{display:"grid",gap:10,marginTop:12}}>
  <p>Optional Google analytics measures visits to public pages. Advertising personalization is off. Only adults 18 and older should enable it for this browser session.</p>
  <div role="group" aria-label="Optional analytics" style={{display:"flex",gap:8,flexWrap:"wrap"}}>
   <button type="button" aria-pressed={choice==="granted"} onClick={()=>saveAnalyticsChoice("granted")} style={buttonStyle}>I am 18+ · Allow analytics</button>
   <button type="button" aria-pressed={choice==="denied"} onClick={()=>saveAnalyticsChoice("denied")} style={buttonStyle}>Keep analytics off</button>
  </div>
  <small role="status">{choice==="granted"?"Allowed for this tab session.":choice==="denied"?"Optional analytics is off.":"Optional analytics is off unless you allow it."}</small>
 </div>
}
const buttonStyle={minHeight:44,padding:"8px 13px",border:"1px solid currentColor",borderRadius:12,background:"transparent",color:"inherit",fontWeight:650,cursor:"pointer"} as const;

export default function GoogleTagAnalytics(){
 const pathname=usePathname()||"",search=useSearchParams()?.toString()||"";
 const choice=useChoice(),[hash,setHash]=useState("");
 const last=useRef(""),consent=useRef<boolean|null>(null);
 useEffect(()=>{
  const sync=()=>setHash(window.location.hash);
  sync();window.addEventListener("hashchange",sync);
  return()=>window.removeEventListener("hashchange",sync);
 },[]);
 useEffect(()=>{
  if(choice===null)return;
  // Re-read the actual URL at execution time so initial hydration cannot
  // accidentally enable tracking before the search/hash hooks settle.
  const page=publicAnalyticsPage(window.location.pathname,window.location.search,window.location.hash);
  const allowed=choice==="granted"&&!!page&&readAnalyticsChoice()==="granted";
  const w=window as TagWindow;
  if(!allowed){
   if(w.__oneMuslimTagLoaded&&consent.current!==false)gtag("consent","update",consentState(false));
   consent.current=false;last.current="";return;
  }
  if(!page)return;
  if(!w.__oneMuslimTagLoaded){
   gtag("consent","default",consentState(false));
   gtag("consent","update",consentState(true));
   gtag("set","allow_ad_personalization_signals",false);
   gtag("set","allow_google_signals",false);
   queue().push({"gtm.start":Date.now(),event:"gtm.js"});
   const script=document.createElement("script");
   script.id=tagScriptId;script.async=true;script.referrerPolicy="no-referrer";
   script.src="https://www.googletagmanager.com/gtm.js?id="+GOOGLE_TAG_MANAGER_ID;
   w.__oneMuslimTagLoaded=true;document.head.appendChild(script);
  }else if(consent.current!==true)gtag("consent","update",consentState(true));
  consent.current=true;
  if(last.current!==page.page_location){last.current=page.page_location;queue().push(page)}
 },[pathname,search,hash,choice]);

 // Do not change the Iris Gate or the core app interface; offer choice on
 // public informational pages and in the existing privacy/settings screens.
 if(choice!=="unset"||!["/about","/platform","/features","/features/hudhud-ai","/growth"].includes(pathname)||search||hash)return null;
 return <aside aria-label="Optional analytics choices" style={{position:"fixed",zIndex:900,right:14,bottom:"max(16px, env(safe-area-inset-bottom))",maxWidth:"min(340px, calc(100vw - 28px))",boxSizing:"border-box",padding:16,border:"1px solid #bdb8de",borderRadius:18,background:"#fff",color:"#25223e",boxShadow:"0 10px 30px #19152c26",fontSize:13}}>
  <strong>Help improve 1Muslim</strong><GoogleAnalyticsPreferences/>
  <a href="/privacy#section-6" style={{display:"inline-block",marginTop:10,color:"inherit"}}>Privacy details</a>
 </aside>
}
