"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import MembershipWelcome from "./MembershipWelcome";
import {membershipWelcome} from "./membership-welcome.mjs";

type Confirmation={status:"checking"|"paid"|"pending"|"signin"|"expired"|"error";
 plan?:string;sponsorCount?:number;amountPaidCents?:number;message?:string};
export default function MembershipCompleteClient({sessionId}:{sessionId:string}){
 const [result,setResult]=useState<Confirmation>({status:"checking"});
 useEffect(()=>{
  if(!sessionId){setResult({status:"error",message:"No checkout reference was provided."});return}
  let alive=true,attempts=0,timeout:ReturnType<typeof setTimeout>|undefined;
  const check=async()=>{
   try{
    const response=await fetch("/api/membership/status?session_id="+encodeURIComponent(sessionId),{cache:"no-store"});
    const payload=await response.json() as Confirmation;
    if(!alive)return;
    if(response.status===401){setResult({status:"signin"});return}
    if(response.ok&&payload.status==="paid"){setResult(payload);return}
    if(payload.status==="expired"){setResult({status:"expired"});return}
    attempts++;
    setResult({status:"pending",message:payload.message||"Stripe is verifying this checkout."});
    if(attempts<8)timeout=setTimeout(check,2500);
   }catch{
    if(!alive)return;
    attempts++;setResult({status:"pending",message:"Verification is temporarily unavailable. Do not pay again."});
    if(attempts<8)timeout=setTimeout(check,2500);
   }
  };
  void check();
  return()=>{alive=false;if(timeout)clearTimeout(timeout)};
 },[sessionId]);
 const paid=result.status==="paid";
 const speech=membershipWelcome(result.plan,result.status,result.sponsorCount);
 const title=paid?"Payment verified. Welcome to 1Muslim.Live!":
  result.status==="checking"?"Checking your secure payment…":
  result.status==="signin"?"Sign in to confirm your payment":
  result.status==="expired"?"Checkout expired":
  result.status==="pending"?"Verification in progress":"We couldn't verify this checkout";
 const name=result.plan==="security"?"Lifetime Security Access":result.plan==="unlocked"?
  "HudHud Unlocked":result.plan==="pro"?"HudHud Pro":result.plan==="sponsor"?"Sponsorship":"Membership";
 return <section className="membershipConfirmCard" aria-live="polite">
  <div className="membershipConfirmIcon" aria-hidden="true">{paid?"✓":result.status==="expired"?"×":"… "}</div>
  <h1>{title}</h1>
  {paid?<>
   <p>Your payment has been independently confirmed by Stripe. Your verified membership and funded sponsorships are recorded.</p>
   <div className="membershipConfirmDetails">
    <div><small>MEMBERSHIP</small><strong>{name}</strong></div>
    <div><small>PAID TODAY</small><strong className="membershipConfirmAmount">
     {new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format((result.amountPaidCents||0)/100)}
    </strong></div>
   </div>
   {Boolean(result.sponsorCount)&&<p>Thank you for funding {result.sponsorCount} additional lifetime access {result.sponsorCount===1?"place":"places"}.</p>}
   {speech&&<MembershipWelcome key={sessionId} speech={speech} sessionId={sessionId}/>}
  </>:<p>{result.message||"Your membership will not be activated until payment is confirmed. Do not pay twice."}</p>}
  <nav className="membershipConfirmActions" aria-label="After checkout">
   {result.status==="signin"&&
    <Link href={"/auth?next="+encodeURIComponent("/membership/complete?session_id="+sessionId)}>
     Sign in to verify →</Link>}
   <Link href="/search">Return to 1Muslim.Live →</Link>
   {paid&&<Link href={result.plan==="sponsor"?"/membership/sponsor":"/profile"}>{result.plan==="sponsor"?"View the sponsored access pool →":"View your Security Access badge →"}</Link>}
   {!paid&&<Link href="/membership">Review membership</Link>}
  </nav>
 </section>;
}