"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {verifiedHudHudQuota,type HudHudQuota} from "../lib/hudhud-access-ladder.mjs";

export default function ProfileBillingUsage(){
 const [usage,setUsage]=useState<HudHudQuota|null>(null),[status,setStatus]=useState<"loading"|"ready"|"unavailable">("loading");
 const [billingBusy,setBillingBusy]=useState(false),[billingError,setBillingError]=useState("");
 const openBilling=async()=>{
  setBillingBusy(true);setBillingError("");
  try{
   const response=await fetch("/api/stripe/portal",{method:"POST",cache:"no-store"});
   const payload=await response.json() as {url?:unknown;error?:string};
   if(!response.ok||typeof payload.url!=="string")throw Error(payload.error||"Billing portal unavailable");
   const target=new URL(payload.url);
   if(target.protocol!=="https:"||(target.hostname!=="stripe.com"&&!target.hostname.endsWith(".stripe.com")))throw Error("Unexpected billing portal link");
   window.location.assign(target.href);
  }catch(error){setBillingError(error instanceof Error?error.message:"Billing portal unavailable")}
  finally{setBillingBusy(false)}
 };
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/discover/ask",{cache:"no-store",signal:controller.signal})
   .then(async res=>{if(!res.ok)throw Error("Unavailable");return res.json()})
   .then(payload=>{if(controller.signal.aborted)return;const quota=verifiedHudHudQuota(payload);setUsage(quota);setStatus(quota?"ready":"unavailable")})
   .catch(()=>{if(!controller.signal.aborted)setStatus("unavailable")});
  return()=>controller.abort();
 },[]);
 return <section className="profileEditor profileBillingPanel" aria-label="Billing and usage">
  <header className="editorIntro"><span className="eyebrow">PRIVATE ACCOUNT</span><h2>Billing &amp; Usage</h2><p>Your plan, payment settings and verified HudHud allowance in one place.</p></header>
  <div className="profileBillingGrid">
   <div className="profileBillingTile"><strong>Subscription</strong><p>Review your current membership and upgrade options.</p><Link href="/membership">Manage plans <span aria-hidden="true">↗</span></Link></div>
   <div className="profileBillingTile"><strong>Payments</strong><p>Review invoices, payment methods and renewal settings in the secure billing portal.</p><button type="button" disabled={billingBusy} onClick={()=>void openBilling()}>{billingBusy?"Opening…":"Manage payments"} <span aria-hidden="true">↗</span></button>{billingError&&<small role="alert">{billingError}</small>}</div>
   <div className="profileBillingTile"><strong>HudHud usage</strong>
    <p role="status">{status==="loading"?"Checking your verified allowance…":status!=="ready"||!usage?"Usage temporarily unavailable":usage.allowance===null?"Unlimited responses on your current plan.":usage.remaining===null?"Usage temporarily unavailable":`${usage.allowance-usage.remaining} of ${usage.allowance} responses used · ${usage.remaining} remaining.`}</p>
    <Link href="/search">Open HudHud <span aria-hidden="true">↗</span></Link>
   </div>
  </div>
  <p className="profileBillingPrivacy">Payment details stay with the secure billing provider. This panel never stores card numbers.</p>
 </section>;
}
