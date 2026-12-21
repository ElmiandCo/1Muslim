"use client";
import {useState} from "react";
import SearchAuthFlow,{type SearchAuthMode} from "../components/SearchAuthFlow";
import {createClient} from "../../utils/supabase/client";

/** Existing account authentication, on the same membership origin and route.
 * No browser-side entitlement mutation or payment is performed here. */
export default function MembershipAccountGate({returnTo,onClose}:{returnTo:string;onClose:()=>void}){
 const [mode,setMode]=useState<SearchAuthMode>("signin");
 const [checking,setChecking]=useState(false);
 const [error,setError]=useState("");
 // Only the two public membership product routes may be resumed here.
 const localReturn=()=>{
  const url=new URL(returnTo,window.location.origin);
  if(url.origin!==window.location.origin||!["/membership","/membership/sponsor"].includes(url.pathname))return "/membership";
  return url.pathname+url.search;
 };
 const onboarding=()=>{
  const url=new URL("/search",window.location.origin);
  url.searchParams.set("auth","shahada");
  url.searchParams.set("next",localReturn());
  window.location.replace(url.pathname+url.search);
 };
 const finish=async()=>{
  setChecking(true);setError("");
  try{
   const db=createClient();
   const {data:{user},error:authError}=await db.auth.getUser();
   if(authError||!user)throw Error("Your session could not be verified. Please try again.");
   const {data:profile,error:profileError}=await db.from("profiles").select("shahada_verified_at").eq("id",user.id).maybeSingle();
   if(profileError)throw Error("We could not verify your account. Please retry.");
   if(!profile?.shahada_verified_at){onboarding();return}
   // Reload the same origin: the server must see the freshly set auth cookies.
   // Preserve the selected plan/quantity; never jump to the live domain.
   window.location.replace(localReturn());
  }catch(e){setError(e instanceof Error?e.message:"Account verification is temporarily unavailable.");setChecking(false)}
 };
 return <section className="mp-inlineAccount" aria-label="Secure membership account">
  <h3>Sign in to complete your membership</h3><p>Your selection stays here. No payment is made when you sign in.</p>
  <SearchAuthFlow mode={mode} setMode={next=>{if(next==="shahada"){onboarding();return}setMode(next)}} onClose={onClose} onSignedIn={()=>void finish()} returnTo={returnTo}/>
  {checking&&<p role="status">Confirming your secure session…</p>}
  {error&&<div role="alert"><p>{error}</p><button type="button" className="mp-retry" onClick={()=>void finish()}>Retry verification</button></div>}
 </section>;
}
