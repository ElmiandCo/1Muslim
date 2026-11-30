"use client";
import Link from "next/link";
import {useCallback,useEffect,useRef,useState} from "react";
import {useHudHudPremiumVoice} from "../lib/use-hudhud-premium-voice";
import "./membership.css";

type Plan="lifetime"|"unlocked"|"business";
const ORDER:Plan[]=["lifetime","unlocked","business"];
const PLANS={
 lifetime:{name:"1Muslim Lifetime",price:"$1.00",period:"ONE TIME · FOR LIFE",blurb:"Lifetime basic access with a single payment.",image:"https://images.unsplash.com/photo-1519817650390-64a93db51149?auto=format&fit=crop&w=1100&q=86"},
 unlocked:{name:"1Muslim Unlocked",price:"$9.99",period:"PER MONTH",blurb:"HudHud Unlimited, presentations and DeepWatch.",image:"https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1100&q=86"},
 business:{name:"1Muslim Business",price:"$100.00",period:"PER YEAR",blurb:"Annual premium membership for individuals and teams.",image:"https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=1100&q=86"}
} as const;
type Step="choose"|"account"|"review";
const VOICE={
 choose:"Assalamu alaikum. I'm HudHud. Choose the 1Muslim membership that works for you. Lifetime costs one dollar, once. HudHud Unlimited is nine dollars and ninety-nine cents monthly. Business is one hundred dollars yearly. No charge happens until you confirm on Stripe.",
 account:"I'm here with you. Sign in or create your secure 1Muslim account. I'll help you through the next step. Your payment details are entered securely through Stripe, not here.",
 review:"You're ready to review the payment. Check your membership amount and billing frequency on Stripe before confirming."
};
export default function MembershipClient(){
 const [plan,setPlan]=useState<Plan>("lifetime"),[step,setStep]=useState<Step>("choose");
 const [auth,setAuth]=useState<"checking"|"yes"|"no">("checking");
 const [owned,setOwned]=useState<Plan[]>([]);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [checkoutResult,setCheckoutResult]=useState("");
 const premium=useHudHudPremiumVoice();
 const [narrationExpanded,setNarrationExpanded]=useState(false);
 const touchStart=useRef<number|null>(null);
 const swipedAt=useRef(0);
 const nextStepRef=useRef<HTMLElement|null>(null);
 const current=PLANS[plan];
 const refresh=useCallback(async()=>{
  try{
   const r=await fetch("/api/stripe/membership-status",{cache:"no-store"});
   if(r.status===401){setAuth("no");setOwned([]);return}
   if(!r.ok)throw Error("Unable to verify membership");
   const body=await r.json();
   setAuth("yes");setOwned((body.plans||[]).filter((x:{status:string})=>["paid","active","trialing"].includes(x.status)).map((x:{plan:Plan})=>x.plan));
  }catch{setAuth("checking")}
 },[]);
 useEffect(()=>{
  const search=new URLSearchParams(window.location.search);
  const selected=search.get("plan");
  if(selected==="lifetime"||selected==="unlocked"||selected==="business")setPlan(selected);
  setCheckoutResult(search.get("checkout")||"");
  void refresh();
 },[refresh]);
 const spoken=step==="choose"
  ?(plan==="lifetime"
    ?"Assalamu alaikum, I'm HudHud. This is 1Muslim Lifetime: one dollar, once, for life. Explore at your pace and continue only when you're ready."
    :plan==="unlocked"
      ?"HudHud Unlimited. Nine dollars and ninety-nine cents per month. Enjoy more presentations and DeepWatch. Review the details before paying."
      :"1Muslim Business is one hundred dollars per year. Annual premium membership. Let's review your choice together.")
  :VOICE[step];
 useEffect(()=>{
  const timer=window.setTimeout(()=>{void premium.play(spoken)},160);
  return()=>clearTimeout(timer);
 // premium.play is stable and cancels outdated narration when a slide changes.
 },[spoken,premium.play]);
 useEffect(()=>{
  if(step==="choose")return;
  const timer=window.setTimeout(()=>nextStepRef.current?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"}),220);
  return()=>clearTimeout(timer);
 },[step]);
 const go=(direction:1|-1)=>{
  setPlan(currentPlan=>ORDER[(ORDER.indexOf(currentPlan)+direction+ORDER.length)%ORDER.length]);
  setStep("choose");
  setMessage("");
 };
 const onTouchStart=(event:React.TouchEvent)=>{touchStart.current=event.touches[0]?.clientX??null};
 const onTouchEnd=(event:React.TouchEvent)=>{
  if(touchStart.current===null)return;
  const distance=(event.changedTouches[0]?.clientX??touchStart.current)-touchStart.current;
  touchStart.current=null;
  if(Math.abs(distance)>46){swipedAt.current=Date.now();go(distance<0?1:-1)}
 };
 const positionOf=(index:number)=>{
  const offset=(index-ORDER.indexOf(plan)+ORDER.length)%ORDER.length;
  return offset===0?"active":offset===1?"next":"previous";
 };
 const voiceText=premium.state==="speaking"?"■ Stop audio"
  :premium.state==="loading"?"HudHud preparing…"
  :premium.state==="needs-tap"?"▶ Tap to Hear"
  :premium.state==="unavailable"?"↻ Retry HudHud"
  :premium.state==="muted"?"Voice off":"▶ Hear HudHud";
 const changePlan=(selected:Plan)=>{setPlan(selected);setStep("choose");setMessage("")};
 const advance=()=>{if(owned.includes(plan)){setMessage("You already have this membership. Open Manage billing to view it.");return}
  if(auth==="yes")setStep("review");else setStep("account");};
 const startCheckout=async()=>{
  if(busy)return;
  setBusy(true);setMessage("");
  try{
   const r=await fetch("/api/stripe/membership-checkout",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({plan})});
   const body=await r.json();
   if(r.status===401){setAuth("no");setStep("account");return}
   if(!r.ok||!body.url)throw Error(body.error||"Secure checkout unavailable.");
   const checkout=new URL(body.url);
   if(checkout.protocol!=="https:"||!(checkout.hostname==="checkout.stripe.com"||checkout.hostname.endsWith(".checkout.stripe.com")))throw Error("Invalid Stripe checkout address.");
   window.location.assign(checkout.toString());
  }catch(e){setMessage(e instanceof Error?e.message:"Checkout unavailable. No charge was made.");}
  finally{setBusy(false)}
 };
 const accountTarget=encodeURIComponent("/membership?plan="+plan);
 const portal=async()=>{
  try{
   const r=await fetch("/api/stripe/portal",{method:"POST"});
   const body=await r.json();if(!r.ok||!body.url)throw Error(body.error||"No billing account");
   const u=new URL(body.url);
   if(u.protocol!=="https:"||!u.hostname.endsWith(".stripe.com"))throw Error("Invalid Stripe portal.");
   window.location.assign(u.toString());
  }catch(e){setMessage(e instanceof Error?e.message:"Billing portal unavailable")}
 };
 return <main className="memPage" data-step={step}>
   <header className="memHeader">
    <Link className="memBrand" href="/search" aria-label="Return to 1Muslim Search Home"><span className="memMark">1</span>Muslim<span>.Live</span></Link>
    <div className="memHeaderActions">
     <Link href="/search" className="memHome">Search Home ↗</Link>
     <button type="button" className="memSpeaker" disabled={premium.state==="loading"}
      onClick={()=>premium.toggle(spoken)} aria-label={premium.state==="speaking"?"Stop HudHud premium voice":"Hear HudHud premium voice"}>{voiceText}</button>
    </div>
   </header>
   <section className="memContent">
    <span className="memEyebrow">HUDHUD AI · SECURE MEMBERSHIP</span>
    <h1>Membership, <em>beautifully simple.</em></h1>
    <p className="memSub">One choice at a time. HudHud will guide you from membership to secure checkout.</p>
    <div className="memHudHud" aria-live="polite">
     <img alt="" src="/assets/hudhud-logo.PNG"/>
     <div className="memHudHudCopy"><strong><span className={"memWave"+(premium.state==="speaking"?" isSpeaking":"")} aria-hidden="true">▥</span> HUDHUD {premium.state==="speaking"?"SPEAKING":"PRESENTING"}</strong>
      <p>{narrationExpanded?spoken:spoken.slice(0,112)+(spoken.length>112?"…":"")}</p>
     </div>
     <button type="button" className="memExpandNarration" onClick={()=>setNarrationExpanded(v=>!v)}
      aria-expanded={narrationExpanded} aria-label={narrationExpanded?"Collapse HudHud narration":"Read full HudHud narration"}>{narrationExpanded?"−":"+"}</button>
    </div>
    <div className="memCinema" aria-label="Swipe or select a membership plan">
     <div className="memDeck" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {ORDER.map((key,i)=>{const item=PLANS[key],position=positionOf(i);
       return <button key={key} type="button" className={"memSlide memSlide-"+position} onClick={()=>{if(Date.now()-swipedAt.current>420)changePlan(key)}}
        aria-pressed={key===plan} aria-label={item.name+" "+item.price+" "+item.period+" — select membership"} tabIndex={position==="active"?0:-1}>
        <span className="memSlideImage"><img src={item.image} alt="" loading={position==="active"?"eager":"lazy"}/><span className="memImageVeil" aria-hidden="true"/></span>
        <span className="memSlideCategory">{key==="lifetime"?"01 / LIFETIME ACCESS":key==="unlocked"?"02 / HUDHUD UNLIMITED":"03 / BUSINESS"}</span>
        <span className="memSlideInfo">
         <span className="memInfoTop"><span>{key==="lifetime"?"FOR EVERY JOURNEY":key==="unlocked"?"POWERED BY HUDHUD":"FOR WHAT'S NEXT"}</span><span className="memSelectedCheck">{position==="active"?"✓": "↗"}</span></span>
         <strong>{item.name}</strong>
         <span className="memSlidePrice">{item.price}<small>{item.period}</small></span>
         <span className="memSlideDescription">{item.blurb}</span>
        </span>
       </button>})}
     </div>
     <nav className="memSliderControls" aria-label="Membership slides">
      <button type="button" onClick={()=>go(-1)} aria-label="Previous membership">‹</button>
      <span className="memStepNumber">{ORDER.indexOf(plan)+1} of 3</span>
      <div className="memDots" aria-hidden="true">{ORDER.map(k=><i key={k} className={k===plan?"active":""}/>)}</div>
      <button type="button" onClick={()=>go(1)} aria-label="Next membership">›</button>
     </nav>
    </div>
    <div className="memSummary"><div><span>YOUR SELECTION</span><strong>{current.name}</strong><small>{plan==="lifetime"?"One-time payment · never renews":plan==="unlocked"?"Renews monthly until canceled":"Renews yearly until canceled"}</small></div>
      <div><strong>{current.price}</strong><small>{plan==="lifetime"?"ONE TIME":plan==="unlocked"?"PER MONTH":"PER YEAR"}</small></div>
    </div>
    {plan==="business"&&<p className="memNotice">Any applicable taxes are displayed by Stripe before payment.</p>}
    {checkoutResult==="success"&&<p className="memSuccess" role="status">Your payment was submitted. Membership access activates after Stripe confirms payment. <button type="button" onClick={()=>void refresh()}>Refresh status</button></p>}
    {checkoutResult==="cancel"&&<p className="memNotice" role="status">Checkout canceled. No purchase was completed.</p>}
    {owned.includes(plan)&&<p className="memSuccess" role="status">✓ You already own this membership.</p>}
    <section className="memFlow" ref={nextStepRef} aria-live="polite">
     {step==="account"?<div className="memNext">
       <span className="memStageTag">STEP 2 · YOUR ACCOUNT</span><h2>Your next step is simple.</h2>
       <p>HudHud will stay with you as you sign in or create an account. Payment information is entered only on Stripe.</p>
       <div className="memActions"><Link className="memPrimary" href={"/auth?mode=signup&next="+accountTarget}>Create an account ↗</Link>
        <Link className="memSecondary" href={"/auth?mode=signin&next="+accountTarget}>Sign in instead</Link></div>
       {auth==="yes"&&<button className="memTextBtn" type="button" onClick={()=>setStep("review")}>Continue as signed-in member →</button>}
      </div>:step==="review"?<div className="memNext">
       <span className="memStageTag">STEP 3 · SECURE CHECKOUT</span><h2>Review before paying.</h2>
       <p><strong>{current.name}</strong> · {current.price} {plan==="lifetime"?"one time":plan==="unlocked"?"each month":"each year"}. Stripe will show the final total before you confirm.</p>
       <div className="memActions"><button disabled={busy} type="button" className="memPrimary" onClick={()=>void startCheckout()}>{busy?"Opening checkout…":"Proceed to secure Stripe checkout"} ↗</button>
       <button type="button" className="memSecondary" onClick={()=>setStep("choose")}>Change plan</button></div>
      </div>:null}
    </section>
    {message&&<p className="memError" role="alert">{message}</p>}
    <footer className="memFooter"><span>🔒 Stripe securely handles payment information. No card details are stored by HudHud.</span>
     <div><button type="button" onClick={()=>void refresh()}>Refresh status</button><button type="button" onClick={()=>void portal()}>Manage billing</button></div>
    </footer>
   </section>
   {step==="choose"&&<div className="memActionDock" role="group" aria-label="Membership action">
    <button className="memPrimary memDockContinue" type="button" onClick={advance}>Continue · {current.price} <span>↗</span></button>
    <Link className="memDockSkip" href="/search">Not now</Link>
   </div>}
 </main>;
}
