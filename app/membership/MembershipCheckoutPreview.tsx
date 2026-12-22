"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import MembershipAccountGate from "./MembershipAccountGate";
import {membershipPlanState,selectMembershipPlan} from "../lib/membership-plan-options.mjs";
type Tier="security"|"unlocked"|"pro";
type AuthState="loading"|"guest"|"member"|"error";
const plans=[
 {id:"security" as const,label:"Security Access",short:"Lifetime",amount:"$1",cents:100,period:"One-time payment",description:"Your lifetime 1Muslim ID and basic access.",features:["Lifetime Security Access","100 additional HudHud responses (150 total after sign-in)","No recurring payment"]},
 {id:"unlocked" as const,label:"HudHud Unlocked",short:"Monthly",amount:"$10.99",cents:1099,period:"Per month",description:"Unlock unlimited HudHud with a flexible subscription.",features:["Unlimited HudHud while subscribed","Lifetime Security Access included","Cancel future renewals anytime"]},
 {id:"pro" as const,label:"HudHud Pro",short:"Annual",amount:"$100",cents:10000,period:"Per year",description:"A full year of unlimited HudHud at the annual rate.",features:["Unlimited HudHud while subscribed","Lifetime Security Access included","Save $31.88 vs 12 standard monthly payments"]}
];
function PlanIcon({tier}:{tier:Tier}){
 return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  {tier==="security"?<><path d="M12 3 5 6v6c0 4 2.9 7.4 7 9 4.1-1.6 7-5 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></>:tier==="unlocked"?<><rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0M12 15v2"/></>:<><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4"/></>}
 </svg>;
}
type MemberStatus={unlocked?:boolean;securityAccess?:boolean;plan?:string|null;securityFeePaid?:boolean|null;securityVerifiedAt?:string|null;securitySource?:"self_paid"|"included"|"sponsored"|"legacy"|null;welcomeEligible?:boolean|null};
const money=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
function validStripeCheckout(url:string){try{const parsed=new URL(url);return parsed.protocol==="https:"&&parsed.hostname==="checkout.stripe.com"}catch{return false}}
// Keep the complete target text available to assistive technology while the
// decorative layer deletes and types only changed characters. No stale timers.
const TIER_TRANSITION_MS=840;
function TierText({value,animate}:{value:string;animate:boolean}){
 const [visible,setVisible]=useState(value);
 const shown=useRef(value);
 useEffect(()=>{
  let frame=0;
  const display=(next:string)=>{shown.current=next;setVisible(next)};
  if(!animate||window.matchMedia("(prefers-reduced-motion: reduce)").matches){display(value);return}
  const old=Array.from(shown.current),next=Array.from(value);
  if(shown.current===value)return;
  let prefix=0;
  while(prefix<old.length&&prefix<next.length&&old[prefix]===next[prefix])prefix++;
  const start=performance.now();
  const tick=(now:number)=>{
   const elapsed=Math.max(0,now-start);
   if(elapsed<200){
    const remaining=Math.ceil((old.length-prefix)*(1-elapsed/200));
    display(old.slice(0,prefix+remaining).join(""));
   }else{
    const progress=Math.min(1,(elapsed-200)/540);
    display(next.slice(0,prefix+Math.floor((next.length-prefix)*progress)).join(""));
   }
   if(elapsed<740)frame=requestAnimationFrame(tick);else display(value);
  };
  frame=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(frame);
 },[value,animate]);
 return <span className="mp-changingText"><span className="mp-textTarget">{value}</span><span aria-hidden="true" className="mp-textVisual">{animate?visible:value}</span></span>;
}
export default function MembershipCheckoutPreview(){
 const [tier,setTier]=useState<Tier>("unlocked");
 const [transitioning,setTransitioning]=useState(false);
 const transitionTimer=useRef<number|null>(null);
 useEffect(()=>()=>{if(transitionTimer.current!==null)window.clearTimeout(transitionTimer.current)},[]);
 const [sponsorCount,setSponsorCount]=useState(0);
 const [status,setStatus]=useState<MemberStatus|null>(null);
 const [auth,setAuth]=useState<AuthState>("loading");
 const [signinOpen,setSigninOpen]=useState(false);
 const [checkoutReady,setCheckoutReady]=useState<boolean|null>(null);
 const [poolAvailable,setPoolAvailable]=useState<number|null>(null);
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [refreshKey,setRefreshKey]=useState(0);
 useEffect(()=>{
  const q=new URLSearchParams(window.location.search);
  const wanted=q.get("plan"), n=Number(q.get("sponsors")||"0");
  if(Number.isSafeInteger(n)&&n>=1&&n<=100)setSponsorCount(n);
  if(wanted==="sponsor"){window.location.replace("/membership/sponsor?count="+(n>=1&&n<=100?n:3));return}
  if(wanted==="security"||wanted==="unlocked"||wanted==="pro")setTier(wanted);
  if(q.get("checkout")==="cancel")setMessage("Checkout was canceled. No payment was confirmed.");
  if(q.get("signin")==="1")setSigninOpen(true);
  if(q.get("authError")==="1")setMessage("Sign-in could not be completed. Try your 1Muslim ID or email here.");
 },[]);
 useEffect(()=>{
  let alive=true;
  setCheckoutReady(null);setAuth("loading");setStatus(null);
  void fetch("/api/membership/checkout",{cache:"no-store",credentials:"same-origin"}).then(async r=>{
   const config=await r.json();
   if(alive)setCheckoutReady(r.ok&&config.enabled===true)
  }).catch(()=>{if(alive)setCheckoutReady(false)});
  void fetch("/api/stripe/status",{cache:"no-store",credentials:"same-origin"}).then(async r=>{
   if(!alive)return;
   if(r.status===401){setAuth("guest");return}
   if(!r.ok)throw Error("Membership status unavailable");
   const member=await r.json();
   if(alive){setStatus(member);setTier(selectMembershipPlan(member,new URLSearchParams(window.location.search).get("plan")));setAuth("member");setSigninOpen(false)}
  }).catch(()=>{if(alive)setAuth("error")});
  const refresh=()=>void fetch("/api/membership/sponsor",{cache:"no-store"}).then(r=>r.json()).then(p=>{if(alive)setPoolAvailable(Number.isSafeInteger(p.available)&&p.available>=0?p.available:null)}).catch(()=>{if(alive)setPoolAvailable(null)});
  refresh();window.addEventListener("focus",refresh);const timer=setInterval(refresh,15000);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener("focus",refresh)};
 },[refreshKey]);
 const selected=plans.find(p=>p.id===tier)!;
 const quoteKnown=tier!=="unlocked"||typeof status?.welcomeEligible==="boolean";
 const plan=tier==="unlocked"&&status?.welcomeEligible===true?{...selected,cents:599,amount:"$5.99"}:selected;
 const alreadySecurity=Boolean(status?.securityAccess),alreadySubscription=Boolean(status?.unlocked);
 const selectedState=membershipPlanState(status,tier);
 const owns=selectedState!=="available";
 const sponsorHref="/membership/sponsor"+(sponsorCount>0?"?count="+sponsorCount:"");
 const returnPath="/membership?plan="+tier+(sponsorCount?"&sponsors="+sponsorCount:"");
 const openSignin=()=>{setAuth("guest");setSigninOpen(true);setBusy(false)};
 const onVerifiedSignin=()=>{setSigninOpen(false);setStatus(null);setAuth("loading");setRefreshKey(n=>n+1)};
 const canPay=auth==="member"&&checkoutReady===true&&!owns&&quoteKnown&&!busy&&!transitioning;
 const startCheckout=async()=>{
  if(!canPay)return;
  setBusy(true);setMessage("");
  try{
   const response=await fetch("/api/membership/checkout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({plan:tier,sponsorCount:0})});
   const result=await response.json();
   if(response.status===401||result.signinRequired){openSignin();return}
   if(!response.ok)throw Error(result.error||"Stripe Checkout is unavailable.");
   if(result.amountCents!==plan.cents||result.currency!=="usd"||result.mode!==(tier==="security"?"payment":"subscription")||!validStripeCheckout(result.url))
    throw Error("Checkout amount or destination could not be verified. Refresh your quote before retrying.");
   window.location.assign(result.url);
  }catch(e){setMessage(e instanceof Error?e.message:"Unable to open secure payment");setBusy(false)}
 };
 const choose=(next:Tier)=>{if(busy||next===tier)return;
  if(transitionTimer.current!==null)window.clearTimeout(transitionTimer.current);
  if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
   setTransitioning(true);
   transitionTimer.current=window.setTimeout(()=>{setTransitioning(false);transitionTimer.current=null},TIER_TRANSITION_MS);
  }else setTransitioning(false);
  setTier(next);setMessage("");const url=new URL(window.location.href);url.searchParams.set("plan",next);url.searchParams.delete("checkout");window.history.replaceState(window.history.state,"",url)};
 const monthlyPrice=status?.welcomeEligible===false||auth==="member"&&status?.welcomeEligible!==true?"$10.99":"$5.99";
 const optionsLabel=alreadySubscription?"Your membership and other plans":alreadySecurity?"Your lifetime access is confirmed. Explore optional upgrades.":"Choose lifetime access or an unlimited plan.";
 const stateLabel=(id:Tier)=>{const state=membershipPlanState(status,id);return state==="included"?"✓ Included":state==="current"?"✓ Current plan":state==="manage"?"Manage billing":"";};
 return <>
  {auth==="member"&&<p className="mp-accountOptions" role="status">{optionsLabel}</p>}
  <section className="mp-planSelector" data-account={auth} data-switching={transitioning} aria-label="Choose your membership">
   {plans.map(option=><button type="button" className="mp-choice" data-plan={option.id} key={option.id} aria-pressed={option.id===tier} disabled={busy} onClick={()=>choose(option.id)}>
    <span className="mp-choiceTop"><span aria-hidden="true" className={"mp-choiceIcon "+option.id}><PlanIcon tier={option.id}/></span><span className="mp-choiceCheck" aria-hidden="true">{option.id===tier?"✓":""}</span></span>
    <span className="mp-choiceLabel">{option.short}</span>
    <strong>{option.id==="unlocked"?monthlyPrice:option.amount}</strong>
    <small>{option.id==="unlocked"?(status?.welcomeEligible===false?"/ month":status?.welcomeEligible===true?"First month":auth==="member"?"Offer unverified":"From · first month"):option.id==="pro"?"/ year":"Once"}</small>
    {auth==="member"&&stateLabel(option.id)&&<span className="mp-choiceState">{stateLabel(option.id)}</span>}
   </button>)}
  </section>
  {auth==="member"&&status&&<section className="mp-securityRecord" aria-live="polite"><div><span className="mp-kicker">YOUR LIFETIME SECURITY ACCESS</span><strong>{alreadySecurity?"✓ Access confirmed":"Not yet purchased"}</strong></div><small>{alreadySecurity?(status.securityFeePaid===true?"$1 lifetime fee paid":status.securitySource==="sponsored"?"Lifetime fee covered by sponsorship":status.securitySource==="included"?"Included with your membership":"Lifetime access verified"):"Pay $1 once or use an eligible sponsored place."}{alreadySecurity&&status.securityVerifiedAt&&Number.isFinite(Date.parse(status.securityVerifiedAt))?" · "+new Date(status.securityVerifiedAt).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):""}</small></section>}
  <section className="mp-panel mp-liveOrder" data-plan={tier} aria-label="Selected membership and checkout">
   <div className="mp-orderTop" aria-live="polite">
    <div className="mp-kicker">SELECTED · FOR ME</div><h2><TierText value={plan.label} animate={transitioning}/></h2><p><TierText value={plan.description} animate={transitioning}/></p>
    <ul className="mp-features">{plan.features.map((feature,index)=><li key={index}><span aria-hidden="true">✓</span><TierText value={feature} animate={transitioning}/></li>)}</ul>
   </div>
   <div className="mp-payment" data-annual={tier==="pro"&&!owns}>
   <div className="mp-quote" aria-live="polite"><div><span><TierText value={owns?"New payment":"Due today"} animate={transitioning}/></span><strong><TierText value={owns?"$0.00":quoteKnown?money(plan.cents):auth==="guest"?"From $5.99":"—"} animate={transitioning}/></strong></div>
    <p><TierText value={owns?(selectedState==="manage"?"Manage your existing subscription to review plan changes.":"No additional charge for access you already have."):tier==="security"?"One payment. No renewal.":tier==="unlocked"?(status?.welcomeEligible===true?"$5.99 today; then $10.99/month.":status?.welcomeEligible===false?"$10.99/month.":"Eligible first month $5.99; standard $10.99/month."):"Renews at $100/year."} animate={transitioning}/></p>
   </div>
   {owns?<><div className="mp-owned" role="status">{selectedState==="manage"?"You already have a subscription. Manage billing to change plans.":selectedState==="current"?"✓ Your current membership":"✓ Already included in your access"}</div>{alreadySubscription&&<Link className="mp-secondary" href="/unlocked">Manage existing billing ↗</Link>}{selectedState==="included"&&!alreadySubscription&&<button type="button" className="mp-secondary" onClick={()=>choose("unlocked")}>Explore optional upgrades →</button>}</>:auth==="guest"?<button type="button" className="mp-primary" aria-expanded={signinOpen} onClick={openSignin}>Sign in to continue →</button>:<button type="button" className="mp-primary" data-transitioning={transitioning&&!busy&&auth==="member"&&checkoutReady===true&&quoteKnown} disabled={!canPay} onClick={()=>void startCheckout()}><TierText value={busy?"Opening Stripe…":auth==="loading"||checkoutReady===null?"Checking secure checkout…":auth==="error"?"Membership status unavailable":checkoutReady===false?"Secure checkout unavailable":!quoteKnown?"Checking offer eligibility…":"Continue to Stripe · "+money(plan.cents)} animate={transitioning}/>{auth==="member"&&checkoutReady===true&&quoteKnown&&!busy&&<span className="mp-ctaArrow" aria-hidden="true">→</span>}</button>}
   </div>
   {auth==="guest"&&signinOpen&&<MembershipAccountGate returnTo={returnPath} onClose={()=>setSigninOpen(false)} onVerified={onVerifiedSignin}/>}
   {checkoutReady===false&&<div className="mp-checkoutNote" role="status"><span>Card payments are temporarily unavailable. No payment has been taken.</span><button type="button" className="mp-retry" disabled={busy} onClick={()=>setRefreshKey(n=>n+1)}>Retry</button></div>}
   {auth==="error"||auth==="member"&&!owns&&!quoteKnown?<div className="mp-checkoutNote" role="status"><span>We could not confirm your membership or introductory price.</span><button type="button" className="mp-retry" disabled={busy} onClick={()=>setRefreshKey(n=>n+1)}>Refresh</button></div>:null}
   {message&&<p className="mp-notice" role="alert">{message}</p>}
   <p className="mp-fine">Stripe verifies payment before membership activation. Apple Pay may appear where supported.</p>
  </section>
  <section className="mp-sponsorStrip mp-sponsorPremium" data-plan={tier} id="sponsor" aria-label="Community sponsored access">
   <div className="mp-sponsorCardTop"><div className="mp-sponsorCardMark" aria-hidden="true"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20.8 8.8c0 4.3-8.8 9.5-8.8 9.5S3.2 13.1 3.2 8.8A4.6 4.6 0 0 1 12 6.5a4.6 4.6 0 0 1 8.8 2.3Z"/><path d="M12 9v5m-2.5-2.5h5"/></svg></div><span className="mp-sponsorCardCount" aria-live="polite"><strong>{poolAvailable===null?"—":poolAvailable.toLocaleString("en-US")}</strong><small>{poolAvailable===null?"Balance unavailable":"Places available"}</small></span></div>
   <div><div className="mp-kicker">COMMUNITY ACCESS</div><h2><TierText value={tier==="security"?"Need help with the $1?":"Sponsor another member"} animate={transitioning}/></h2><p>$1 per lifetime place. Sponsored access is verified before allocation.</p></div>
   <Link href={sponsorHref} className="mp-sponsorLink">Visit the sponsor pool <span aria-hidden="true">↗</span></Link>
  </section>
 </>;
}
