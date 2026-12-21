"use client";
import {useEffect,useState,type FormEvent} from "react";
import {createClient} from "../../../utils/supabase/client";
type Plan="security"|"unlocked"|"pro";
type Result={enabled?:boolean;testMode?:boolean;state?:"paid"|"pending"|"expired";plan?:Plan;amountCents?:number;reason?:string;error?:string;signedIn?:boolean;signinRequired?:boolean;linked?:boolean;canLink?:boolean;testAccess?:{securityAccess:boolean;allowance:number|null;unlocked:boolean}|null};
const plans=[{id:"security" as const,title:"Lifetime",price:"$1",detail:"One-time simulated payment",cents:100},{id:"unlocked" as const,title:"Monthly",price:"$5.99",detail:"Eligible first month, then $10.99/month in test mode",cents:599},{id:"pro" as const,title:"Annual",price:"$100",detail:"Per year in test mode",cents:10000}];
const money=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
const recoveryKey=(id:string)=>"1muslim:guest-test-recovery:"+id;
const recoveryToken=(id:string)=>{try{return sessionStorage.getItem(recoveryKey(id))||""}catch{return ""}};
async function receiptRequest(id:string,action:"inspect"|"link"){
 const r=await fetch("/api/membership/guest-test/link",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({action,session_id:id,recovery:recoveryToken(id)})});
 return await r.json() as Result;
}
export default function GuestCheckoutTest(){
 const [plan,setPlan]=useState<Plan>("security"),[result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[retry,setRetry]=useState(0);
 const [session,setSession]=useState<string|null>(null);
 const [signinOpen,setSigninOpen]=useState(false),[identity,setIdentity]=useState(""),[password,setPassword]=useState(""),[authBusy,setAuthBusy]=useState(false),[linkBusy,setLinkBusy]=useState(false);
 useEffect(()=>{
  const q=new URLSearchParams(window.location.search),p=q.get("plan");
  if(p==="security"||p==="unlocked"||p==="pro")setPlan(p);
  if(q.get("canceled")==="1")setMessage("Test checkout canceled.");
  const id=q.get("session_id");setSession(id);
  if(id&&/^cs_test_[A-Za-z0-9]+$/.test(id)){
   const recovery=new URLSearchParams(window.location.hash.slice(1)).get("recover");
   if(recovery&&/^[0-9a-f]{64}$/.test(recovery)){
    try{sessionStorage.setItem(recoveryKey(id),recovery)}catch{}
    window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);
   }
  }
  let active=true;
  const check=id?receiptRequest(id,"inspect"):fetch("/api/membership/guest-test",{cache:"no-store",credentials:"same-origin"}).then(r=>r.json());
  void check.then(data=>{if(active)setResult(data)}).catch(()=>{if(active)setResult({enabled:false,reason:"Unable to check the isolated Stripe connection."})});
  return()=>{active=false};
 },[retry]);
 const signin=async(event:FormEvent)=>{
  event.preventDefault();if(authBusy)return;setAuthBusy(true);setMessage("");
  try{
   const value=identity.trim();if(!value||!password)throw Error("Enter your existing account details.");
   const db=createClient();
   if(value.includes("@")&&!value.startsWith("@")){
    const {error}=await db.auth.signInWithPassword({email:value.toLowerCase(),password});
    if(error)throw Error("Sign-in failed. Check your account details.");
   }else{
    const r=await fetch("/api/auth/id-access",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"signin",identifier:value.replace(/^@/,"").toLowerCase(),password})});
    if(!r.ok)throw Error("Sign-in failed. Check your account details.");
   }
   const {data:{user},error}=await db.auth.getUser();
   if(error||!user||(!user.email_confirmed_at&&!user.phone_confirmed_at))throw Error("A verified existing account is required.");
   setPassword("");setSigninOpen(false);setRetry(n=>n+1);
  }catch(e){setMessage(e instanceof Error?e.message:"Sign-in unavailable.");}finally{setAuthBusy(false);}
 };
 const linkReceipt=async()=>{
  if(!session||linkBusy||result?.state!=="paid"||result.linked)return;
  if(!result.signedIn){setSigninOpen(true);return}
  setLinkBusy(true);setMessage("");
  try{
   const data=await receiptRequest(session,"link");if(data.error)throw Error(data.error);
   if(!data.linked||!data.testAccess?.securityAccess)throw Error("Test activation could not be verified.");
   setResult(data);
  }catch(e){setMessage(e instanceof Error?e.message:"Test account linking failed.");}finally{setLinkBusy(false);}
 };
 const begin=async()=>{
  if(busy||result?.enabled!==true||result.testMode!==true||session)return;
  setBusy(true);setMessage("");
  try{
   const r=await fetch("/api/membership/guest-test",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({plan})});
   const data=await r.json();
   if(!r.ok||data.testMode!==true||data.amountCents!==plans.find(x=>x.id===plan)?.cents)throw Error(data.error||"The test quote could not be verified.");
   if(typeof data.receiptUrl==="string"&&/^\/membership\/guest-test\?session_id=cs_test_[A-Za-z0-9]+$/.test(data.receiptUrl)){window.location.assign(data.receiptUrl);return}
   const url=new URL(data.url);
   if(url.protocol!=="https:"||url.hostname!=="checkout.stripe.com"||url.username||url.password||url.port)throw Error("Unexpected checkout destination.");
   window.location.assign(url.href);
  }catch(e){setMessage(e instanceof Error?e.message:"Unable to open test checkout");setBusy(false)}
 };
 return <section className="mp-panel mp-liveOrder" aria-label="Isolated payment test">
  <div className="mp-kicker">STRIPE TEST MODE ONLY · NO REAL MONEY</div>
  <h2>Pay first, no account needed.</h2>
  <p>Choose a plan, pay with Stripe's simulated card, then link the verified test receipt to an existing account. No live access or account data is changed.</p>
  {session?<div aria-live="polite">
   <h3>{result?.state==="paid"?"Test payment verified":result?.state==="expired"?"Test checkout expired":result?.error?"Receipt unavailable":"Checking your test payment…"}</h3>
   {result?.state==="paid"?<>
    <p className="mp-owned">✓ {money(result.amountCents??0)} · Stripe confirmed the test payment.</p>
    {result.linked&&result.testAccess?<><div className="mp-securityRecord"><span className="mp-kicker">ISOLATED TEST MEMBERSHIP</span><strong>✓ Test account linked · Security Access active</strong><small>{result.testAccess.unlocked?"Unlimited simulated access":String(result.testAccess.allowance)+" simulated HudHud responses"}. Stored in Stripe test mode only.</small></div><p>Test activation verified. Your real membership and quota are unchanged.</p></>:<><p>Link this paid test receipt to your verified account. No further payment is required.</p><button type="button" className="mp-primary" disabled={linkBusy||authBusy} onClick={()=>void linkReceipt()}>{linkBusy?"Verifying activation…":result.signedIn?"Activate test membership →":"Sign in and link account →"}</button></>}
   </>:<p>{result?.error||result?.reason||"No membership is activated until a payment has been verified."}</p>}
   {result?.signinRequired&&!signinOpen&&<button type="button" className="mp-primary" onClick={()=>setSigninOpen(true)}>Sign in to recover your test receipt →</button>}
   {signinOpen&&<form className="mp-inlineAccount mp-guestLinkSignin" onSubmit={signin}><h3>Link an existing verified account</h3><p>Use an account you control. This will not create a real membership.</p><label>1Muslim ID or email<input autoComplete="username" value={identity} onChange={e=>setIdentity(e.target.value)} required/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button type="submit" className="mp-primary" disabled={authBusy}>{authBusy?"Signing in…":"Verify account →"}</button><button type="button" className="mp-secondary" disabled={authBusy} onClick={()=>{setSigninOpen(false);setPassword("")}}>Cancel</button></form>}
   <button className="mp-secondary" type="button" onClick={()=>setRetry(n=>n+1)}>Check test receipt again</button>
  </div>:<>
   <section className="mp-planSelector" aria-label="Choose a simulated membership">
    {plans.map(p=><button className="mp-choice" data-plan={p.id} type="button" key={p.id} aria-pressed={p.id===plan} disabled={busy} onClick={()=>setPlan(p.id)}><span className="mp-choiceLabel">{p.title}</span><strong>{p.price}</strong><small>{p.detail}</small></button>)}
   </section>
   <div className="mp-quote"><div><span>Test amount</span><strong>{money(plans.find(p=>p.id===plan)!.cents)}</strong></div></div>
   <button className="mp-primary" type="button" disabled={busy||result?.enabled!==true||result.testMode!==true} onClick={()=>void begin()}>{busy?"Opening test Stripe…":result===null?"Checking Stripe test mode…":result.enabled?"Continue to Stripe test checkout →":"Test connection required"}</button>
   {result?.enabled===false&&<p className="mp-checkoutNote" role="status">{result.reason||"Stripe test connection is not ready."}</p>}
   {result?.enabled===false&&<button className="mp-secondary" type="button" onClick={()=>{setResult(null);setRetry(n=>n+1)}}>Recheck test connection</button>}
  </>}
  {message&&<p role="alert" className="mp-notice">{message}</p>}
  {!session&&<div className="mp-info" style={{marginTop:14,padding:14}}><h3 style={{margin:"0 0 6px"}}>Test card</h3><p>4242 4242 4242 4242 · 12/30 · CVC 123 · ZIP 55432</p><small>Use a made-up test email and test card only. Never enter a real card here.</small></div>}
 </section>;
}
