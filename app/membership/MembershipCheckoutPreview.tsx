"use client";
import {useEffect,useState} from "react";

type Tier="security"|"unlocked"|"pro";
const plans=[
 {id:"security" as const,label:"Security Access",amount:"$1.00",period:"one time · for life",subtitle:"Permanent One Muslim ID access and the HudHud companion storyline.",className:"lifetime"},
 {id:"unlocked" as const,label:"HudHud Unlocked",amount:"$5.99",period:"first month · then $9.99/month",subtitle:"Includes lifetime Security Access, expanded HudHud presentations and presentation/style preferences.",className:"unlocked"},
 {id:"pro" as const,label:"HudHud Pro",amount:"$100.00",period:"per year",subtitle:"Includes lifetime Security Access and the annual premium HudHud membership.",className:"pro"}
];

export default function MembershipCheckoutPreview(){
 const [tier,setTier]=useState<Tier>("unlocked");
 useEffect(()=>{
  const requested=new URLSearchParams(window.location.search).get("plan");
  if(requested==="security"||requested==="unlocked"||requested==="pro")setTier(requested);
 },[]);
 const [sponsorCount,setSponsorCount]=useState(0);
 const [notice,setNotice]=useState(false);
 const selected=plans.find(plan=>plan.id===tier)!;
 const baseCents=tier==="security"?100:tier==="unlocked"?599:10000;
 const total=((baseCents+sponsorCount*100)/100).toFixed(2);
 const choose=(next:Tier)=>{setTier(next);setNotice(false)};
 return <>
  <section className="membershipCards" aria-label="1Muslim membership options">{plans.map(option=>
   <article key={option.id} className={"membershipCard "+option.className+(tier===option.id?" membershipSelected":"")}>
    <div className="membershipEmblem" aria-hidden="true">{option.id==="security"?"◇":option.id==="unlocked"?"H":"✦"}</div>
    <h2>{option.label}</h2><p className="membershipAmount">{option.amount}</p><span className="membershipPeriod">{option.period}</span>
    <p>{option.subtitle}</p>
    <button type="button" className="membershipChoose" aria-pressed={tier===option.id}
     onClick={()=>choose(option.id)}>{tier===option.id?"✓ Selected":"Select plan"}</button>
   </article>)}
  </section>
  <section id="sponsor" className="membershipSponsor" aria-label="Sponsor lifetime access">
   <div><span className="membershipEyebrow">SHARE ACCESS</span><h2>Sponsor another member</h2>
    <p>Each $1 sponsorship would fund one additional lifetime Security Access place once payments are enabled. Sponsorship is optional.</p></div>
   <div className="membershipSponsorCounter">
    <button type="button" aria-label="Sponsor one fewer member" disabled={sponsorCount===0}
     onClick={()=>{setSponsorCount(n=>Math.max(0,n-1));setNotice(false)}}>−</button>
    <output aria-live="polite" aria-label={sponsorCount+" sponsored memberships"}>{sponsorCount}</output>
    <button type="button" aria-label="Sponsor one more member" disabled={sponsorCount===100}
     onClick={()=>{setSponsorCount(n=>Math.min(100,n+1));setNotice(false)}}>+</button>
   </div>
  </section>
  <section className="membershipSummary" aria-label="Checkout preview">
   <div><small>SELECTED MEMBERSHIP</small><strong>{selected.label}</strong><span>{selected.period}</span></div>
   <div><small>SPONSORSHIPS</small><strong>{sponsorCount} × $1.00</strong><span>Additional lifetime access places</span></div>
   <div className="membershipSummaryTotal"><small>PREVIEW TOTAL</small><strong>{"$"+total}</strong><span>{tier==="unlocked"?"Today · subsequent months $9.99":tier==="pro"?"Annual renewal $100":"One-time access"}</span></div>
   <button type="button" className="membershipPreviewButton" onClick={()=>setNotice(true)}>
    Continue to checkout ↗
   </button>
   <p role="status" aria-live="polite">{notice
    ?"Checkout preview only. Stripe payments are not connected to these prices yet. You have not been charged, subscribed or granted access."
    :"Preview only — no payment will be collected. A verified Stripe checkout will replace this final step."}</p>
  </section>
 </>;
}
