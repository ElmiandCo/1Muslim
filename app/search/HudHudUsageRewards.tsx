"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {useHomeEntryReady} from "./HomeIntroBoundary";
import HudHudUsageUpgrade from "./HudHudUsageUpgrade";
import {HUDHUD_MEMBERSHIP_ACTIVE,type UpgradePlan} from "../lib/hudhud-usage-upgrade.mjs";
import {HUDHUD_USAGE_EVENT,HUDHUD_USAGE_REQUEST,HUDHUD_RATING_HOLD_MS,HUDHUD_RATING_COLLAPSE_MS,
 bindUsageFeedbackScope,normalizeUsageLedger,readUsageLedger,writeUsageLedger,observeUsage,
 recordCompletedSearch,ratePresentationGroup,usageCopy,usageRemaining,usageAllowance,type UsageLedger,type UsageCopy,type UsageRemaining} from "../lib/hudhud-usage-rewards.mjs";
import "./hudhud-usage-rewards.css";
type Prompt={id:number;selected:number;collapse:boolean};
type Notice=UsageCopy&{id:number;duration:number;explicit?:boolean;celebration?:boolean};
export default function HudHudUsageRewards({scope,pricesVisible,preparing,say}:{scope:string;pricesVisible:boolean;preparing:boolean;say?:(text:string)=>void}){
 const ready=useHomeEntryReady(),ledger=useRef<UsageLedger>(normalizeUsageLedger(null));
 const [notice,setNotice]=useState<Notice|null>(null),[prompt,setPrompt]=useState<Prompt|null>(null);
 const timers=useRef({usage:0,rating:0,collapse:0});
 const seq=useRef(0),locked=useRef(true),introRead=useRef(false),observed=useRef(false);
 const inFlight=useRef<AbortController|null>(null),explicitPending=useRef(false),cardOpen=useRef(false),paidAt=useRef(0);
 const actions=useRef({say,preparing});actions.current={say,preparing};
 const save=(next:UsageLedger)=>{ledger.current=next;writeUsageLedger(scope,next)};
 const show=(remaining:UsageRemaining,explicit=false,allowance=100)=>{
  const copy=usageCopy(remaining,ledger.current.searches,allowance);
  clearTimeout(timers.current.usage);
  const persistent=explicit||cardOpen.current;
  cardOpen.current=persistent;
  const duration=persistent?0:3400;
  setNotice({...copy,id:++seq.current,duration,explicit:persistent});
  if(!persistent)timers.current.usage=window.setTimeout(()=>setNotice(null),duration);
  if(explicit)actions.current.say?.(copy.spoken);
 };
 const closeCard=()=>{cardOpen.current=false;clearTimeout(timers.current.usage);setNotice(null)};
 const celebrate=(plan:UpgradePlan,text:string)=>{
  if(paidAt.current)return;paidAt.current=Date.now();cardOpen.current=false;
  clearTimeout(timers.current.usage);inFlight.current?.abort();explicitPending.current=false;
  setNotice({...usageCopy(null,ledger.current.searches),title:"Alhamdulillah! Unlimited "+(plan==="pro"?"Pro":"Unlocked"),detail:text,spoken:text,id:++seq.current,duration:5200,celebration:true});
  window.dispatchEvent(new Event(HUDHUD_MEMBERSHIP_ACTIVE));
  actions.current.say?.(text);
  timers.current.usage=window.setTimeout(()=>setNotice(null),5200);
 };
 const openRating=()=>{
  clearTimeout(timers.current.rating);clearTimeout(timers.current.collapse);
  locked.current=false;setPrompt({id:++seq.current,selected:0,collapse:false});
  timers.current.rating=window.setTimeout(()=>{locked.current=true;setPrompt(null)},9000);
 };
 const apply=(remaining:UsageRemaining,completedSearch:boolean,explicit=false,allowance=100)=>{
  ledger.current=normalizeUsageLedger(ledger.current);
  if(completedSearch){
   const result=recordCompletedSearch(ledger.current);save(result.ledger);
   if(result.rate)openRating();
  }
  if(remaining!==undefined){
   observed.current=true;
   const result=observeUsage(ledger.current,remaining,allowance);save(result.ledger);
   if(explicit||cardOpen.current||result.milestone!==null)show(remaining,explicit,allowance);
  }else if(explicit)show(undefined,true);
 };
 const read=async(explicit:boolean)=>{
  if(actions.current.preparing&&!explicit)return;
  inFlight.current?.abort();
  const controller=new AbortController();inFlight.current=controller;explicitPending.current=explicit;
  try{
   const response=await fetch("/api/discover/ask",{cache:"no-store",signal:controller.signal});
   if(!response.ok)throw Error("Usage unavailable");
   const data=await response.json();
   if(!controller.signal.aborted)apply(usageRemaining(data),false,explicit,usageAllowance(data));
  }catch{if(!controller.signal.aborted&&explicit)show(undefined,true)}
  finally{if(inFlight.current===controller){inFlight.current=null;explicitPending.current=false}}
 };
 useLayoutEffect(()=>{
  ledger.current=readUsageLedger(scope);
  const unbind=bindUsageFeedbackScope(scope);
  const answer=(event:Event)=>{
   const detail=(event as CustomEvent<{remaining:UsageRemaining;completedSearch:boolean}>).detail;
   if(!detail)return;
   const explicit=explicitPending.current;
   inFlight.current?.abort();inFlight.current=null;explicitPending.current=false;
   const remaining=usageRemaining(detail);
   apply(paidAt.current>0&&Date.now()-paidAt.current<8000&&typeof remaining==="number"&&!explicit?undefined:remaining,detail.completedSearch===true,explicit,usageAllowance(detail));
  };
  const request=()=>{paidAt.current=0;void read(true)};
  window.addEventListener(HUDHUD_USAGE_EVENT,answer);
  window.addEventListener(HUDHUD_USAGE_REQUEST,request);
  return()=>{
   unbind();inFlight.current?.abort();explicitPending.current=false;
   Object.values(timers.current).forEach(timer=>clearTimeout(timer));
   window.removeEventListener(HUDHUD_USAGE_EVENT,answer);
   window.removeEventListener(HUDHUD_USAGE_REQUEST,request);
  };
 },[scope]);
 // The actual verified zero/5% state appears once, after the pricing exit.
 // No invented demo balance and no automatic banner for unlimited accounts.
 useEffect(()=>{
  if(!ready||pricesVisible||preparing||introRead.current)return;
  introRead.current=true;
  if(!observed.current)void read(false);
 },[ready,pricesVisible,preparing]);
 const choose=(value:number)=>{
  if(locked.current||!prompt)return;
  locked.current=true;save(ratePresentationGroup(ledger.current,value));
  clearTimeout(timers.current.rating);clearTimeout(timers.current.collapse);
  const id=prompt.id;
  setPrompt(old=>old?.id===id?{...old,selected:value}:old);
  timers.current.rating=window.setTimeout(()=>{
   setPrompt(old=>old?.id===id?{...old,collapse:true}:old);
   timers.current.collapse=window.setTimeout(()=>setPrompt(old=>old?.id===id?null:old),HUDHUD_RATING_COLLAPSE_MS);
  },HUDHUD_RATING_HOLD_MS);
 };
 if(!notice&&!prompt)return null;
 return <div className="hhUsageRewardOverlay">
  {notice&&<section key={notice.explicit?"progress":notice.id} className="hhUsageNotice" data-explicit={notice.explicit===true} data-celebration={notice.celebration===true} style={notice.explicit?undefined:{animationDuration:notice.duration+"ms"}} aria-label="HudHud usage" onPointerDown={notice.explicit?e=>e.stopPropagation():undefined}>
   <div role="status" aria-live="polite"><strong>{notice.title}</strong><small>{notice.detail}</small></div>
   {notice.percent!==null?<div className="hhUsageTrack" role="progressbar" aria-label="Free answers used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={notice.percent}><span style={{width:notice.percent+"%"}}/></div>:notice.title.includes("Unlimited")&&<div className="hhUsageUnlimited" aria-label="Unlimited access">∞ <span>Unlimited access</span></div>}
   {notice.explicit&&<HudHudUsageUpgrade scope={scope} unlimited={notice.title==="Unlimited HudHud"} onVerified={celebrate} onClose={closeCard}/>}
  </section>}
  {prompt&&!notice?.explicit&&<section className="hhRatingPrompt" key={prompt.id} data-collapse={prompt.collapse} data-rated={prompt.selected>0} aria-label="Optional rating for your last five searches" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
   <small>{prompt.selected?"Thank you!":"How were your last five presentations?"}</small>
   <div className="hhRatingStars" role="group" aria-label="Rate the last five presentations from one to five stars">
    {[1,2,3,4,5].map(n=><button type="button" key={n} aria-label={n+" out of 5 stars"} aria-pressed={prompt.selected>0&&n<=prompt.selected} aria-disabled={prompt.selected>0} onClick={()=>choose(n)}>{n<=prompt.selected?"★":"☆"}</button>)}
   </div>
   {!prompt.selected&&<button type="button" className="hhRatingDismiss" aria-label="Skip presentation rating" onClick={()=>{locked.current=true;clearTimeout(timers.current.rating);setPrompt(null)}}>×</button>}
  </section>}
 </div>;
}
