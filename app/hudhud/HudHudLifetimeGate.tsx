"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useCallback,useEffect,useState} from "react";
import "./hudhud-lifetime-gate.css";
export default function HudHudLifetimeGate({authenticated,verificationUnavailable=false}:{
 authenticated:boolean;verificationUnavailable?:boolean
}){
 const router=useRouter();
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState(verificationUnavailable?"Membership verification is temporarily unavailable. You have not been charged.":"");
 const [returned,setReturned]=useState(false);
 const verify=useCallback(async()=>{
  const res=await fetch("/api/stripe/hudhud-lifetime/status",{credentials:"same-origin",cache:"no-store"});
  if(res.status===401)return false;
  if(!res.ok)throw Error("Unable to verify payment yet");
  const body=await res.json() as {lifetime?:boolean};
  if(body.lifetime===true){router.refresh();return true}
  return false;
 },[router]);
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const result=params.get("checkout");
  setReturned(result==="success");
  if(result==="cancel")setMessage("Checkout canceled. Nothing was charged.");
  if(result!=="success"||!authenticated)return;
  let active=true,attempts=0;
  const poll=async()=>{
   if(!active)return;
   try{if(await verify())return}catch{}
   attempts++;
   if(active&&attempts<12)timer=window.setTimeout(poll,1800);
   else if(active)setMessage("Payment was returned by Stripe, but membership has not been confirmed yet. Use Check access to refresh.");
  };
  let timer=window.setTimeout(poll,400);
  return()=>{active=false;window.clearTimeout(timer)};
 },[authenticated,verify]);
 const purchase=async()=>{
  if(busy)return;
  if(!authenticated){window.location.assign("/auth?mode=signin&next=%2Fhudhud");return}
  setBusy(true);setMessage("");
  try{
   const res=await fetch("/api/stripe/hudhud-lifetime/checkout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"}});
   const body=await res.json() as {url?:string;error?:string;alreadyPaid?:boolean;signInRequired?:boolean};
   if(body.alreadyPaid){router.refresh();return}
   if(body.signInRequired){window.location.assign("/auth?mode=signin&next=%2Fhudhud");return}
   if(!res.ok||!body.url)throw Error(body.error||"Unable to open checkout");
   const url=new URL(body.url);
   if(url.protocol!=="https:"||!(url.hostname==="checkout.stripe.com"||url.hostname.endsWith(".checkout.stripe.com")))throw Error("Checkout destination could not be verified");
   window.location.assign(url.toString());
  }catch(error){setMessage(error instanceof Error?error.message:"Checkout unavailable. No charge was made.")}
  finally{setBusy(false)}
 };
 return <main className="hllScreen">
  <header className="hllHeader"><Link href="/search" aria-label="Return to Search Home">1Muslim<span>.Live</span></Link><span>HUDHUD COMPANION</span></header>
  <section className="hllCard" aria-label="Lifetime Basic membership required">
   <div className="hllArt" aria-hidden="true"><img src="/assets/hudhud-logo.PNG" alt=""/></div>
   <span className="hllEyebrow">ONE MEMBERSHIP · ONE TIME</span>
   <h1>Lifetime Basic</h1>
   <p className="hllReason">The full HudHud Companion—with narrated storylines, synchronized sound, images and presentation controls—is unlocked by a verified lifetime membership.</p>
   <div className="hllPrice"><strong>$1</strong><span>one payment<br/>access for life</span></div>
   <button type="button" className="hllBuy" disabled={busy||verificationUnavailable}
     onClick={()=>void purchase()}>{busy?"Opening secure checkout…":authenticated?"Unlock full HudHud · $1":"Sign in to unlock · $1"} <span aria-hidden="true">↗</span></button>
   <p className="hllSecure">Pay securely through Stripe. Access begins only after confirmed payment. No subscription or recurring charge.</p>
   {returned&&<p className="hllPending" role="status">Checking your Stripe payment confirmation…</p>}
   {message&&<p className="hllMessage" role="status">{message}</p>}
   {authenticated&&<button type="button" className="hllCheck" onClick={()=>{setMessage("");void verify().catch(()=>setMessage("Payment verification is unavailable."))}}>Already paid? Check access</button>}
  </section>
  <Link href="/search" className="hllBack">← Return to Search Home</Link>
 </main>;
}
