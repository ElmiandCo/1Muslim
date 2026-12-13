
"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
type Tier="security"|"unlocked"|"pro";
const plans=[
 {id:"security" as const,label:"Security Access",amount:"$1",cents:100,period:"One time · for life",description:"Your 1Muslim.Live ID and lifetime basic access, with 100 additional HudHud responses.",icon:"◇"},
 {id:"unlocked" as const,label:"HudHud Unlocked",amount:"$10.99",cents:1099,period:"$10.99/month",description:"Unlimited HudHud during your active subscription, preferences and included lifetime access.",icon:"H"},
 {id:"pro" as const,label:"HudHud Pro",amount:"$100",cents:10000,period:"Per year",description:"Unlimited HudHud during your active annual premium membership, including lifetime access.",icon:"✦"}
];
type MemberStatus={unlocked?:boolean;securityAccess?:boolean;welcomeEligible?:boolean|null};
const money=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
function validStripeCheckout(url:string){try{const parsed=new URL(url);return parsed.protocol==="https:"&&parsed.hostname==="checkout.stripe.com"}catch{return false}}
export default function MembershipCheckoutPreview(){
 const [tier,setTier]=useState<Tier>("unlocked");
 const [sponsorCount,setSponsorCount]=useState(0);
 const [status,setStatus]=useState<MemberStatus|null>(null);
 const [checkoutReady,setCheckoutReady]=useState<boolean|null>(null);
 const [poolAvailable,setPoolAvailable]=useState<number|null>(null);
 const [checkoutReason,setCheckoutReason]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 useEffect(()=>{
  const q=new URLSearchParams(window.location.search);
  const wanted=q.get("plan"), n=Number(q.get("sponsors")||"0");
  if(Number.isSafeInteger(n)&&n>=1&&n<=100)setSponsorCount(n);
  if(wanted==="sponsor"){window.location.replace("/membership/sponsor?count="+(n>=1&&n<=100?n:3));return}
  if(wanted==="security"||wanted==="unlocked"||wanted==="pro")setTier(wanted);
  if(q.get("checkout")==="cancel")setMessage("Checkout was canceled. No payment was confirmed.");
  let alive=true;
  const refresh=()=>void fetch("/api/membership/sponsor",{cache:"no-store"}).then(r=>r.json()).then(p=>{if(alive)setPoolAvailable(p.enabled===true&&Number.isSafeInteger(p.available)&&p.available>=0?p.available:null)}).catch(()=>{if(alive)setPoolAvailable(null)});
  void Promise.all([fetch("/api/membership/checkout",{cache:"no-store"}).then(r=>r.json()),fetch("/api/stripe/status",{cache:"no-store"}).then(r=>r.ok?r.json():null)]).then(([config,member])=>{
   if(alive){setCheckoutReady(config.enabled===true);setCheckoutReason(typeof config.reason==="string"?config.reason:"");setStatus(member)}
  }).catch(()=>{if(alive){setCheckoutReady(false);setCheckoutReason("Unable to verify secure checkout availability.")}});
  refresh();window.addEventListener("focus",refresh);const timer=setInterval(refresh,15000);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener("focus",refresh)};
 },[]);
 const selected=plans.find(p=>p.id===tier)!;
 const quoteKnown=tier!=="unlocked"||typeof status?.welcomeEligible==="boolean";
 const plan=tier==="unlocked"&&status?.welcomeEligible===true?{...selected,cents:599,amount:"$5.99"}:selected;
 const alreadySecurity=Boolean(status?.securityAccess),alreadySubscription=Boolean(status?.unlocked);
 const owns=tier==="security"?alreadySecurity:alreadySubscription;
 const sponsorHref="/membership/sponsor"+(sponsorCount>0?"?count="+sponsorCount:"");
 const startCheckout=async()=>{
  if(busy||checkoutReady!==true||owns||!quoteKnown)return;
  setBusy(true);setMessage("");
  try{
   const response=await fetch("/api/membership/checkout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({plan:tier,sponsorCount:0})});
   const result=await response.json();
   if(response.status===401||result.signinRequired){window.location.assign("/auth?next="+encodeURIComponent("/membership?plan="+tier+(sponsorCount?"&sponsors="+sponsorCount:"")));return}
   if(!response.ok)throw Error(result.error||"Stripe Checkout is unavailable.");
   if(result.amountCents!==plan.cents||result.mode!==(tier==="security"?"payment":"subscription")||!validStripeCheckout(result.url))
    throw Error("Checkout amount or destination could not be verified.");
   window.location.assign(result.url);
  }catch(e){setMessage(e instanceof Error?e.message:"Unable to open secure payment");setBusy(false)}
 };
 return <>
  <section className="mp-plans" aria-label="Choose your membership">
   {plans.map(option=><button type="button" className="mp-plan" key={option.id} aria-pressed={option.id===tier} disabled={busy} onClick={()=>{setTier(option.id);setMessage("")}}>
    <span aria-hidden="true" className={"mp-planVisual "+option.id}>{option.icon}</span>
    <h2>{option.label}</h2><strong>{option.id==="unlocked"&&status?.welcomeEligible!==false?"$5.99":option.amount}</strong><small>{option.id==="unlocked"&&status?.welcomeEligible!==false?"Eligible first month · then $10.99/month":option.period}</small><p>{option.description}</p>
    <span className="mp-selection">{option.id===tier?"✓ Selected":"Select →"}</span>{option.id==="pro"&&<span className="mp-savings">Save $31.88/year vs monthly</span>}
   </button>)}
  </section>
  <div className="mp-membershipLower">
   <section className="mp-panel" id="sponsor"><div className="mp-kicker">COMMUNITY ACCESS</div><h2>Someone can cover your $1.</h2><p>Use one sponsored lifetime place, or sponsor others. Only verified payments fund the pool.</p><div className="mp-total"><span>Sponsored places available</span><strong>{poolAvailable===null?"—":poolAvailable.toLocaleString("en-US")}</strong></div><Link className="mp-secondary" href={sponsorHref}>Visit the sponsor pool ↗</Link>{sponsorCount>0&&<p className="mp-fine">Your selected {sponsorCount} sponsored places are a separate optional purchase on that page.</p>}</section>
   <section className="mp-panel mp-order"><div className="mp-kicker">ORDER SUMMARY · FOR ME</div><h2>{plan.label}</h2><div className="mp-total"><span>Total today</span><strong>{quoteKnown?money(plan.cents):"Checking eligibility…"}</strong></div><p>{tier==="security"?"No renewal.":tier==="unlocked"?"Renews at $10.99/month. Cancel future renewals anytime.":"Renews at $100/year. Save $31.88 compared with twelve monthly payments."}</p>
    <button type="button" className="mp-primary" disabled={busy||checkoutReady!==true||owns||!quoteKnown} onClick={()=>void startCheckout()}>{busy?"Opening Stripe…":owns?"Already included in your access":checkoutReady===null?"Checking checkout…":checkoutReady===false?"Checkout unavailable":!quoteKnown?"Verifying signup offer…":"Pay "+money(plan.cents)+" securely ↗"}</button>
    {tier==="security"&&!alreadySecurity&&<Link className="mp-secondary" href={sponsorHref}>Use a sponsored $1 place</Link>}
    {alreadySubscription&&<Link className="mp-secondary" href="/unlocked">Manage existing billing ↗</Link>}
    {checkoutReady===false?<p className="mp-fine" role="status">{checkoutReason||"Secure checkout is awaiting configuration."} No payment can be collected here yet.</p>:<p className="mp-fine">Stripe verifies payment before membership activation. Apple Pay may appear where supported.</p>}
   </section>
  </div>{message&&<p className="mp-notice" role="alert">{message}</p>}
 </>;
}
