"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import type {MembershipPlanId} from "../../plans";
type Status="checking"|"ready"|"unavailable";
export default function CheckoutAction({plan}:{plan:MembershipPlanId}){
 const [status,setStatus]=useState<Status>("checking");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [signIn,setSignIn]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/stripe/membership-readiness?plan="+plan,{signal:controller.signal,cache:"no-store"})
   .then(async response=>response.ok?await response.json() as {ready?:boolean}:null)
   .then(result=>{if(!controller.signal.aborted)setStatus(result?.ready?"ready":"unavailable")})
   .catch(()=>{if(!controller.signal.aborted)setStatus("unavailable")});
  return()=>controller.abort();
 },[plan]);
 const checkout=async()=>{
  if(busy||status!=="ready")return;
  setBusy(true);setMessage("");setSignIn(false);
  try{
   const response=await fetch("/api/stripe/membership-checkout",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({plan}),cache:"no-store"
   });
   const data=await response.json() as {url?:string;error?:string};
   if(response.status===401){
    setSignIn(true);setMessage("Sign in first to attach this purchase to your account.");return;
   }
   if(!response.ok||!data.url)throw Error(data.error||"Secure checkout is unavailable.");
   const destination=new URL(data.url);
   if(destination.protocol!=="https:"||
     !(destination.hostname==="checkout.stripe.com"||destination.hostname.endsWith(".checkout.stripe.com")))
    throw Error("Payment service returned an invalid destination.");
   window.location.assign(destination.href);
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to open checkout.");}
  finally{setBusy(false)}
 };
 return <div className="mcpActionArea">
  <button type="button" className="mcpPrimary" disabled={status!=="ready"||busy}
   onClick={()=>void checkout()}>{busy?"Connecting securely…":status==="checking"?"Checking secure checkout…":
    status==="ready"?"Continue to secure payment ↗":"Secure payment not yet available"}</button>
  {status==="unavailable"&&<p role="status" className="mcpAlert">
    This plan's verified payment connection is still being completed. No payment has been collected.
  </p>}
  {message&&<p role="alert" className="mcpAlert">{message}</p>}
  {signIn&&<Link className="mcpLogin" href={"/auth?next="+encodeURIComponent("/membership/checkout/"+plan)+"&login=1"}>Sign in and return →</Link>}
  <div className="mcpMicro">Secured by Stripe when available. You review your total before confirming any payment.</div>
 </div>;
}
