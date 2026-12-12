"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {readBrowserCampaign,clearBrowserCampaign,CAMPAIGN_CHANGE_EVENT} from "../../lib/campaign-attribution";

type Tier="security"|"unlocked"|"pro";
type Audience="me"|"sponsor";
const plans=[
 {id:"security" as const,label:"Security Access",amount:"$1",period:"one time · for life",
  subtitle:"One 1Muslim.Live ID and lifetime basic access.",className:"lifetime",icon:"◇"},
 {id:"unlocked" as const,label:"HudHud Unlocked",amount:"$5.99",period:"first month · then $9.99/month",
  subtitle:"Security Access, more HudHud presentations and preferences.",className:"unlocked",icon:"H"},
 {id:"pro" as const,label:"HudHud Pro",amount:"$100",period:"per year",
  subtitle:"Lifetime Security Access and annual premium HudHud membership.",className:"pro",icon:"✦"}
];

type MemberStatus={unlocked?:boolean;securityAccess?:boolean;plan?:string|null;
 sponsorCredits?:number;welcomeEligible?:boolean};
const money=(cents:number)=>new Intl.NumberFormat("en-US",{
 style:"currency",currency:"USD",minimumFractionDigits:2
}).format(cents/100);
const validStripeCheckout=(url:string)=>{
 try{const parsed=new URL(url);
  return parsed.protocol==="https:"&&
   (parsed.hostname==="stripe.com"||parsed.hostname.endsWith(".stripe.com"))}
 catch{return false}
};

