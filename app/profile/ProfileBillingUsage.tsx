"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {verifiedHudHudQuota,type HudHudQuota} from "../lib/hudhud-access-ladder.mjs";

export default function ProfileBillingUsage(){
 const [usage,setUsage]=useState<HudHudQuota|null>(null),[status,setStatus]=useState<"loading"|"ready"|"unavailable">("loading");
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
   <div className="profileBillingTile"><strong>Payments</strong><p>Review invoices, payment methods and renewal settings in the secure billing portal.</p><Link href="/unlocked">Open billing <span aria-hidden="true">↗</span></Link></div>
   <div className="profileBillingTile"><strong>HudHud usage</strong>
    <p role="status">{status==="loading"?"Checking your verified allowance…":status!=="ready"||!usage?"Usage temporarily unavailable":usage.allowance===null?"Unlimited responses on your current plan.":usage.remaining===null?"Usage temporarily unavailable":`${usage.allowance-usage.remaining} of ${usage.allowance} responses used · ${usage.remaining} remaining.`}</p>
    <Link href="/search">Open HudHud <span aria-hidden="true">↗</span></Link>
   </div>
  </div>
  <p className="profileBillingPrivacy">Payment details stay with the secure billing provider. This panel never stores card numbers.</p>
 </section>;
}
