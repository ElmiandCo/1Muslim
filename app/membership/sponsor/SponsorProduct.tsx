
"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import MembershipAccountGate from "../MembershipAccountGate";
type Pool={enabled:boolean;checkoutEnabled:boolean;available:number|null;claimed:number|null};
const cash=(n:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n);
const number=(n:number)=>n.toLocaleString("en-US");
function validStripe(url:string){try{const u=new URL(url);return u.protocol==="https:"&&u.hostname==="checkout.stripe.com"}catch{return false}}
export default function SponsorProduct(){
 const [count,setCount]=useState(0);
 const [heartPulse,setHeartPulse]=useState(0);
 const [pool,setPool]=useState<Pool|null>(null);
 const [busy,setBusy]=useState<"pay"|"claim"|null>(null);
 const [notice,setNotice]=useState("");
 const [claimed,setClaimed]=useState(false);
 const [signinOpen,setSigninOpen]=useState(false);
 const [signedIn,setSignedIn]=useState<boolean|null>(null);
 const refresh=useCallback(async()=>{
  try{
   const r=await fetch("/api/membership/sponsor",{cache:"no-store"});
   if(!r.ok)throw Error();
   const data=await r.json() as Pool;
   setPool(data);
  }catch{setPool({enabled:false,checkoutEnabled:false,available:null,claimed:null})}
 },[]);
 useEffect(()=>{
  const q=new URLSearchParams(window.location.search);
  const n=Number(q.get("count")||q.get("sponsors")||"0");
  if(Number.isSafeInteger(n)&&n>=1&&n<=100)setCount(n);
  if(q.get("checkout")==="cancel")setNotice("Checkout canceled. No contribution was confirmed.");
  if(q.get("signin")==="1")setSigninOpen(true);
  if(q.get("authError")==="1")setNotice("Sign-in could not be completed. Try your 1Muslim ID or email here.");
  let active=true;
  void fetch("/api/stripe/status",{cache:"no-store",credentials:"same-origin"}).then(r=>{if(active){setSignedIn(r.ok?true:r.status===401?false:null);if(r.ok)setSigninOpen(false)}}).catch(()=>{});
  void refresh();
  const timer=window.setInterval(()=>{if(document.visibilityState==="visible")void refresh()},15000);
  const onFocus=()=>void refresh();
  window.addEventListener("focus",onFocus);
  return()=>{active=false;clearInterval(timer);window.removeEventListener("focus",onFocus)};
 },[refresh]);
 const addPlace=()=>{
  if(busy||count>=100)return;
  setCount(n=>Math.min(100,n+1));
  setHeartPulse(n=>n+1);
 };
 const signin=()=>{setSignedIn(false);setSigninOpen(true);setBusy(null)};
 const buy=async()=>{
  if(busy||count<1||!pool?.checkoutEnabled)return;
  setBusy("pay");setNotice("");
  try{
   const r=await fetch("/api/membership/checkout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({plan:"sponsor",sponsorCount:count})});
   const data=await r.json();
   if(r.status===401||data.signinRequired){signin();return}
   if(!r.ok)throw Error(data.error||"Secure payment is unavailable.");
   if(data.amountCents!==count*100||data.mode!=="payment"||!validStripe(data.url))throw Error("Checkout total or destination could not be verified.");
   window.location.assign(data.url);
  }catch(e){setNotice(e instanceof Error?e.message:"Unable to open checkout");setBusy(null)}
 };
 const claim=async()=>{
  if(busy||!pool?.enabled||!pool.available||claimed)return;
  setBusy("claim");setNotice("");
  try{
   const r=await fetch("/api/membership/sponsor",{method:"POST",credentials:"same-origin"});
   const data=await r.json();
   if(r.status===401||data.signinRequired){signin();return}
   if(!r.ok)throw Error(data.error||"Sponsored access is unavailable.");
   if(data.securityAccess!==true||!["claimed","already_access"].includes(data.status))throw Error("Access could not be verified.");
   setClaimed(true);
   setNotice(data.status==="claimed"?"Your lifetime Security Access is sponsored. Welcome to 1Muslim!":"You already have lifetime access. No sponsored place was deducted.");
   void refresh();
  }catch(e){setNotice(e instanceof Error?e.message:"Unable to claim access");void refresh()}
  finally{setBusy(null)}
 };
 return <>
  <section className="mp-productHero"><button type="button" className="mp-productArt mp-sponsorTap" aria-label="Add one sponsored place for one dollar" disabled={!!busy||count>=100} onClick={addPlace}><span className="mp-artOrbit" aria-hidden="true"/><span className="mp-artOrbit second" aria-hidden="true"/><span key={heartPulse} className={"mp-artToken"+(heartPulse?" mp-heartBounce":"")} aria-hidden="true">1<span>♡</span></span><small aria-hidden="true">TAP TO ADD $1 · ONE MUSLIM MORE</small></button>
   <div><div className="mp-kicker">ONE-TIME · LIFETIME ACCESS</div><h1>Open the door<br/>for someone.</h1><p>One dollar gives one eligible Muslim lifetime basic access. Sponsor a place, or use an available place to join the community.</p><div className="mp-tag">No recurring charge</div></div></section>
  <section className="mp-pool" aria-live="polite"><div><span className="mp-kicker">AVAILABLE SPONSORSHIP CREDITS</span><strong>{pool?.available==null?"—":cash(pool.available)}</strong><p>{pool?.available==null?"Verified balance unavailable":number(pool.available)+" "+(pool.available===1?"place available":"places available")}</p>{pool&&!pool.enabled&&<p>Sponsorships are temporarily unavailable.</p>}</div><div className="mp-poolAside"><span>Lifetime places redeemed</span><b>{pool?.claimed==null?"—":number(pool.claimed)}</b><button className="mp-linkButton" type="button" onClick={()=>void refresh()} disabled={!!busy}>Refresh balance ↻</button></div></section>
  {signedIn===false&&<button type="button" className="mp-secondary mp-sponsorSignin" aria-expanded={signinOpen} onClick={signin}>Sign in to sponsor or receive access →</button>}
  {signinOpen&&signedIn!==true&&<MembershipAccountGate returnTo={"/membership/sponsor?count="+count} onClose={()=>setSigninOpen(false)}/>}
  <div className="mp-columns">
   <section className="mp-panel"><div className="mp-kicker">GIVE ACCESS</div><h2>Sponsor a Muslim</h2><p>Each $1 purchases one lifetime Security Access place. Contributions fund access places, not a cash balance you can withdraw. Each confirmed $1 purchase funds one place.</p>
    <div className="mp-presets" role="group" aria-label="Choose sponsored places">{[1,3,5,10].map(n=><button key={n} type="button" aria-pressed={count===n} disabled={!!busy} onClick={()=>setCount(n)}>${n}</button>)}</div>
    <div className="mp-quantity"><button type="button" aria-label="One fewer place" disabled={count<=0||!!busy} onClick={()=>setCount(n=>Math.max(0,n-1))}>−</button><output aria-live="polite">{count} {count===1?"person":"people"}</output><button type="button" aria-label="One more place" disabled={count>=100||!!busy} onClick={()=>setCount(n=>Math.min(100,n+1))}>+</button></div>
    <div className="mp-total"><span>One-time total</span><strong>{cash(count)}</strong></div>
    <button className="mp-primary" type="button" disabled={!!busy||count<1||!pool?.checkoutEnabled} onClick={()=>void buy()}>{busy==="pay"?"Opening Stripe…":count===0?"Choose sponsored places":"Sponsor "+count+" "+(count===1?"person":"people")+" · "+cash(count)}</button>
    {pool?.enabled&&!pool.checkoutEnabled&&<p className="mp-fine">Card payments are temporarily unavailable.</p>}
   </section>
   <section className="mp-panel"><div className="mp-kicker">RECEIVE ACCESS</div><h2>Your $1, covered.</h2><p>Sign in or create a verified account, then use one available sponsored place. You receive the same lifetime Security Access without a payment or subscription.</p><div className="mp-total"><span>You pay with sponsorship</span><strong>$0.00</strong></div>
    <button className="mp-primary" type="button" disabled={!!busy||!pool?.enabled||!pool.available||claimed} onClick={()=>void claim()}>{busy==="claim"?"Verifying access…":claimed?"Lifetime access verified":"Use one sponsored place"}</button>
    <Link className="mp-secondary" href={claimed?"/search":"/membership?plan=security"}>{claimed?"Continue to 1Muslim":"Pay the $1 yourself instead ↗"}</Link><p className="mp-fine">One redemption per verified account. The pool cannot buy HudHud monthly or annual subscriptions, fund another sponsorship, or be converted into cash.</p>
   </section>
  </div>
  {notice&&<p className="mp-notice" role="status">{notice}</p>}
  <section className="mp-info"><h2>How it works</h2><p>Stripe confirms a contribution first. The verified count increases by the number of places purchased. Claiming a place subtracts exactly one. Refunded or disputed payments reduce future availability; your sponsored lifetime access is not a recurring subscription.</p></section>
 </>;
}
