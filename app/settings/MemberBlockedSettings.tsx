"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {announceMemberBlockChange,memberBlockCapability,MEMBER_BLOCK_CHANGED} from "../lib/member-blocking";
import {validMemberId} from "../lib/member-profile-view";
type Blocked={id:string;name:string;at:string};
type List={owner:string;global:boolean;rows:Blocked[];more:boolean;offset:number};
const PAGE=100;
export default function MemberBlockedSettings(){
 const [list,setList]=useState<List|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState<string|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const generation=useRef(0),alive=useRef(false),listRef=useRef<List|null>(null);
 const load=useCallback(async(more=false)=>{
  const ticket=++generation.current;setLoading(true);setError("");
  if(!more){setList(null);listRef.current=null}
  try{
   const db=createClient(),{data:{user},error:authError}=await db.auth.getUser();
   if(authError||!user)throw Error("Sign in to manage your blocked members.");
   const global=await memberBlockCapability(db);
   const previous=more&&listRef.current?.owner===user.id&&listRef.current.global===global?listRef.current:null;
   const offset=previous?.offset??0;
   let rows:Blocked[]=[];
   if(global){
    const {data,error}=await db.rpc("member_blocked_list").range(offset,offset+PAGE-1);if(error)throw Error("Blocked members are unavailable.");
    rows=(Array.isArray(data)?data:[]).flatMap((r:unknown)=>{if(!r||typeof r!=="object")return [];const v=r as Record<string,unknown>;return validMemberId(v.blocked_id)?[{id:v.blocked_id,name:typeof v.display_name==="string"&&v.display_name.trim()?v.display_name.slice(0,100):"1Muslim member",at:typeof v.blocked_at==="string"?v.blocked_at:""}]:[]});
   }else{
    const {data,error}=await db.from("dm_blocks").select("blocked_id,created_at").eq("blocker_id",user.id).order("created_at",{ascending:false}).order("blocked_id",{ascending:true}).range(offset,offset+PAGE-1);
    if(error)throw Error("Blocked members are unavailable.");
    const owned=(data||[]).filter(r=>validMemberId(r.blocked_id));
    const ids=owned.map(r=>r.blocked_id);
    const {data:profiles}=ids.length?await db.from("profiles").select("id,display_name").in("id",ids):{data:[]};
    const names=new Map((profiles||[]).map(r=>[r.id,String(r.display_name||"1Muslim member")]));
    rows=owned.map(r=>({id:r.blocked_id,name:names.get(r.blocked_id)||"1Muslim member",at:r.created_at||""}));
   }
   const {data:{user:verified},error:verifyError}=await db.auth.getUser();
   if(verifyError||verified?.id!==user.id)throw Error("Account changed. Sign in again.");
   if(!alive.current||ticket!==generation.current)return;
   const byId=new Map((previous?.rows||[]).map(r=>[r.id,r]));rows.forEach(r=>byId.set(r.id,r));
   const result={owner:user.id,global,rows:[...byId.values()],more:rows.length===PAGE,offset:offset+PAGE};listRef.current=result;setList(result);
  }catch(e){if(alive.current&&ticket===generation.current){setError(e instanceof Error?e.message:"Blocked members are unavailable.");if(!more){setList(null);listRef.current=null}}}
  finally{if(alive.current&&ticket===generation.current)setLoading(false)}
 },[]);
 useEffect(()=>{
  alive.current=true;void load();
  const refresh=()=>{void load()};
  const db=createClient();let timer:ReturnType<typeof setTimeout>|null=null;
  const {data:{subscription}}=db.auth.onAuthStateChange(event=>{if(event!=="SIGNED_OUT"&&event!=="SIGNED_IN"&&event!=="USER_UPDATED")return;generation.current++;listRef.current=null;setList(null);setNotice("");if(timer)clearTimeout(timer);timer=setTimeout(refresh,0)});
  window.addEventListener("focus",refresh);window.addEventListener(MEMBER_BLOCK_CHANGED,refresh);
  return()=>{alive.current=false;generation.current++;subscription.unsubscribe();if(timer)clearTimeout(timer);window.removeEventListener("focus",refresh);window.removeEventListener(MEMBER_BLOCK_CHANGED,refresh)};
 },[load]);
 const unblock=async(row:Blocked)=>{
  const shown=listRef.current;if(!shown||busy||!window.confirm("Unblock "+row.name+"? Previous follows will not be restored automatically."))return;
  setBusy(row.id);setError("");setNotice("");
  try{const db=createClient();const {data:{user},error:authError}=await db.auth.getUser();if(authError||user?.id!==shown.owner||!validMemberId(row.id))throw Error("Account changed. Sign in again.");
   const {error}=await db.from("dm_blocks").delete().eq("blocker_id",user.id).eq("blocked_id",row.id);if(error)throw Error("Could not unblock member.");
   if(!alive.current||listRef.current?.owner!==user.id)return;
   setNotice("Block removed. You can follow again if the other member has not blocked you.");
   announceMemberBlockChange({ownerId:user.id,memberId:row.id,blocked:false});
  }catch(e){if(alive.current)setError(e instanceof Error?e.message:"Could not unblock member.")}
  finally{if(alive.current)setBusy(null)}
 };
 return <div className="memberBlockedSettings" aria-label="Blocked members">
  <header><small>PRIVACY · MEMBER SAFETY</small><h2>Blocked members</h2><p>{list?.global?"Manage your private member blocks across signed-in profiles, Messenger, 1PuLsE and Ummah.":"Manage blocks on your account. Platform-wide blocking requires the reviewed database update."} No block notification is sent.</p></header>
  {loading&&!list?<p role="status">Loading blocked members…</p>:list&&!list.rows.length?<p role="status">No blocked members.</p>:null}
  {list&&list.rows.length>0&&<ul>{list.rows.map(row=><li key={row.id}><div><strong>{row.name}</strong>{row.at&&<small>Blocked {new Date(row.at).toLocaleDateString()}</small>}</div><button type="button" disabled={busy!==null||loading} onClick={()=>void unblock(row)}>{busy===row.id?"Removing…":"Unblock"}</button></li>)}</ul>}
  {list?.more&&<button type="button" disabled={loading||busy!==null} onClick={()=>void load(true)}>{loading?"Loading…":"Load more"}</button>}
  {error&&<p role="alert">{error} <button type="button" onClick={()=>void load()}>Retry</button></p>}{notice&&<p role="status">{notice}</p>}
  <style jsx>{`.memberBlockedSettings{width:100%;min-width:0;color:inherit}.memberBlockedSettings header small{font-size:10px;font-weight:800;letter-spacing:.1em;opacity:.8}.memberBlockedSettings h2{margin:6px 0;font-size:19px}.memberBlockedSettings p{line-height:1.55;font-size:13px;margin:8px 0;opacity:.88}.memberBlockedSettings ul{margin:14px 0 0;padding:0;list-style:none}.memberBlockedSettings li{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid color-mix(in srgb,currentColor 18%,transparent);padding:13px 0}.memberBlockedSettings li>div{display:grid;gap:4px;min-width:0;overflow-wrap:anywhere}.memberBlockedSettings li small{font-size:11px;opacity:.75}.memberBlockedSettings button{min-height:44px;padding:8px 14px;border:1px solid currentColor;border-radius:12px;background:transparent;color:inherit;font:inherit;font-size:13px;font-weight:700;cursor:pointer}.memberBlockedSettings button:disabled{opacity:.55;cursor:wait}.memberBlockedSettings button:focus-visible{outline:2px solid currentColor;outline-offset:3px}`}</style>
 </div>;
}
