"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import Link from "next/link";
import {createClient} from "../../../utils/supabase/client";
import {passwordWarning} from "../../lib/auth-password-policy";
import {recoveryLinkState,recoveryView,sameRecoveryAccount,type LinkState} from "../../lib/auth-password-recovery";
import "./reset.css";
type Phase="checking"|"retry"|"expired"|"confirm"|"ready"|"code"|"complete";
type Account={id:string;email:string};
export default function ResetPasswordPage(){
 const [phase,setPhase]=useState<Phase>("checking"),[attempt,setAttempt]=useState(0);
 const [account,setAccount]=useState<Account|null>(null),[password,setPassword]=useState(""),[repeat,setRepeat]=useState("");
 const [email,setEmail]=useState(""),[code,setCode]=useState(""),[show,setShow]=useState(false);
 const [busy,setBusy]=useState(false),[slow,setSlow]=useState(false),[error,setError]=useState("");
 const verified=useRef<Account|null>(null),recovery=useRef<string|null>(null),initial=useRef<LinkState|null>(null);
 const generation=useRef(0),inFlight=useRef(false);
 function select(value:Account|null){verified.current=value;setAccount(value)}
 function clearPassword(){setPassword("");setRepeat("");setShow(false)}
 useEffect(()=>{
  let active=true,sequence=0;
  const run=++generation.current,valid=()=>active&&generation.current===run;
  initial.current??=recoveryLinkState(window.location.href);
  setPhase("checking");setError("");select(null);
  if(initial.current==="error"){setPhase("expired");return()=>{active=false}}
  let queued:ReturnType<typeof setTimeout>|undefined;
  const timer=setTimeout(()=>{if(valid())setPhase(p=>p==="checking"?"retry":p)},6500);
  try{
   const auth=createClient().auth;
   async function check(){
    const seq=++sequence;
    try{
     // Supabase initializes and exchanges the redirect code itself.
     // Never exchange the same one-time code twice.
     const result=await auth.initialize();
     if(!valid()||seq!==sequence)return;
     if(result.error){setPhase("expired");return}
     const {data:{user},error:lookupError}=await auth.getUser();
     if(!valid()||seq!==sequence)return;
     if(lookupError&&lookupError.name!=="AuthSessionMissingError"){setPhase("retry");return}
     const next=recoveryView(initial.current??"error",recoveryLinkState(window.location.href),user?.id??null,recovery.current);
     select(user&&(next==="ready"||next==="confirm")?{id:user.id,email:user.email??""}:null);
     setPhase(next);
    }catch{if(valid()&&seq===sequence)setPhase("retry")}
   }
   const {data:{subscription}}=auth.onAuthStateChange((event,session)=>{
    if(!valid())return;
    if(event==="PASSWORD_RECOVERY"&&session?.user.id){
     recovery.current=session.user.id;clearTimeout(queued);
     queued=setTimeout(()=>{if(valid())void check()},0);
    }
    if(event==="SIGNED_OUT"||(verified.current&&session?.user.id&&session.user.id!==verified.current.id)){
     ++sequence;recovery.current=null;select(null);clearPassword();setPhase("expired");
    }
   });
   void check();
   return()=>{active=false;clearTimeout(timer);clearTimeout(queued);subscription.unsubscribe()};
  }catch{clearTimeout(timer);setPhase("retry");return()=>{active=false}}
 },[attempt]);
 function retry(){if(inFlight.current)return;select(null);clearPassword();setError("");setAttempt(n=>n+1)}
 function openCode(){if(inFlight.current)return;++generation.current;recovery.current=null;select(null);clearPassword();setCode("");setError("");setPhase("code")}
 async function verifyCode(e:FormEvent){
  e.preventDefault();if(inFlight.current)return;
  if(!email.trim()||!/^\d{6}$/.test(code)){setError("Enter your email and six-digit recovery code.");return}
  inFlight.current=true;setBusy(true);setSlow(false);setError("");
  const run=++generation.current,timer=setTimeout(()=>setSlow(true),6500);
  try{
   const auth=createClient().auth;
   const {data,error:otpError}=await auth.verifyOtp({email:email.trim().toLowerCase(),token:code,type:"recovery"});
   if(otpError||!data.user||!data.session)throw Error("Verification failed");
   const {data:{user},error:lookupError}=await auth.getUser();
   if(lookupError||!user||!sameRecoveryAccount(data.user.id,user.id))throw Error("Verification failed");
   if(run!==generation.current)return;
   select({id:user.id,email:user.email??""});setCode("");setEmail("");setPhase("ready");
  }catch{if(run===generation.current)setError("We couldn't verify that code. Use the latest email or request a fresh link.")}
  finally{clearTimeout(timer);inFlight.current=false;setBusy(false);setSlow(false)}
 }
 const warning=passwordWarning(password,"",account?.email??"");
 async function submit(e:FormEvent){
  e.preventDefault();if(inFlight.current||phase!=="ready")return;setError("");
  const expected=verified.current;
  if(!expected){setPhase("expired");return}
  if(warning){setError(warning);return}
  if(password!==repeat){setError("Passwords must match exactly.");return}
  inFlight.current=true;setBusy(true);setSlow(false);
  const timer=setTimeout(()=>setSlow(true),6500);
  try{
   const auth=createClient().auth;
   const {data:{user},error:lookupError}=await auth.getUser();
   if(lookupError||!sameRecoveryAccount(expected.id,user?.id??null)){select(null);clearPassword();setPhase("expired");return}
   const {error:updateError}=await auth.updateUser({password});
   if(updateError)throw Error("Update failed");
   clearPassword();select(null);setPhase("complete");
  }catch{setError("We couldn't update your password. Try again or request a fresh recovery link.")}
  finally{clearTimeout(timer);inFlight.current=false;setBusy(false);setSlow(false)}
 }
 const fresh=<Link className="dsResetSecondary" href="/search?auth=recover">Send a new recovery email</Link>;
 return <main className="dsResetPage"><header><Link href="/search" aria-label="Return to One Muslim Search Home">One Muslim<span>.live</span></Link></header>
 <section className="dsResetCard" aria-label="Secure password recovery">
  <span className="dsResetEyebrow">ONE MUSLIM ID · SECURE ACCESS</span>
  {phase==="complete"?<><div className="dsResetSeal" aria-hidden="true">✓</div><h1>Password updated</h1><p>Your new password is saved. Welcome back.</p><Link className="dsResetAction" href="/search?auth=signin">Return to One Muslim →</Link></>:
  <><h1>Set a new password</h1><p>A fresh start. Your account, protected.</p>
   <div className="dsResetGuide"><span aria-hidden="true">◉</span><div><strong>HudHud · Account guidance</strong><p>Use your secure email link or recovery code. Never share your password or code with HudHud or anyone else.</p></div></div>
   {phase==="checking"?<div className="dsResetStatus" role="status"><span className="dsResetProgress"/><p>Verifying your secure recovery link…</p></div>:
    phase==="retry"?<div className="dsResetStatus"><p role="status">Verification is taking longer than expected. Your password has not changed.</p><button className="dsResetAction" onClick={retry}>Retry verification</button><button className="dsResetSecondary" onClick={openCode}>Use a recovery code</button>{fresh}</div>:
    phase==="expired"?<div className="dsResetStatus"><p role="alert">This link is expired, already used, or cannot be verified in this browser. Your password has not changed.</p><Link className="dsResetAction" href="/search?auth=recover">Request a new link →</Link><button className="dsResetSecondary" onClick={openCode}>Use a recovery code</button><button className="dsResetSecondary" onClick={retry}>Check again</button></div>:
    phase==="confirm"?<div className="dsResetStatus"><p>You have a verified signed-in session. This does not confirm the email recovery link.</p><p className="dsResetIdentity">{account?.email||"Your current signed-in account"}</p><button className="dsResetAction" onClick={()=>setPhase("ready")}>Change this account's password</button>{fresh}<button className="dsResetSecondary" onClick={openCode}>Use a recovery code</button></div>:
    phase==="code"?<form onSubmit={verifyCode}><p>If your latest recovery email contains a six-digit code, enter it here. Otherwise request a new link.</p>
     <label htmlFor="dsRecoveryEmail">Email address</label><input id="dsRecoveryEmail" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required/>
     <label htmlFor="dsRecoveryCode">Recovery code</label><input id="dsRecoveryCode" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} required placeholder="6 digits"/>
     <button className="dsResetAction" disabled={busy||code.length!==6}>{busy?"Verifying…":"Verify code →"}</button>{fresh}</form>:
    <form onSubmit={submit}><p className="dsResetIdentity">{account?.email?("Account: "+account.email):"Account verified"}</p>
     <label htmlFor="dsNewPassword">New password</label><input id="dsNewPassword" type={show?"text":"password"} autoComplete="new-password" minLength={12} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="12 or more characters"/>
     {password&&<small aria-live="polite">{warning||"✓ Password requirements passed"}</small>}
     <label htmlFor="dsAgainPassword">Confirm password</label><input id="dsAgainPassword" type={show?"text":"password"} autoComplete="new-password" required value={repeat} onChange={e=>setRepeat(e.target.value)} placeholder="Repeat your new password"/>
     <button type="button" className="dsResetSecondary" aria-pressed={show} onClick={()=>setShow(v=>!v)}>{show?"Hide passwords":"Show passwords"}</button>
     <button className="dsResetAction" disabled={busy||Boolean(warning)||password!==repeat}>{busy?"Saving…":"Update password →"}</button></form>}
  </>}
  {slow&&busy&&<p role="status">Still working. Please do not submit twice.</p>}{error&&<p className="dsResetError" role="alert">{error}</p>}
  <Link className="dsResetBack" href="/search">← Back to search</Link>
 </section></main>;
}
