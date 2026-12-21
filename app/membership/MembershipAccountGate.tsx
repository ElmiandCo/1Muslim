"use client";
import {useEffect,useRef,useState} from "react";
import SearchAuthFlow,{type SearchAuthMode} from "../components/SearchAuthFlow";
import {createClient} from "../../utils/supabase/client";

/** Existing account authentication, on the same membership origin and route.
 * No browser-side entitlement mutation or payment is performed here. */
export default function MembershipAccountGate({returnTo,onClose,onVerified}:{returnTo:string;onClose:()=>void;onVerified?:()=>void}){
 const [mode,setMode]=useState<SearchAuthMode>("signin");
 const [checking,setChecking]=useState(false);
 const [error,setError]=useState("");
 const [leaving,setLeaving]=useState(false);
 const exitTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;if(exitTimer.current)clearTimeout(exitTimer.current)}},[]);
 const reverse=(done:()=>void)=>{if(!alive.current||exitTimer.current)return;setLeaving(true);exitTimer.current=setTimeout(()=>{if(alive.current)done()},window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:210)};
 const close=()=>{if(!checking)reverse(onClose)};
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
   // Reverse the entrance and refresh server-verified status on this screen.
   // Sponsorship or full redirect flows retain their same-origin fallback.
   reverse(()=>{if(onVerified)onVerified();else window.location.replace(localReturn())});
  }catch(e){setError(e instanceof Error?e.message:"Account verification is temporarily unavailable.");setChecking(false)}
 };
 return <section className={"mp-inlineAccount"+(leaving?" mp-accountLeaving":"")} aria-label="Secure membership account" aria-busy={checking||leaving}>
  <h3>Sign in to complete your membership</h3><p>Your selection stays here. No payment is made when you sign in.</p>
  <SearchAuthFlow mode={mode} setMode={next=>{if(next==="shahada"){onboarding();return}setMode(next)}} onClose={close} onSignedIn={()=>void finish()} returnTo={returnTo}/>
  {checking&&<p role="status">Confirming your secure session…</p>}
  {error&&<div role="alert"><p>{error}</p><button type="button" className="mp-retry" onClick={()=>void finish()}>Retry verification</button></div>}
 </section>;
}
