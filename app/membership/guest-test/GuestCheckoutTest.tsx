"use client";
import {useEffect,useState} from "react";
type Plan="security"|"unlocked"|"pro";
type Result={enabled?:boolean;testMode?:boolean;state?:"paid"|"pending"|"expired";plan?:Plan;amountCents?:number;reason?:string;error?:string};
const plans=[{id:"security" as const,title:"Lifetime",price:"$1",detail:"One-time simulated payment",cents:100},{id:"unlocked" as const,title:"Monthly",price:"$5.99",detail:"Eligible first month, then $10.99/month in test mode",cents:599},{id:"pro" as const,title:"Annual",price:"$100",detail:"Per year in test mode",cents:10000}];
const money=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
export default function GuestCheckoutTest(){
 const [plan,setPlan]=useState<Plan>("security"),[result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[retry,setRetry]=useState(0);
 const [session,setSession]=useState<string|null>(null);
 useEffect(()=>{
  const q=new URLSearchParams(window.location.search),p=q.get("plan");
  if(p==="security"||p==="unlocked"||p==="pro")setPlan(p);
  if(q.get("canceled")==="1")setMessage("Test checkout canceled.");
  const id=q.get("session_id");setSession(id);
  let active=true;
  void fetch("/api/membership/guest-test"+(id?"?session_id="+encodeURIComponent(id):""),{cache:"no-store",credentials:"same-origin"}).then(r=>r.json()).then(data=>{if(active)setResult(data)}).catch(()=>{if(active)setResult({enabled:false,reason:"Unable to check the isolated Stripe connection."})});
  return()=>{active=false};
 },[retry]);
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
  <p>Choose a plan, then use Stripe's simulated card. This diagnostic does not create or modify any real membership or account.</p>
  {session?<div aria-live="polite">
   <h3>{result?.state==="paid"?"Test payment verified":result?.state==="expired"?"Test checkout expired":result?.error?"Receipt unavailable":"Checking your test payment…"}</h3>
   {result?.state==="paid"?<><p className="mp-owned">✓ {money(result.amountCents??0)} · Stripe confirmed the test payment.</p><p>Account linking is not part of this isolated payment test. No real access was granted.</p></>:<p>{result?.error||result?.reason||"No membership is activated until a payment has been verified."}</p>}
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
  <div className="mp-info" style={{marginTop:14,padding:14}}><h3 style={{margin:"0 0 6px"}}>Test card</h3><p>4242 4242 4242 4242 · 12/30 · CVC 123 · ZIP 55432</p><small>Use a made-up test email and test card only. Never enter a real card here.</small></div>
 </section>;
}
