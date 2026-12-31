"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import MembershipAccountGate from "../MembershipAccountGate";
import SponsorBalanceCard from "./SponsorBalanceCard";
import SponsorLearningCarousel from "./SponsorLearningCarousel";
import {adjustSponsorCount,canClaimSponsoredAccess,parseSponsorIntent,type SponsorIntent} from "../../lib/sponsor-card-interaction.mjs";
type Pool={enabled:boolean;checkoutEnabled:boolean;available:number|null;claimed:number|null};
const cash=(n:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n);
function validStripe(url:string){try{const u=new URL(url);return u.protocol==="https:"&&u.hostname==="checkout.stripe.com"&&!u.username&&!u.password}catch{return false}}
export default function SponsorProduct(){
 const [count,setCount]=useState(0);
 const [heartPulse,setHeartPulse]=useState(0);
 const [intent,setIntent]=useState<SponsorIntent>("give");
 const [pool,setPool]=useState<Pool|null>(null);
 const [busy,setBusy]=useState<"pay"|"claim"|null>(null);
 const [notice,setNotice]=useState("");
 const [claimed,setClaimed]=useState(false);
 const [ownsAccess,setOwnsAccess]=useState(false);
 const [signinOpen,setSigninOpen]=useState(false);
 const [signedIn,setSignedIn]=useState<boolean|null>(null);
 const [refreshing,setRefreshing]=useState(false);
 const refreshingRef=useRef(false);
 const giveRef=useRef<HTMLElement|null>(null),receiveRef=useRef<HTMLElement|null>(null);
 const scrollToIntent=useCallback((next:SponsorIntent,focus=false)=>{
  const node=next==="receive"?receiveRef.current:giveRef.current;
  if(!node)return;
  if(focus)node.focus({preventScroll:true});
  node.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"start"});
 },[]);
 const chooseIntent=(next:SponsorIntent,scroll=false)=>{
  setIntent(next);
  const url=new URL(window.location.href);
  url.searchParams.set("intent",next);
  window.history.replaceState(window.history.state,"",url);
  if(scroll)scrollToIntent(next,true);
 };
 const refresh=useCallback(async()=>{
  if(refreshingRef.current)return;
  refreshingRef.current=true;setRefreshing(true);
  try{
   const r=await fetch("/api/membership/sponsor",{cache:"no-store"});
   if(!r.ok)throw Error();
   const data=await r.json() as Pool;
   setPool({enabled:data.enabled===true,checkoutEnabled:data.enabled===true&&data.checkoutEnabled===true,available:Number.isSafeInteger(data.available)&&Number(data.available)>=0?data.available:null,claimed:Number.isSafeInteger(data.claimed)&&Number(data.claimed)>=0?data.claimed:null});
  }catch{setPool({enabled:false,checkoutEnabled:false,available:null,claimed:null})}
  finally{refreshingRef.current=false;setRefreshing(false)}
 },[]);
 useEffect(()=>{
  const q=new URLSearchParams(window.location.search);
  const n=Number(q.get("count")||q.get("sponsors")||"0");
  const initial=parseSponsorIntent(q.get("intent"));
  setIntent(initial);
  if(Number.isSafeInteger(n)&&n>=1&&n<=100)setCount(n);
  if(q.get("checkout")==="cancel")setNotice("Checkout canceled. No contribution was confirmed.");
  if(q.get("signin")==="1")setSigninOpen(true);
  if(q.get("authError")==="1")setNotice("Sign-in could not be completed. Try your 1Muslim ID or email here.");
  const scrollFrame=initial==="receive"?requestAnimationFrame(()=>scrollToIntent("receive")):0;
  let active=true;
  void fetch("/api/stripe/status",{cache:"no-store",credentials:"same-origin"}).then(async r=>{
   if(r.ok){const member=await r.json();if(active){setSignedIn(true);setOwnsAccess(member.securityAccess===true||member.unlocked===true);setSigninOpen(false)}}
   else if(active)setSignedIn(r.status===401?false:null);
  }).catch(()=>{});
  void refresh();
  const timer=window.setInterval(()=>{if(document.visibilityState==="visible")void refresh()},15000);
  const onFocus=()=>void refresh();
  window.addEventListener("focus",onFocus);
  return()=>{active=false;if(scrollFrame)cancelAnimationFrame(scrollFrame);clearInterval(timer);window.removeEventListener("focus",onFocus)};
 },[refresh,scrollToIntent]);
 const changeContribution=(delta:number|"reset")=>{
  if(busy)return;
  setCount(n=>adjustSponsorCount(n,delta));
  setHeartPulse(n=>n+1);
  if(intent!=="give")chooseIntent("give");
 };
 const addPlace=()=>changeContribution(1);
 const signin=(next:SponsorIntent=intent)=>{
  chooseIntent(next);setSignedIn(false);setSigninOpen(true);setBusy(null);
 };
 const freeAvailable=canClaimSponsoredAccess(pool);
 const alreadyOwns=claimed||ownsAccess;
 const buy=async()=>{
  if(busy||count<1||!pool?.checkoutEnabled)return;
  chooseIntent("give");
  if(signedIn===false){signin("give");return}
  setBusy("pay");setNotice("");
  try{
   const r=await fetch("/api/membership/checkout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({plan:"sponsor",sponsorCount:count})});
   const data=await r.json();
   if(r.status===401||data.signinRequired){signin("give");return}
   if(!r.ok)throw Error(data.error||"Secure payment is unavailable.");
   if(data.amountCents!==count*100||data.mode!=="payment"||!validStripe(data.url))throw Error("Checkout total or destination could not be verified.");
   window.location.assign(data.url);
  }catch(e){setNotice(e instanceof Error?e.message:"Unable to open checkout");setBusy(null)}
 };
 const claim=async()=>{
  if(busy||!freeAvailable||alreadyOwns)return;
  chooseIntent("receive");
  if(signedIn===false){signin("receive");return}
  setBusy("claim");setNotice("");
  try{
   const r=await fetch("/api/membership/sponsor",{method:"POST",credentials:"same-origin"});
   const data=await r.json();
   if(r.status===401||data.signinRequired){signin("receive");return}
   if(!r.ok)throw Error(data.error||"Sponsored access is unavailable.");
   if(data.securityAccess!==true||!["claimed","already_access"].includes(data.status))throw Error("Access could not be verified.");
   setClaimed(true);setOwnsAccess(true);
   setNotice(data.status==="claimed"?"Your lifetime Security Access is sponsored. Welcome to 1Muslim!":"You already have lifetime access. No sponsored place was deducted.");
   void refresh();
  }catch(e){setNotice(e instanceof Error?e.message:"Unable to claim access");void refresh()}
  finally{setBusy(null)}
 };
 const accountGate=signinOpen&&signedIn!==true?<MembershipAccountGate returnTo={"/membership/sponsor?count="+count+"&intent="+intent} onClose={()=>setSigninOpen(false)}/>:null;
 return <>
  <header className="mp-header mp-sponsorHeader"><Link href="/membership">← Membership</Link><Link href="/search" className="mp-brand">1Muslim<span>.Live</span></Link><button type="button" className="mp-freeShortcut" onClick={()=>chooseIntent("receive",true)} aria-label="Go to sponsored lifetime access">{alreadyOwns?"Your access":freeAvailable?"Free":"Get sponsored"}</button></header>
  <SponsorBalanceCard availableLabel={pool?.available==null?"—":pool.available.toLocaleString("en-US")} available={pool?.available??null} claimed={pool?.claimed??null} enabled={pool?.enabled===true} refreshing={refreshing} onRefresh={()=>void refresh()}/>
  <SponsorLearningCarousel/>
  <section className="mp-sponsorIntro"><span className="mp-kicker">ONE-TIME · LIFETIME ACCESS</span><h1>Open the door for someone.</h1><p>One dollar gives one eligible Muslim lifetime basic access.</p></section>
  <div className="mp-intentSwitch" role="group" aria-label="Sponsorship options">
   <button type="button" aria-pressed={intent==="give"} disabled={!!busy} onClick={()=>chooseIntent("give",true)}>Sponsor a Muslim</button>
   <button type="button" aria-pressed={intent==="receive"} disabled={!!busy} onClick={()=>chooseIntent("receive",true)}>Get sponsored</button>
  </div>
  <section ref={giveRef} tabIndex={-1} id="give-access" className={"mp-panel mp-givePanel"+(intent==="give"?" is-selected":"")} aria-label="Sponsor a Muslim">
   <div className="mp-giveTop">
    <button type="button" className="mp-productArt mp-sponsorTap mp-compactHeart" aria-label="Add one sponsored place for one dollar" disabled={!!busy||count>=100} onClick={addPlace}><span className="mp-tapOrbit" aria-hidden="true"/><span key={heartPulse} className={"mp-artToken"+(heartPulse?" mp-heartBounce":"")} aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20.8 8.8c0 4.3-8.8 9.5-8.8 9.5S3.2 13.1 3.2 8.8A4.6 4.6 0 0 1 12 6.5a4.6 4.6 0 0 1 8.8 2.3Z"/><path d="M12 9v5m-2.5-2.5h5"/></svg></span><small aria-hidden="true">TAP +$1</small></button>
    <div className="mp-giveAmount" aria-live="polite"><span className="mp-kicker">YOUR CONTRIBUTION</span><strong key={heartPulse} className={heartPulse?"mp-amountArrival":undefined}>{cash(count)}</strong><span>{count} {count===1?"place":"places"} · one time</span></div>
    <div className="mp-giveAdjust"><button type="button" aria-label="One more place" disabled={count>=100||!!busy} onClick={addPlace}>+</button><button type="button" aria-label="One fewer place" disabled={count<=0||!!busy} onClick={()=>changeContribution(-1)}>−</button></div>
   </div>
   <div className="mp-addHeading"><span>Add to your contribution</span><button type="button" className="mp-resetContribution" disabled={count===0||!!busy} onClick={()=>changeContribution("reset")}>Reset</button></div>
   <div className="mp-presets mp-compactPresets" role="group" aria-label="Add sponsored places">{[1,3,5,10].map(n=><button key={n} type="button" aria-label={"Add "+n+" sponsored "+(n===1?"place":"places")} disabled={!!busy||count+n>100} onClick={()=>changeContribution(n)}><span aria-hidden="true">+</span>{n}</button>)}</div>
   <p className="mp-contributionLimit">{count===100?"Maximum reached for this contribution.":"Up to 100 places per contribution."}</p>
   <button className="mp-primary mp-sponsorPay" type="button" disabled={!!busy||count<1||(!pool?.checkoutEnabled&&signedIn!==false)} onClick={()=>signedIn===false?signin("give"):void buy()}>{busy==="pay"?"Opening Stripe…":count===0?"Tap the heart to add $1":signedIn===false?"Sign in to sponsor · "+cash(count):"Sponsor "+count+" "+(count===1?"Muslim":"Muslims")+" · "+cash(count)}</button>
   <p className="mp-payFine">Secure payment by Stripe · No recurring charge.</p>
   {!pool?.checkoutEnabled&&pool!==null&&<p className="mp-payUnavailable" role="status">Card payments are temporarily unavailable. No payment has been taken.</p>}
   {intent==="give"&&accountGate}
  </section>
  <section ref={receiveRef} tabIndex={-1} id="receive-access" className={"mp-panel mp-receivePanel"+(intent==="receive"?" is-selected":"")} aria-label="Get sponsored">
   <span className="mp-kicker">RECEIVE ACCESS{intent==="receive"?" · SELECTED":""}</span><h2>{alreadyOwns?"Your lifetime access is confirmed.":"Your $1, covered."}</h2>
   <p>{alreadyOwns?"You do not need to pay or claim another sponsored place.":"Claim one available place for lifetime Security Access. No payment or subscription."}</p>
   <div className="mp-total mp-freeTotal"><span>With sponsorship</span><strong>$0.00</strong></div>
   <button className="mp-primary mp-claimFree" type="button" disabled={!!busy||!freeAvailable||alreadyOwns} onClick={()=>void claim()}>{busy==="claim"?"Verifying access…":alreadyOwns?"Lifetime access verified":freeAvailable?"Claim Free Lifetime Access":"No sponsored places available"}</button>
   {!alreadyOwns&&!freeAvailable&&<p className="mp-fine">Free access is available when a confirmed sponsored place is ready.</p>}
   {intent==="receive"&&accountGate}
   <Link className="mp-secondary" href={alreadyOwns?"/search":"/membership?plan=security"}>{alreadyOwns?"Continue to 1Muslim":"Pay the $1 yourself instead ↗"}</Link>
   <p className="mp-fine">One sponsored place per verified account. This pool cannot buy HudHud monthly or annual subscriptions, fund another sponsorship, or be converted into cash.</p>
  </section>
  {notice&&<p className="mp-notice" role="status">{notice}</p>}
  <section className="mp-info mp-sponsorHow"><h2>How it works</h2>
   <ol><li><span aria-hidden="true">1</span><strong>Give $1</strong><small>Fund one lifetime place.</small></li><li><span aria-hidden="true">2</span><strong>Pass it on</strong><small>One eligible Muslim claims it.</small></li><li><span aria-hidden="true">3</span><strong>Access for life</strong><small>No recurring fee.</small></li></ol>
   <p>Only confirmed payments fund the pool. Refunds or disputes reduce future availability.</p>
  </section>
 </>;
}
