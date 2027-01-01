"use client";
import {useEffect,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {profileVerificationChecklist,type ProfileVerificationItem} from "../lib/profile-verification-checklist";

type Snapshot={owner:string;status:"loading"|"unavailable"|"ready";items:ProfileVerificationItem[]};
export default function ProfileVerificationChecklist({ownerId,onEditIdentity}:{ownerId:string;onEditIdentity:()=>void}){
 const [state,setState]=useState<Snapshot>({owner:ownerId,status:"loading",items:[]});
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
  const db=createClient();let active=true,revision=0,authorized=true;
  const unavailable=()=>setState({owner:ownerId,status:"unavailable",items:[]});
  const load=async()=>{
   if(!authorized)return;
   const ticket=++revision;
   setState({owner:ownerId,status:"loading",items:[]});
   try{
    const {data:{user},error}=await db.auth.getUser();
    if(!active||ticket!==revision)return;
    if(error||user?.id!==ownerId){unavailable();return;}
    const {data:profile,error:profileError}=await db.from("profiles").select("display_name,username,bio,shahada_verified_at").eq("id",ownerId).maybeSingle();
    if(!active||ticket!==revision)return;
    if(profileError||!profile){unavailable();return;}
    setState({owner:ownerId,status:"ready",items:profileVerificationChecklist(profile,user)});
   }catch{if(active&&ticket===revision)unavailable();}
  };
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(event!=="INITIAL_SESSION"&&session?.user.id!==ownerId){authorized=false;revision++;if(active)unavailable();}
  });
  const reload=()=>void load();
  reload();
  window.addEventListener("1muslim:profile-saved",reload);
  window.addEventListener("focus",reload);
  return()=>{active=false;revision++;subscription.unsubscribe();window.removeEventListener("1muslim:profile-saved",reload);window.removeEventListener("focus",reload)};
 },[ownerId,refresh]);
 const snapshot=state.owner===ownerId?state:null;
 const ready=snapshot?.status==="ready";
 const items=ready?snapshot.items:[];
 const completed=items.filter(item=>item.complete).length;
 return <section className="memberChecklist" aria-label="Your private verification checklist">
  <div className="checkHead"><div><span className="eyebrow">YOUR ACCOUNT · PRIVATE</span><h2>Complete your profile</h2></div>{ready&&<strong aria-label={completed+" of "+items.length+" completed"}>{completed}/{items.length}</strong>}</div>
  <p>Review your saved profile and account checks. Completing these steps does not verify legal identity or a business, and does not grant a new public badge.</p>
  {!snapshot||snapshot.status==="loading"?<p role="status">Checking your saved details…</p>:!ready?<div role="status"><p>We couldn’t check your profile right now. No verification status is assumed.</p><button type="button" onClick={()=>setRefresh(n=>n+1)}>Try again</button></div>:<>
   <progress value={completed} max={items.length} aria-label="Profile checklist progress"/>
   <ul>{items.map(item=><li key={item.id}><span className="mark" aria-hidden="true">{item.complete?"✓":"○"}</span><span>{item.label}</span><strong>{item.complete?"Complete":"Needed"}</strong></li>)}</ul>
   {items.some(item=>!item.complete&&(item.id==="name"||item.id==="handle"||item.id==="bio"))&&<button type="button" onClick={onEditIdentity}>Edit your profile →</button>}
   {items.some(item=>item.id==="contact"&&!item.complete)&&<p>Use your account’s email or phone confirmation flow to finish the contact check.</p>}
   {items.some(item=>item.id==="shahada"&&!item.complete)&&<p>Complete your declaration in the existing private Shahada section below.</p>}
   <a href="/features/hudhud-ai" style={{color:"#176744",fontWeight:700,padding:"10px 0"}}>{items.some(item=>item.id==="hudhud-training"&&!item.complete)?"Start or resume HudHud training →":"Review HudHud training →"}</a>
  </>}
  <p className="checkNote">Billing and payment methods are optional and are not verification requirements.</p>
  <style jsx>{`.memberChecklist{border:1px solid #dce8e0;background:linear-gradient(145deg,#fff,#f5faf7);color:#18392d;border-radius:22px;padding:19px;margin:0 0 18px;display:grid;gap:11px;box-shadow:0 8px 22px #173b2510}.checkHead{display:flex;align-items:center;justify-content:space-between;gap:12px}.checkHead h2{font-size:21px;line-height:1.2;margin:5px 0}.checkHead>strong{padding:8px 12px;background:#deefe5;border-radius:999px;white-space:nowrap}.memberChecklist p{font-size:13px;line-height:1.55;color:#426557;margin:0}.memberChecklist progress{width:100%;height:10px;accent-color:#176744}.memberChecklist ul{list-style:none;margin:0;padding:0;display:grid;gap:3px}.memberChecklist li{display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:8px;min-height:41px;border-bottom:1px solid #e1ebe5;font-size:13px}.memberChecklist li strong{font-size:11px;color:#355b4a}.mark{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#e2f0e8;color:#176744;font-weight:800}.memberChecklist button{border:0;border-radius:14px;background:#176744;color:#fff;font:inherit;font-weight:700;min-height:44px;padding:10px 14px;cursor:pointer;text-align:left}.memberChecklist .checkNote{border-top:1px solid #e0eae4;padding-top:10px;font-size:12px}`}</style>
 </section>;
}
