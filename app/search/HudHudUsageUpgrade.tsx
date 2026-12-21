"use client";
import {useEffect,useRef,useState} from "react";
import {isCheckoutId,isUpgradePlan,parseUpgradeCatalog,paidUpgradeConfirmed,upgradeCongratulations,
 HUDHUD_PAYMENT_CHECK_MS,HUDHUD_PAYMENT_MAX_CHECKS,type UpgradePlan,type UpgradeCatalog} from "../lib/hudhud-usage-upgrade.mjs";
import {publishHudHudUsage} from "../lib/hudhud-usage-rewards.mjs";
type Member={unlocked?:boolean;securityAccess?:boolean;plan?:string|null;subscriptionStatus?:string|null;welcomeEligible?:boolean|null};
type Pending={sessionId:string;plan:UpgradePlan;at:number};
const money=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
const storageKey=(scope:string)=>"1muslim:hudhud-checkout-pending:v1:"+scope;
function recover(scope:string):Pending|null{
 try{
  const p=JSON.parse(sessionStorage.getItem(storageKey(scope))||"null");
  if(p&&isCheckoutId(p.sessionId)&&isUpgradePlan(p.plan)&&Number.isFinite(p.at)&&Date.now()-p.at>=0&&Date.now()-p.at<24*60*60*1000)return p;
  sessionStorage.removeItem(storageKey(scope));
 }catch{}
 return null;
}
export default function HudHudUsageUpgrade({scope,unlimited,onVerified,onClose}:{scope:string;unlimited:boolean;onVerified:(plan:UpgradePlan,text:string)=>void;onClose:()=>void}){
 const [catalog,setCatalog]=useState<UpgradeCatalog|null>(null),[member,setMember]=useState<Member|null>(null);
 const [loaded,setLoaded]=useState(false);
 const [pending,setPending]=useState<Pending|null>(null),[checking,setChecking]=useState(false);
 const [message,setMessage]=useState("");
 const alive=useRef(false),activeCheck=useRef(false);
 const activeSession=useRef<Pending|null>(null),checks=useRef(0),timer=useRef(0),controller=useRef<AbortController|null>(null);
 const callback=useRef(onVerified);callback.current=onVerified;
 const clearPending=()=>{
  activeSession.current=null;setPending(null);
  try{sessionStorage.removeItem(storageKey(scope))}catch{}
 };
 const check=async()=>{
  const p=activeSession.current;
  if(!alive.current||!p||activeCheck.current||document.hidden||checks.current>=HUDHUD_PAYMENT_MAX_CHECKS)return;
  activeCheck.current=true;checks.current++;setChecking(true);
  const ac=new AbortController();controller.current=ac;
  try{
   const response=await fetch("/api/membership/status?session_id="+encodeURIComponent(p.sessionId),{cache:"no-store",signal:ac.signal});
   const session=await response.json();
   if(!alive.current||ac.signal.aborted||activeSession.current!==p)return;
   if(response.status===401||response.status===403){
    setMessage("Sign in to the purchasing account to verify payment. Do not pay again.");checks.current=HUDHUD_PAYMENT_MAX_CHECKS;return;
   }
   if(response.ok&&session.status==="expired"){
    clearPending();setMessage("This checkout expired. You can choose an upgrade again.");return;
   }
   if(response.ok&&session.status==="paid"){
    const [m,u]=await Promise.all([
     fetch("/api/stripe/status",{cache:"no-store",signal:ac.signal}),
     fetch("/api/discover/ask",{cache:"no-store",signal:ac.signal})
    ]);
    const [membership,usage]=await Promise.all([m.json(),u.json()]);
    if(!alive.current||ac.signal.aborted||activeSession.current!==p)return;
    if(m.ok&&u.ok&&paidUpgradeConfirmed(session,membership,usage,p.plan)){
     setMember(membership);clearPending();setMessage("");publishHudHudUsage(usage,false);
     callback.current(p.plan,upgradeCongratulations(p.plan));return;
    }
    setMessage("Stripe received your payment. Confirming unlimited access — please do not pay again.");
   }else setMessage("Complete payment in the secure Stripe tab. We'll verify access when you return.");
  }catch{if(alive.current&&!ac.signal.aborted)setMessage("Payment verification is temporarily unavailable. Please do not pay again.")}
  finally{
   if(controller.current===ac){controller.current=null;activeCheck.current=false}
   if(alive.current&&!ac.signal.aborted){
    setChecking(false);
    if(activeSession.current&&checks.current<HUDHUD_PAYMENT_MAX_CHECKS&&!document.hidden){
     clearTimeout(timer.current);timer.current=window.setTimeout(()=>void check(),HUDHUD_PAYMENT_CHECK_MS);
    }
   }
  }
 };
 const wake=()=>{
  if(document.hidden||!activeSession.current||activeCheck.current)return;
  checks.current=0;clearTimeout(timer.current);void check();
 };
 useEffect(()=>{
  alive.current=true;
  const ac=new AbortController();
  void Promise.all([
   fetch("/api/membership/hudhud-offers",{cache:"no-store",signal:ac.signal}),
   fetch("/api/stripe/status",{cache:"no-store",signal:ac.signal})
  ]).then(async([c,m])=>{
   const catalogData=c.ok?parseUpgradeCatalog(await c.json()):null;
   const status=m.ok?await m.json() as Member:null;
   if(!ac.signal.aborted){setCatalog(catalogData);setMember(status);setLoaded(true)}
  }).catch(()=>{if(!ac.signal.aborted)setLoaded(true)});
  const previous=recover(scope);
  if(previous){activeSession.current=previous;setPending(previous);wake()}
  window.addEventListener("focus",wake);document.addEventListener("visibilitychange",wake);
  return()=>{alive.current=false;ac.abort();controller.current?.abort();controller.current=null;activeCheck.current=false;clearTimeout(timer.current);
   window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",wake)};
 },[scope]);
 const current=member?.unlocked?member.plan==="pro"?"HudHud Pro · annual":member.plan==="unlocked"?"HudHud Unlocked · monthly":"Unlimited membership":
  unlimited?"Unlimited access":member?.securityAccess?"Security Access · free HudHud allowance":"Free access";
 return <div className="hhUsageUpgrade" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
  <div className="hhUsagePlanLabel">Current plan: <strong>{loaded?current:"Checking…"}</strong></div>
  {!loaded?<small role="status">Checking current plans…</small>:
   pending?<><small role="status">{checking?"Checking payment…":message||"Payment confirmation pending."}</small>
    <button type="button" disabled={checking} onClick={wake}>Check payment</button>
    <a href={"/membership/complete?session_id="+encodeURIComponent(pending.sessionId)} target="_blank" rel="noopener noreferrer">Open verification ↗</a>
   </>:unlimited||member?.unlocked?<a href="/unlocked" target="_blank" rel="noopener noreferrer">Manage membership ↗</a>:
   <><div className="hhUsagePlans">
    {(catalog?.plans||[]).map(plan=><a className="hhUpgradePrimary" key={plan.id} href={"/membership?plan="+plan.id} target="_blank" rel="noopener noreferrer">
     <b>{plan.id==="pro"?"Go Pro":"Upgrade to Unlocked"}</b><span>{plan.id==="unlocked"&&member?.welcomeEligible!==false&&plan.firstMonthCents!==null?money(plan.firstMonthCents)+" eligible first month · then "+money(plan.cents)+"/month":money(plan.cents)+"/"+plan.interval}</span>
    </a>)}
   </div>
   {member&&!member.securityAccess&&<a href="/membership?plan=security" target="_blank" rel="noopener noreferrer">$1 lifetime access · 100 additional responses ↗</a>}
   {member&&!member.securityAccess&&<a href="/membership/sponsor" target="_blank" rel="noopener noreferrer">View sponsored lifetime places ↗</a>}
   <small>Unlimited while subscribed, subject to fair use and availability. Review renewal terms before paying.</small>
   {!member&&<a href="/membership" target="_blank" rel="noopener noreferrer">View plans and sign in ↗</a>}
   {!catalog?.enabled&&<small role="status">Card payments are temporarily unavailable.</small>}
   <a href="/membership" target="_blank" rel="noopener noreferrer">Review membership plans ↗</a>
   </>}
  {!pending&&message&&<small role="alert">{message}</small>}
  <button type="button" className="hhUsageDismiss" onClick={onClose}>{pending?"Return to presentation":unlimited||member?.unlocked?"Continue":"Continue for free"}</button>
 </div>;
}
