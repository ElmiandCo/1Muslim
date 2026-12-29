"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import {createClient} from "../../utils/supabase/client";

type GenderChoice=""|"male"|"female";
function validDateOfBirth(value:string){
 if(value==="")return true; // A member may remove an optional birthday.
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+"T00:00:00.000Z");
 return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value
  &&value>="1900-01-01"&&value<=new Date().toISOString().slice(0,10);
}

/** Account-owned details; never write a birthday to public profiles or raw card data to our DB. */
export default function MemberPersonalBillingSettings(){
 const [loading,setLoading]=useState(true);
 const [birthDate,setBirthDate]=useState("");
 const [gender,setGender]=useState<GenderChoice>("");
 const [savingBirth,setSavingBirth]=useState(false);
 const [savingGender,setSavingGender]=useState(false);
 const [billingBusy,setBillingBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [billingMessage,setBillingMessage]=useState("");

 useEffect(()=>{
  let active=true;
  void (async()=>{
   try{
    const db=createClient();
    const {data:{user},error}=await db.auth.getUser();
    if(error||!user||user.is_anonymous)throw Error("Sign in to edit your account.");
    const {data:profile,error:profileError}=await db.from("profiles").select("gender").eq("id",user.id).maybeSingle();
    if(profileError)throw Error("Your profile is temporarily unavailable.");
    if(!active)return;
    const saved=user.user_metadata?.date_of_birth;
    setBirthDate(typeof saved==="string"&&validDateOfBirth(saved)?saved:"");
    setGender(profile?.gender==="male"||profile?.gender==="female"?profile.gender:"");
   }catch(error){if(active)setMessage(error instanceof Error?error.message:"Account settings unavailable");}
   finally{if(active)setLoading(false);}
  })();
  return()=>{active=false};
 },[]);

 const saveBirthDate=async()=>{
  if(!validDateOfBirth(birthDate)){setMessage("Enter a valid date of birth, or clear it.");return;}
  setSavingBirth(true);setMessage("");
  try{
   const db=createClient();
   const {data:{user},error}=await db.auth.getUser();
   if(error||!user||user.is_anonymous)throw Error("Sign in again to save.");
   const {error:saveError}=await db.auth.updateUser({data:{date_of_birth:birthDate||null}});
   if(saveError)throw Error("Date of birth could not be saved.");
   setMessage(birthDate?"Date of birth saved privately.":"Date of birth cleared.");
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to save your date of birth");}
  finally{setSavingBirth(false);}
 };

 const saveGender=async()=>{
  setSavingGender(true);setMessage("");
  try{
   const db=createClient();
   const {data:{user},error}=await db.auth.getUser();
   if(error||!user||user.is_anonymous)throw Error("Sign in again to save.");
   // This existing member-owned field can be changed again at any time.
   const {error:saveError}=await db.from("profiles").update({gender:gender||null}).eq("id",user.id);
   if(saveError)throw Error("Gender could not be updated. Please try again.");
   window.dispatchEvent(new Event("1muslim:profile-updated"));
   window.dispatchEvent(new Event("1muslim-settings-updated"));
   setMessage("Gender preference saved. You can change it again whenever you wish.");
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to save your gender preference");}
  finally{setSavingGender(false);}
 };

 const manageBilling=async()=>{
  setBillingBusy(true);setBillingMessage("");
  try{
   const response=await fetch("/api/stripe/portal",{
    method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"}
   });
   const data=await response.json() as {url?:string;error?:string};
   if(response.status===404){
    setBillingMessage("No billing account yet. Choose a membership to set up secure card management.");
    return;
   }
   if(!response.ok)throw Error(data.error||"Billing is temporarily unavailable.");
   if(!data.url)throw Error("Secure billing link unavailable.");
   const url=new URL(data.url);
   if(url.protocol!=="https:"||!/(^|\.)stripe\.com$/.test(url.hostname))
    throw Error("Unrecognized billing destination.");
   window.location.assign(url.toString());
  }catch(error){setBillingMessage(error instanceof Error?error.message:"Could not open billing");}
  finally{setBillingBusy(false);}
 };

 const cardStyle={display:"grid",gap:12,marginTop:14} as const;
 const sectionStyle={display:"block",marginTop:14,border:"1px solid var(--line)",background:"var(--panel2)",borderRadius:20,padding:20} as const;
 const copyStyle={display:"flex",gap:15,alignItems:"flex-start"} as const;
 const iconStyle={width:42,height:42,border:"1px solid var(--line)",borderRadius:13,display:"grid",placeItems:"center",background:"var(--panel)",fontSize:18} as const;
 return <>
  <section id="personal-account-information" className="settingsCard" style={sectionStyle} data-no-tap-shimmer>
   <div className="settingCopy" style={copyStyle}><span className="settingIcon" style={iconStyle}>◉</span>
    <div><span className="eyebrow">ACCOUNT · PERSONAL INFORMATION</span>
     <h2>Personal details</h2>
     <p>Your birthday stays in your private account authentication data. Your gender preference may be changed at any time.</p>
    </div>
   </div>
   <div style={{display:"grid",gap:14,marginTop:16,maxWidth:480}}>
    <div style={cardStyle}>
     <label htmlFor="member-birth-date">Date of birth (optional)</label>
     <input id="member-birth-date" type="date" min="1900-01-01" max={new Date().toISOString().slice(0,10)}
      value={birthDate} disabled={loading||savingBirth} onChange={event=>setBirthDate(event.target.value)}
      style={{padding:12,borderRadius:12,border:"1px solid var(--line)",background:"var(--panel)",color:"inherit"}}/>
     <button type="button" onClick={()=>void saveBirthDate()} disabled={loading||savingBirth}
      style={{padding:"11px 16px",borderRadius:999,alignSelf:"start"}}>
      {savingBirth?"Saving…":"Save date of birth"}
     </button>
    </div>
    <div style={cardStyle}>
     <label htmlFor="member-gender">Gender</label>
     <select id="member-gender" value={gender} disabled={loading||savingGender}
      onChange={event=>setGender(event.target.value as GenderChoice)}
      style={{padding:12,borderRadius:12,border:"1px solid var(--line)",background:"var(--panel)",color:"inherit"}}>
      <option value="">Prefer not to say</option><option value="male">Male</option><option value="female">Female</option>
     </select>
     <button type="button" onClick={()=>void saveGender()} disabled={loading||savingGender}
      style={{padding:"11px 16px",borderRadius:999,alignSelf:"start"}}>
      {savingGender?"Saving…":"Update gender"}
     </button>
    </div>
   </div>
   {message&&<p role="status" style={{marginTop:10}}>{message}</p>}
  </section>
  <section id="account-billing" className="settingsCard" style={sectionStyle} data-no-tap-shimmer>
   <div className="settingCopy" style={copyStyle}><span className="settingIcon" style={iconStyle}>▣</span>
    <div><span className="eyebrow">ACCOUNT · BILLING</span>
     <h2>Payment methods & billing</h2>
     <p>Manage saved cards, add another card and select your primary payment method through Stripe's secure customer portal. 1Muslim never collects card numbers or CVCs on this page.</p>
    </div>
   </div>
   <div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"center",marginTop:16}}>
    <button type="button" disabled={billingBusy} onClick={()=>void manageBilling()}
     style={{padding:"12px 18px",borderRadius:999}}>
     {billingBusy?"Opening billing…":"Manage cards & primary card →"}
    </button>
    <Link href="/membership">Membership & plans →</Link>
   </div>
   {billingMessage&&<p role="status" style={{marginTop:12}}>{billingMessage}</p>}
  </section>
 </>;
}