export default function MembershipCheckoutPreview(){
 const [tier,setTier]=useState<Tier>("unlocked");
 const [audience,setAudience]=useState<Audience>("me");
 const [sponsorCount,setSponsorCount]=useState(0);
 const [status,setStatus]=useState<MemberStatus|null>(null);
 const [checkoutReady,setCheckoutReady]=useState<boolean|null>(null);
 const [checkoutReason,setCheckoutReason]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [campaign,setCampaign]=useState<string|null>(null);
 useEffect(()=>{const refresh=()=>setCampaign(readBrowserCampaign());window.addEventListener(CAMPAIGN_CHANGE_EVENT,refresh);return()=>window.removeEventListener(CAMPAIGN_CHANGE_EVENT,refresh)},[]);
 useEffect(()=>{
  const query=new URLSearchParams(window.location.search);
  setCampaign(readBrowserCampaign());
  const wanted=query.get("plan");
  if(wanted==="security"||wanted==="unlocked"||wanted==="pro")setTier(wanted);
  if(wanted==="sponsor")setAudience("sponsor");
  const sponsored=Number(query.get("sponsors")||"0");
  if(Number.isInteger(sponsored)&&sponsored>=0&&sponsored<=100)setSponsorCount(sponsored);
  if(query.get("checkout")==="cancel")setMessage("Checkout was canceled. No payment was taken.");
  let mounted=true;
  void Promise.all([
   fetch("/api/membership/checkout",{cache:"no-store"}).then(r=>r.json()),
   fetch("/api/stripe/status",{cache:"no-store"}).then(r=>r.ok?r.json():null)
  ]).then(([config,membership])=>{
   if(!mounted)return;
   setCheckoutReady(config.enabled===true);
   setCheckoutReason(typeof config.reason==="string"?config.reason:"");
   setStatus(membership);
  }).catch(()=>{if(mounted){setCheckoutReady(false);setCheckoutReason("Unable to verify secure checkout availability.")}});
  return()=>{mounted=false};
 },[]);

 const plan=plans.find(option=>option.id===tier)!;
 const welcomeEligible=status?.welcomeEligible!==false;
 const base=audience==="sponsor"?0:tier==="security"?100:tier==="unlocked"?(welcomeEligible?599:999):10000;
 const sponsors=audience==="sponsor"?Math.max(1,sponsorCount):sponsorCount;
 const amount=base+sponsors*100;
 const renewal=audience==="sponsor"||tier==="security"?"No renewal":tier==="pro"?"Renews at $100/year":"Then $9.99/month";
 const alreadySecurity=Boolean(status?.securityAccess);
 const alreadySubscription=Boolean(status?.unlocked);

 const choose=(next:Tier)=>{if(busy)return;setTier(next);setMessage("");setAudience("me")};
 const startCheckout=async()=>{
  if(busy||checkoutReady===false)return;
  if(audience==="me"&&(tier==="security"&&alreadySecurity||tier!=="security"&&alreadySubscription)){
   setMessage("You already have this access. Choose a different plan or use Manage billing.");return;
  }
  setBusy(true);setMessage("");
  try{
   const selected=audience==="sponsor"?"sponsor":tier;
   const response=await fetch("/api/membership/checkout",{
    method:"POST",credentials:"same-origin",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({plan:selected,sponsorCount:sponsors,campaign:readBrowserCampaign()})
   });
   const result=await response.json() as {url?:string;error?:string;signinRequired?:boolean};
   if(response.status===401||result.signinRequired){
    const back="/membership?plan="+encodeURIComponent(selected)+"&sponsors="+sponsors;
    window.location.assign("/auth?next="+encodeURIComponent(back));return;
   }
   if(!response.ok||!result.url)throw Error(result.error||"Stripe Checkout is unavailable.");
   if(!validStripeCheckout(result.url))throw Error("Invalid Stripe payment destination");
   window.location.assign(result.url);
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to open secure payment");setBusy(false)}
 };
 return <>
  <section className="membershipMode" role="group" aria-label="Membership purpose">
   <button type="button" aria-pressed={audience==="me"} className={audience==="me"?"active":""}
    onClick={()=>{setAudience("me");setMessage("")}}>For me</button>
   <button type="button" aria-pressed={audience==="sponsor"} className={audience==="sponsor"?"active":""}
    onClick={()=>{setAudience("sponsor");setSponsorCount(n=>Math.max(1,n));setMessage("")}}>Sponsor others</button>
  </section>
  {audience==="me"?
   <section className="membershipCards" aria-label="1Muslim membership options">
    {plans.map(option=>
     <article key={option.id}
      className={"membershipCard "+option.className+(tier===option.id?" membershipSelected":"")}>
      <span className="membershipEmblem" aria-hidden="true">{option.icon}</span>
      <div className="membershipCardText">
       <h2>{option.label}</h2>
       <p className="membershipAmount">{option.id==="unlocked"&&!welcomeEligible?"$9.99":option.amount}</p><span className="membershipPeriod">{option.id==="unlocked"&&!welcomeEligible?"per month":option.period}</span>
       <p className="membershipCardDescription">{option.subtitle}</p>
      </div>
      <button type="button" className="membershipChoose" aria-pressed={tier===option.id}
       onClick={()=>choose(option.id)} aria-label={"Select "+option.label}>
       {tier===option.id?"✓ Selected":"Select"}
      </button>
     </article>
    )}
   </section>:
   <section className="membershipSponsorHero">
    <span aria-hidden="true" className="membershipSponsorMark">♧</span>
    <h2>Share access with the Ummah</h2>
    <p>Each $1 funds one additional lifetime Security Access place. Sponsorship is optional and does not purchase a subscription for you.</p>
   </section>
  }
  <section className="membershipHow">
   <strong>How it works</strong>
   <div><span>Choose access</span><b aria-hidden="true">→</b><span>Pay securely</span>
    <b aria-hidden="true">→</b><span>Verified access</span></div>
  </section>
  <section id="sponsor" className="membershipSponsor" aria-label="Sponsor lifetime access">
   <div><span className="membershipEyebrow">SHARE ACCESS · OPTIONAL</span><h2>Sponsor another member</h2>
    <p>One $1 contribution funds one extra lifetime Security Access place. Funded places are recorded for allocation to members.</p></div>
   <div className="membershipSponsorCounter">
    <button type="button" aria-label="Sponsor one fewer member"
     disabled={busy||sponsors===(audience==="sponsor"?1:0)}
     onClick={()=>{setSponsorCount(n=>Math.max(audience==="sponsor"?1:0,n-1));setMessage("")}}>−</button>
    <output aria-live="polite" aria-label={sponsors+" sponsored memberships"}>{sponsors}</output>
    <button type="button" aria-label="Sponsor one more member" disabled={busy||sponsors===100}
     onClick={()=>{setSponsorCount(n=>Math.min(100,n+1));setMessage("")}}>+</button>
   </div>
  </section>
  <section className="membershipSummary" aria-label="Order summary">
   <h2>Order summary</h2>
   <div><span>{audience==="sponsor"?"Sponsorship only":plan.label}</span>
    <strong>{money(base)}</strong></div>
   <div><span>{sponsors} × sponsored lifetime access</span><strong>{money(sponsors*100)}</strong></div>
   <div className="membershipTotal"><span>Total today</span><strong>{money(amount)}</strong></div>
   <p className="membershipRenewal">{renewal}{tier==="unlocked"&&welcomeEligible&&audience==="me"?" · first month includes $4 one-time discount":""}</p>
   {campaign&&<p style={{fontSize:12}}>Optional campaign measurement is on. <button type="button" onClick={()=>{clearBrowserCampaign();setCampaign(null)}} disabled={busy}>Turn off for new checkouts</button></p>}
   <button type="button" className="membershipPreviewButton"
    onClick={()=>void startCheckout()} disabled={busy||checkoutReady===false}>
    {busy?"Opening secure payment…":checkoutReady===false?"Checkout not enabled":
     "Pay "+money(amount)+" securely ↗"}
   </button>
   {checkoutReady===false?
    <p role="status" className="membershipCheckoutUnavailable">{checkoutReason||"Secure checkout is awaiting configuration."} No payment can be collected here yet.</p>:
    <p role="status">Stripe verifies payment before membership activation. Apple Pay may appear where supported.</p>}
   {message&&<p role="alert" className="membershipError">{message}</p>}
   {alreadySubscription&&audience==="me"&&
    <Link className="membershipManage" href="/unlocked">Already subscribed? Manage your billing →</Link>}
  </section>
 </>;
}
