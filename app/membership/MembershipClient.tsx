"use client";
import Link from "next/link";
import {useCallback,useEffect,useState} from "react";
import {hudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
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
 const [speaking,setSpeaking]=useState(false),[voiceAvailable,setVoiceAvailable]=useState(false);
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
  setVoiceAvailable(typeof window!=="undefined"&&"speechSynthesis" in window);
  const search=new URLSearchParams(window.location.search);
  const selected=search.get("plan");
  if(selected==="lifetime"||selected==="unlocked"||selected==="business")setPlan(selected);
  setCheckoutResult(search.get("checkout")||"");
  void refresh();
 },[refresh]);
 const speak=useCallback((text:string)=>{
  if(!voiceAvailable||!hudHudVoiceEnabled())return;
  window.speechSynthesis.cancel();
  const line=new SpeechSynthesisUtterance(text);line.rate=.96;line.pitch=1;
  line.onstart=()=>setSpeaking(true);
  line.onend=()=>setSpeaking(false);
  line.onerror=()=>setSpeaking(false);
  window.speechSynthesis.speak(line);
 },[voiceAvailable]);
 useEffect(()=>{
  if(!voiceAvailable)return;
  const timer=window.setTimeout(()=>speak(VOICE[step]),230);
  return()=>{clearTimeout(timer);window.speechSynthesis?.cancel();setSpeaking(false)};
 },[voiceAvailable,step,speak]);
 const changePlan=(p:Plan)=>{setPlan(p);setStep("choose");setMessage("")};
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
 return <main className="memPage">
   <header className="memHeader"><Link className="memBrand" href="/search"><span className="memMark">1</span>Muslim<span>.Live</span></Link>
    <div><Link href="/search" className="memHome">Search Home ↗</Link><button type="button" className="memSpeaker" disabled={!voiceAvailable}
     onClick={()=>{if(speaking){window.speechSynthesis.cancel();setSpeaking(false)}else speak(VOICE[step])}}>{speaking?"■ Stop HudHud":"▶ Hear HudHud"}</button></div>
   </header>
   <section className="memContent">
    <span className="memEyebrow">HUDHUD AI · SECURE MEMBERSHIP</span>
    <h1>Explore more.<br/><em>Stay connected.</em></h1>
    <p className="memSub">Choose a membership, then create your account or sign in. Review everything before completing payment.</p>
    <div className="memHudHud" aria-live="polite"><img alt="" src="/assets/hudhud-logo.PNG"/><div><strong>HUDHUD SAYS</strong><p>{VOICE[step]}</p></div></div>
    <section className="memCards" aria-label="Membership choices">
     {ORDER.map((key,i)=><button key={key} type="button" className={"memCard memCard"+i+(key===plan?" memSelected":"")} onClick={()=>changePlan(key)} aria-pressed={key===plan}
       aria-label={PLANS[key].name+" "+PLANS[key].price+" "+PLANS[key].period}>
       <img src={PLANS[key].image} alt="" loading={i===0?"eager":"lazy"}/>
       <span className="memDarken" aria-hidden="true"/>
       <span className="memCardHead"><span>{key==="lifetime"?"LIFETIME":key==="unlocked"?"HUDHUD UNLIMITED":"BUSINESS"}</span><span>{plan===key?"✓":"+"}</span></span>
       <span className="memCardCopy"><strong>{PLANS[key].name}</strong><span className="memPrice">{PLANS[key].price}<small>{PLANS[key].period}</small></span><span>{PLANS[key].blurb}</span></span>
      </button>)}
    </section>
    <div className="memDots" aria-hidden="true">{ORDER.map(k=><i key={k} className={k===plan?"active":""}/>)}</div>
    <div className="memSummary"><div><span>YOUR SELECTION</span><strong>{current.name}</strong><small>{plan==="lifetime"?"One-time payment · never renews":plan==="unlocked"?"Renews monthly until canceled":"Renews yearly until canceled"}</small></div>
      <div><strong>{current.price}</strong><small>{plan==="lifetime"?"ONE TIME":plan==="unlocked"?"PER MONTH":"PER YEAR"}</small></div>
    </div>
    {plan==="business"&&<p className="memNotice">Any applicable taxes are displayed by Stripe before payment.</p>}
    {checkoutResult==="success"&&<p className="memSuccess" role="status">Your payment was submitted. Membership access activates after Stripe confirms payment. <button type="button" onClick={()=>void refresh()}>Refresh status</button></p>}
    {checkoutResult==="cancel"&&<p className="memNotice" role="status">Checkout canceled. No purchase was completed.</p>}
    {owned.includes(plan)&&<p className="memSuccess" role="status">✓ You already own this membership.</p>}
    {step==="choose"?<div className="memActions"><button type="button" className="memPrimary" onClick={advance}>Continue with {current.name} ↗</button><Link className="memSecondary" href="/search">Not now · Explore free</Link></div>:
     step==="account"?<section className="memNext"><h2>One more step: your account</h2><p>HudHud will help you sign in or create an account. You will enter payment details only on Stripe.</p><div className="memActions"><Link className="memPrimary" href={"/auth?mode=signup&next="+accountTarget}>Create an account ↗</Link><Link className="memSecondary" href={"/auth?mode=signin&next="+accountTarget}>Sign in instead</Link></div>
     {auth==="yes"&&<button className="memTextBtn" type="button" onClick={()=>setStep("review")}>Continue as signed-in member →</button>}</section>:
     <section className="memNext"><h2>Review before checkout</h2><p>{current.name} · {current.price} {plan==="lifetime"?"one-time":plan==="unlocked"?"each month":"each year"}. Stripe shows the final total before you pay.</p><div className="memActions"><button disabled={busy} type="button" className="memPrimary" onClick={()=>void startCheckout()}>{busy?"Opening checkout…":"Proceed to secure Stripe checkout"} ↗</button><button type="button" className="memSecondary" onClick={()=>setStep("choose")}>Change plan</button></div></section>}
    {message&&<p className="memError" role="alert">{message}</p>}
    <footer className="memFooter"><span>🔒 Your payment details are handled securely by Stripe, never stored by HudHud.</span><div><button type="button" onClick={()=>void refresh()}>Refresh status</button><button type="button" onClick={()=>void portal()}>Manage billing</button></div></footer>
   </section>
 </main>;
}
