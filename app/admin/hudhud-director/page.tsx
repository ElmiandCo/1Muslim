"use client";
import {useEffect,useState,type FormEvent} from "react";
import Link from "next/link";
import "./director.css";
type Mode="companion"|"director";
type Guidance={category:string;instruction:string;revision:number;updated_at:string};
type Account={mode:Mode;email:string;assignedAt:string};
type Status={mode:Mode|null;isOwner:boolean;canAccessDirector:boolean;accounts?:Account[];guidance?:Guidance[];history?:Array<{category:string;instruction:string;revision:number;changed_at:string}>;error?:string};
const kinds=["conversation","voice","presentation","learning"];
export default function HudHudDirector(){
 const [status,setStatus]=useState<Status|null>(null),[notice,setNotice]=useState("");
 const [verified,setVerified]=useState(false),[password,setPassword]=useState("");
 const [busy,setBusy]=useState(false),[email,setEmail]=useState(""),[role,setRole]=useState<Mode>("companion");
 const [category,setCategory]=useState("conversation"),[instruction,setInstruction]=useState("");
 const [preview,setPreview]=useState("");
 const load=async()=>{
  try{
   const response=await fetch("/api/admin/hudhud-director",{cache:"no-store"});
   const data=await response.json() as Status;
   if(!response.ok)throw Error(data.error||"Access unavailable");
   setStatus(data);
  }catch(error){setNotice(error instanceof Error?error.message:"Access unavailable")}
 };
 useEffect(()=>{void load();
  const draft=new URLSearchParams(window.location.search).get("draft");
  if(draft)setInstruction(draft.slice(0,900));
 },[]);
 const post=async(body:Record<string,unknown>)=>{
  setBusy(true);setNotice("");
  try{
   const response=await fetch("/api/admin/hudhud-director",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(body),credentials:"same-origin"
   });
   const data=await response.json() as {error?:string};
   if(!response.ok)throw Error(data.error||"Update failed");
   setNotice("Saved and verified.");await load();return true;
  }catch(error){setNotice(error instanceof Error?error.message:"Update failed");return false}
  finally{setBusy(false)}
 };
 const unlock=async(event:FormEvent)=>{
  event.preventDefault();setBusy(true);setNotice("");
  try{
   const response=await fetch("/api/admin/security-recheck",{
    method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({password})
   });
   const data=await response.json() as {verified?:boolean;error?:string};
   if(!response.ok||!data.verified)throw Error(data.error||"Verification failed");
   setVerified(true);setPassword("");setNotice("Account verified for ten minutes.");
  }catch(error){setVerified(false);setNotice(error instanceof Error?error.message:"Verification failed")}
  finally{setBusy(false)}
 };
 const manageRole=async(action:"assign"|"unassign")=>{
  if(!verified)return setNotice("Verify your password first.");
  if(!window.confirm(action==="assign"?"Assign "+email+" to "+role+"?":"Remove the "+role+" assignment?"))return;
  await post({action,mode:role,email});
 };
 const publish=async()=>{
  if(!verified)return setNotice("Verify your password first.");
  if(!preview||preview!==instruction.trim().replace(/\s+/g," "))return setNotice("Preview the latest wording first.");
  if(!window.confirm("Publish this instruction for all HudHud users?"))return;
  const expectedRevision=status?.guidance?.find(row=>row.category===category)?.revision||0;
  if(await post({action:"publish",category,instruction:preview,expectedRevision})){
   setPreview("");setInstruction("");
  }
 };
 const categorySelect=(value:string)=>{
  setCategory(value);
  setInstruction(status?.guidance?.find(row=>row.category===value)?.instruction||"");
  setPreview("");
 };
 return <main className="hdpRoot">
  <header className="hdpTop"><Link href="/search">← 1Muslim</Link><b>HudHud Director</b><Link href="/hudhud">My HudHud ↗</Link></header>
  <div className="hdpIntro"><small>HUDHUD · AUTHORITY AND PERSONALITY</small>
   <h1>Private HudHud<br/><em>Director controls.</em></h1>
   <p>Only the two verified owner-approved administrator accounts may open these controls. Two relationships remain separate: your private companion and your designated Director, who must verify a password before publishing.</p></div>
  {!status?<section className="hdpPanel">Checking account identity…</section>:
   <div className="hdpGrid">
    <section className="hdpPanel"><h2>🐦 Personal companion</h2>
     <p>This relationship is just yours. Its profile, memories, conversations and preferences stay account-scoped. It cannot change global behavior.</p>
     <div className="hdpCurrent">Assigned: <b>{status.accounts?.find(a=>a.mode==="companion")?.email||(status.mode==="companion"?"This signed-in account":"Not assigned")}</b></div>
     <h2>🛠️ Developer / Director</h2>
     <p>This separate account can propose and publish global conversational and visual guidance after password verification and explicit approval.</p>
     <div className="hdpCurrent">Assigned: <b>{status.accounts?.find(a=>a.mode==="director")?.email||(status.mode==="director"?"This signed-in account":"Not assigned")}</b></div>
     {status.isOwner&&<div className="hdpAssignment">
      <h3>Choose your accounts</h3>
      <label>Relationship<select value={role} onChange={e=>setRole(e.target.value as Mode)}>
       <option value="companion">Personal companion</option><option value="director">Developer / Director</option>
      </select></label>
      <label>Existing account sign-in email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Account email"/></label>
      <div className="hdpRow"><button disabled={!verified||busy||!email} onClick={()=>void manageRole("assign")}>Assign verified account</button>
       <button className="hdpAlt" disabled={!verified||busy} onClick={()=>void manageRole("unassign")}>Unassign relationship</button></div>
      <small>An account cannot hold both relationships. Assign your own existing accounts; no account is silently promoted.</small>
     </div>}
    </section>
    <section className="hdpPanel"><small>LIVE HUDHUD EXPERIENCE</small><h2>Guide HudHud's behavior</h2>
     <p>Everything you publish affects the experience across 1Muslim. Private memories, security, factual correctness and user autonomy remain protected.</p>
     {status.canAccessDirector?<form className="hdpVerify" onSubmit={e=>void unlock(e)}>
      <label>Recheck your account password<input type="password" value={password}
       onChange={e=>setPassword(e.target.value)} autoComplete="current-password" placeholder="Password"/></label>
      <button type="submit" disabled={!password||busy}>{verified?"Reverify":"Unlock changes"}</button>
      {verified&&<span>✓ Verified for 10 minutes</span>}
     </form>:<p>Only verified owner and Director accounts can use this page.</p>}
     {status.mode==="director"&&<div className="hdpEditor">
      <label>What should HudHud improve?<select value={category} onChange={e=>categorySelect(e.target.value)}>
       {kinds.map(kind=><option value={kind} key={kind}>{kind}</option>)}</select></label>
      <label>Speak to HudHud as the Director<textarea rows={6} maxLength={900} value={instruction}
       placeholder="For everyone, explain topics naturally, choose accurate imagery and remain concise."
       onChange={e=>{setInstruction(e.target.value);setPreview("")}}/></label>
      <button type="button" onClick={()=>{
       const next=instruction.trim().replace(/\s+/g," ");
       if(next.length<8||next.length>900)return setNotice("Use 8–900 characters.");
       setPreview(next);setNotice("Review your instruction before publishing.");
      }}>Preview worldwide guidance</button>
      {preview&&<div className="hdpPreview"><b>Not published yet · {category}</b><p>{preview}</p>
       <button type="button" disabled={!verified||busy} onClick={()=>void publish()}>Confirm and publish ↗</button>
      </div>}
     </div>}
     {status.canAccessDirector&&<p className="hdpNote">Only the two approved verified administrator accounts may publish global guidance after password verification.</p>}
     <h3>Published guidance</h3>
     {status.guidance?.length?status.guidance.map(item=><article className="hdpEntry" key={item.category}>
      <b>{item.category} · v{item.revision}</b><p>{item.instruction}</p>
      {status.mode==="director"&&<button className="hdpAlt" onClick={()=>categorySelect(item.category)}>Edit</button>}
     </article>):<p>No global guidance published yet.</p>}
     {status.mode==="director"&&Boolean(status.history?.length)&&<details><summary>Guidance history and rollback</summary>
      {status.history?.map((entry,index)=><article className="hdpEntry" key={index}>
       <b>{entry.category} · v{entry.revision}</b><p>{entry.instruction}</p>
       <button className="hdpAlt" onClick={()=>{setCategory(entry.category);setInstruction(entry.instruction);setPreview("")}}>Prepare previous version</button>
      </article>)}</details>}
    </section>
   </div>}
  {notice&&<p className="hdpNotice" role="status">{notice}</p>}
  <footer>Nothing spoken in a personal chat automatically becomes a global instruction. Only verified administrators can review and confirm changes.</footer>
 </main>;
}