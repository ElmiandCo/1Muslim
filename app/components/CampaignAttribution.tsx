"use client";
import {useEffect,useState} from "react";
import {campaignFromSearch,readBrowserCampaign,saveBrowserCampaign,clearBrowserCampaign} from "../../lib/campaign-attribution";

// Only tagged entry visits show this optional, first-party measurement choice.
export default function CampaignAttribution(){
 const [code,setCode]=useState<string|null>(null);
 useEffect(()=>{
  const candidate=campaignFromSearch(window.location.search);
  if(candidate&&!readBrowserCampaign())setCode(candidate);
 },[]);
 if(!code)return null;
 const choose=(allow:boolean)=>{
  if(allow)saveBrowserCampaign(code);else clearBrowserCampaign();
  setCode(null);
 };
 return <aside aria-label="Optional campaign measurement" style={{position:"fixed",bottom:"max(16px,env(safe-area-inset-bottom))",left:16,right:16,maxWidth:420,zIndex:10020,background:"#fff",color:"#172033",padding:16,border:"1px solid #c6cbd6",borderRadius:16,boxShadow:"0 8px 28px #0003",fontSize:13}}>
  <strong>Help us measure this campaign?</strong>
  <p style={{margin:"8px 0 12px"}}>If you agree, we keep this campaign code in this tab for up to 24 hours and attach it to a checkout you start. No HudHud questions or religious activity are included in this measurement. You can continue without it.</p>
  <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
   <button type="button" onClick={()=>choose(true)} style={{padding:"8px 12px",background:"#4632a5",color:"white",border:0,borderRadius:8}}>Allow measurement</button>
   <button type="button" onClick={()=>choose(false)} style={{padding:"8px 12px",background:"#f1f2f5",color:"#172033",border:0,borderRadius:8}}>Not now</button>
  </div>
 </aside>;
}
