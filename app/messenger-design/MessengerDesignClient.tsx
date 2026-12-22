"use client";
import {useEffect,useRef,useState} from "react";
import {usePathname} from "next/navigation";
import PrivateUtilityBack from "../components/PrivateUtilityBack";
const avatarFor=(name:string)=>name==="1Muslim AI"?"/assets/hudhud-logo.PNG":name==="Ummah Live"?"/icon.svg":/Amina|Najma|Yurri/.test(name)?"/assets/avatars/Default-women.png":"/assets/avatars/default-male.jpg";
function Avatar({name,fallback}:{name:string;fallback:string}){const[failed,setFailed]=useState(false);return failed?<>{fallback}</>:<img src={avatarFor(name)} alt={name} loading="lazy" onError={()=>setFailed(true)} style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:"50%"}}/>;}

import Link from "next/link";
import {createClient} from "../../utils/supabase/client";
import "./demo.css";
import MessengerAvatar from "../components/MessengerAvatar";
import "../messages/messenger-native-unified.css";
import MessengerSwipeRow from "../components/MessengerSwipeRow";
import type {InboxReveal} from "../components/MessengerSwipeRow";
import {useMessengerInboxState} from "../components/useMessengerInboxState";
import type {InboxAction} from "../components/useMessengerInboxState";
import {inboxVisibility,inboxUnread,recoveryLabel,dateMs} from "../lib/messenger-inbox-state";
const people=[["Amina","🌙","That was an amazing discussion 💚","5:24 PM",0],["Yusuf","🕌","As-salāmu ʿalaykum!","4:18 PM",2],["Najma","🌷","Voice message · 0:32","Yesterday",0],["Mo","✨","May Allah bless you for the live 🙏","7:45 PM",1],["Ummah Live","🕋","Live now · Join the discussion","Now",0]];
const chats=[["1Muslim AI","✦","🌙 As-salāmu ʿalaykum! 🎉 Group Chat and Video Calling are now here!","9:58 PM",1],["Elm Tent Study Group","🕌","Amina: New lesson available: Lesson 3 📖","9:32 PM",12],["Yurri","🌺","As-salāmu ʿalaykum brother 👋","8:21 PM",3],["Mo","✨","May Allah bless you for the live 🙏","7:45 PM",1],["Family Circle","🌇","📷 Photo","6:11 PM",5],["Amina","🌙","That was an amazing discussion 💚","5:24 PM",0],["Islamic Knowledge","📖","You: Shared a verse from Qur’an","3:18 PM",0],["Najma","🌷","🎙 Voice message · 0:32","Yesterday",0]];
type LiveThread={id:string;name:string;avatar?:string;preview:string;unread:number;time?:string;activityAt?:string;request?:boolean};
type InboxThread={key:string;id:string;kind:"direct"|"group"|"demo";name:string;avatar?:string;emoji:string;preview:string;time:string;unread:number;request:boolean;activityAt?:string};
export default function MessengerDesignDemo({liveThreads,onOpenThread,viewerId}:{liveThreads?:LiveThread[];onOpenThread?:(id:string)=>void;viewerId?:string}={}){const pathname=usePathname();const guestInbox=pathname==="/messages";const[customize,setCustomize]=useState(false),[avatarStyle,setAvatarStyle]=useState("Emerald"),[badge,setBadge]=useState("Shahada");const[dark,setDark]=useState(false),[orbPos,setOrbPos]=useState<{x:number;y:number}|null>(null);const drag=useRef<{x:number;y:number;ox:number;oy:number;moved:boolean}|null>(null);useEffect(()=>{try{setDark(localStorage.getItem("1muslim-messenger-night")==="true")}catch{}},[]);const toggleTheme=()=>setDark(v=>{try{localStorage.setItem("1muslim-messenger-night",String(!v))}catch{}return !v});const orbStart=(e:React.PointerEvent<HTMLButtonElement>)=>{drag.current={x:e.clientX,y:e.clientY,ox:orbPos?.x??0,oy:orbPos?.y??0,moved:false};e.currentTarget.setPointerCapture(e.pointerId)};const orbMove=(e:React.PointerEvent<HTMLButtonElement>)=>{if(!drag.current)return;const d=drag.current,dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.abs(dx)+Math.abs(dy)>7)d.moved=true;if(d.moved)setOrbPos({x:Math.max(-window.innerWidth+85,Math.min(window.innerWidth-85,d.ox+dx)),y:Math.max(-window.innerHeight+90,Math.min(window.innerHeight-90,d.oy+dy))})};const orbEnd=()=>{if(!drag.current)return;const moved=drag.current.moved;drag.current=null;if(!moved)toggleTheme()};const[groupSnapshot,setGroupSnapshot]=useState<{owner:string;groups:{id:string;group_name:string;group_description:string}[]}>({owner:"",groups:[]});
const groupThreads=groupSnapshot.owner===viewerId?groupSnapshot.groups:[];
const [groupLoadError,setGroupLoadError]=useState("");
useEffect(()=>{
 if(!viewerId)return;
 let alive=true,loading=false,failures=0,retry:number|undefined;
 const db=createClient();
 const load=async()=>{
  if(!alive||loading)return;
  loading=true;
  window.clearTimeout(retry);
  try{
   const {data:{user},error:authError}=await db.auth.getUser();
   if(!alive)return;
   if(authError||user?.id!==viewerId)throw new Error("Group membership unavailable");
   const {data,error}=await db.from("dm_groups").select("id,group_name,group_description").order("created_at",{ascending:false});
   if(error)throw error;
   if(!alive)return;
   failures=0;
   setGroupSnapshot({owner:viewerId,groups:data||[]});
   setGroupLoadError("");
  }catch{
   if(!alive)return;
   // Never keep an unverified membership list after a failed authorization/read.
   setGroupSnapshot({owner:viewerId,groups:[]});
   setGroupLoadError(viewerId);
   if(++failures<=3)retry=window.setTimeout(()=>void load(),500*2**(failures-1));
  }finally{loading=false}
 };
 const foreground=()=>{if(!document.hidden){failures=0;void load()}};
 setGroupLoadError("");
 void load();
 const poll=window.setInterval(()=>{if(!document.hidden)void load()},15000);
 window.addEventListener("focus",foreground);
 document.addEventListener("visibilitychange",foreground);
 return()=>{alive=false;window.clearTimeout(retry);window.clearInterval(poll);window.removeEventListener("focus",foreground);document.removeEventListener("visibilitychange",foreground)};
},[viewerId]);
const[filter,setFilter]=useState("All"),[search,setSearch]=useState(""),[active,setActive]=useState<string|null>(null),[draft,setDraft]=useState(""),[sent,setSent]=useState<Record<string,string[]>>({});const directThreads:InboxThread[]=liveThreads?liveThreads.map(t=>({key:"direct:"+t.id,id:t.id,kind:"direct",name:t.name,avatar:t.avatar,emoji:"1M",preview:t.preview,time:t.time||"",unread:t.unread,request:Boolean(t.request),activityAt:t.activityAt})):chats.map((c,i)=>({key:"demo:"+i,id:"",kind:"demo",name:String(c[0]),emoji:String(c[1]),preview:String(c[2]),time:String(c[3]),unread:Number(c[4]),request:false}));
const inbox=useMessengerInboxState(viewerId);
const[revealed,setRevealed]=useState<{key:string;side:InboxReveal}|null>(null);
const[groupActivity,setGroupActivity]=useState<{owner:string;rows:Record<string,{activityAt?:string;unread:number}>;error:boolean}>({owner:"",rows:{},error:false});
useEffect(()=>{
 if(!inbox.enabled||!viewerId)return;
 let alive=true,loading=false;
 const load=async()=>{
  if(loading)return;loading=true;
  try{
   const db=createClient();const {data:{user},error:authError}=await db.auth.getUser();
   if(authError||user?.id!==viewerId)throw new Error("Sign in again");
   const {data,error}=await db.rpc("messenger_my_group_activity");
   if(error)throw error;
   if(!alive)return;
   const next:Record<string,{activityAt?:string;unread:number}>={};
   for(const m of (data??[]) as {group_id:string;activity_at:string|null;unread_count:number|string}[]){
    next[m.group_id]={activityAt:m.activity_at??undefined,unread:Math.max(0,Number(m.unread_count)||0)};
   }
   setGroupActivity({owner:viewerId,rows:next,error:false});
  }catch{if(alive)setGroupActivity({owner:viewerId,rows:{},error:true})}
  finally{loading=false}
 };
 void load();const timer=window.setInterval(()=>{if(!document.hidden)void load()},15000);
 window.addEventListener("focus",load);
 return()=>{alive=false;window.clearInterval(timer);window.removeEventListener("focus",load)};
},[inbox.enabled,viewerId]);
const ownedGroupActivity=groupActivity.owner===viewerId?groupActivity.rows:{};

const groupRows:InboxThread[]=liveThreads?groupThreads.map(g=>({key:"group:"+g.id,id:g.id,kind:"group",name:g.group_name,emoji:"◎",preview:g.group_description||"Private group",time:"",unread:ownedGroupActivity[g.id]?.unread??0,request:false,activityAt:ownedGroupActivity[g.id]?.activityAt})):[];
const source=[...directThreads,...groupRows];
const cleanPreview=(value:unknown)=>String(value??"").replace(/\\\\n|\\n/g," ").replace(/\\s+/g," ").trim();
const visibility=(row:InboxThread)=>inboxVisibility(inbox.rows[row.key],row.activityAt,inbox.now);
const unreadFor=(row:InboxThread)=>inboxUnread(inbox.rows[row.key],row.activityAt,row.unread,visibility(row).cutoff);
const ordinary=source.filter(row=>!inbox.enabled||inbox.ready&&visibility(row).visible).sort((a,b)=>Number(Boolean(inbox.rows[b.key]?.pinned))-Number(Boolean(inbox.rows[a.key]?.pinned)));
const recentlyDeleted=inbox.enabled&&inbox.ready?source.filter(row=>visibility(row).recovering):[];
const list=(filter==="Deleted"?recentlyDeleted:ordinary).filter(row=>(filter!=="Requests"||row.request)&&(filter!=="Unread"||unreadFor(row))&&(filter!=="Groups"||row.kind==="group"||(row.kind==="demo"&&/Group|Circle|Knowledge/.test(row.name)))&&(row.name+" "+(visibility(row).cutoff?"":row.preview)).toLowerCase().includes(search.toLowerCase()));
const openRow=async(row:InboxThread)=>{
 if(inbox.enabled&&row.kind!=="demo"){
   if(!inbox.ready||!visibility(row).visible||inbox.busy)return;
   if(!await inbox.act(row.kind,row.id,"mark_read"))return;
 }
 if(row.kind==="group")window.location.assign("/messages/groups?group="+encodeURIComponent(row.id));
 else if(row.kind==="direct"&&onOpenThread)onOpenThread(row.id);else setActive(row.name);
};
const runAction=async(row:InboxThread,action:InboxAction)=>{
 if(row.kind==="demo")return;
 if(action==="delete"&&!window.confirm("Move this conversation to Recently Deleted for 24 hours?"))return;
 if(action==="delete_forever"&&!window.confirm("Permanently remove this conversation history from your inbox? Other participants keep their messages."))return;
 setRevealed(null);await inbox.act(row.kind,row.id,action);
};
return <div className={"mmDemo hudhudUnifiedMessenger "+(dark?"night":"day")}><div className="mmPage">{customize?<section className="mmChat" aria-label="Guest profile customization"><button className="mmBack" onClick={()=>setCustomize(false)}>‹ Back to Messenger</button><h2>Customize your profile</h2><p>Try avatars and badges before joining. Changes are only a preview.</p><strong>Avatar style</strong><div className="mmFilters">{["Emerald","Gold","Water","Silver"].map(a=><button key={a} className={avatarStyle===a?"selected":""} onClick={()=>setAvatarStyle(a)}>{a}</button>)}</div><span className="mmPortrait" style={{width:100,height:100,flexBasis:100}}><Avatar name="Amina" fallback="1M"/></span><p>Selected avatar: {avatarStyle}</p><strong>Badge</strong><div className="mmFilters">{["Shahada","Qur’an","Arabic Letters","Silver Tier"].map(b=><button key={b} className={badge===b?"selected":""} onClick={()=>setBadge(b)}>{b}</button>)}</div><p>Selected badge: {badge}</p><Link href="/auth?next=%2Fmessages" className="mmGuestAction">Save profile · Sign in →</Link></section>:active?<section className="mmChat"><button className="mmBack" onClick={()=>setActive(null)}>‹ All messages</button><div className="mmChatPerson"><span className="mmPortrait"><Avatar name={active} fallback="1M"/></span><strong>{active}</strong><small>Private conversation</small></div>{(sent[active]||[]).map((m,i)=><div key={i} className="mmBubble mine">{m}</div>)}<form className="mmComposer" onSubmit={e=>{e.preventDefault();if(draft.trim()){window.location.assign("/auth?next=%2Fmessages")}}}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Message..."/><button>➤</button></form></section>:<><header className="mmEditorialHeader">{guestInbox&&<PrivateUtilityBack/>}<div><span>1MUSLIM · PRIVATE MESSAGES</span><h1>Messaging</h1></div><button type="button" className="mmComposeAction" aria-label="Compose a new message" onClick={()=>window.location.assign("/messages/new?mode=message")}>✎</button></header><div className="mmSearch"><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search messages"/><button aria-label="Filter options">☷</button></div><div className="mmMagazineLabel"><span>RECENT CONNECTIONS</span><span>YOUR NETWORK</span></div><div className="mmStories"><button className="mmStory" onClick={()=>window.location.assign("/messages/new?mode=message")}><span className="mmPortrait mmCreate">＋</span><small>New Chat</small></button>{(liveThreads?ordinary.filter(t=>t.kind==="direct").slice(0,7).map(t=>[t.name,"1M",t.id,t.avatar||""]):people).map(([name,emoji,id,avatar],index)=><button className="mmStory" key={liveThreads?String(id):"demo:"+index} onClick={()=>{if(liveThreads){const row=ordinary.find(t=>t.kind==="direct"&&t.id===String(id));if(row)void openRow(row)}else setActive(String(name))}}><MessengerAvatar className="mmPortrait" name={String(name)} src={avatar?String(avatar):liveThreads?null:avatarFor(String(name))}/><small>{name}</small></button>)}</div><div className="mmMagazineLabel mmInboxLabel"><span>Inbox</span><span>{list.length} conversations</span></div><div className="mmFilters mmInboxFilters" role="group" aria-label="Filter conversations">{(inbox.enabled?["All","Unread","Groups","Requests","Deleted"]:["All","Unread","Groups","Requests"]).map(f=><button key={f} type="button" aria-pressed={filter===f} className={filter===f?"selected":""} onClick={()=>{setFilter(f);setRevealed(null)}}>{f}</button>)}</div><div className="mmThreads">{viewerId&&groupLoadError===viewerId&&<p role="status">Group conversations are temporarily unavailable. Retrying when connected.</p>}{inbox.enabled&&groupActivity.owner===viewerId&&groupActivity.error&&<p role="status">Group activity is temporarily unavailable. Refresh to retry.</p>}{inbox.error&&<div className="mmInboxStateError" role="alert">{inbox.error} <button type="button" disabled={inbox.busy} onClick={()=>void inbox.refresh()}>Retry</button></div>}{inbox.enabled&&!inbox.ready&&!inbox.error&&<p role="status">Loading conversation settings…</p>}{inbox.ready&&list.length===0&&<p className="mmInboxEmpty" role="status">{filter==="Requests"?"No incoming message requests":filter==="Unread"?"You’re all caught up":filter==="Deleted"?"No recently deleted conversations":"No conversations found"}</p>}{list.map(row=>{
 const state=inbox.rows[row.key], view=visibility(row), unread=unreadFor(row);
 const portrait=<MessengerAvatar className="mmPortrait" name={row.name} src={row.avatar|| (row.kind==="demo"?avatarFor(row.name):null)}/>;
 if(filter==="Deleted")return <div key={row.key} className="mmRecentlyDeletedRow">{portrait}<div className="mmRowText"><strong>{row.name}</strong><small>{recoveryLabel(state?.recover_until,inbox.now)}</small></div><div className="mmRecoveryActions"><button type="button" disabled={inbox.busy} onClick={()=>void runAction(row,"restore")}>Restore</button><button type="button" disabled={inbox.busy} onClick={()=>void runAction(row,"delete_forever")}>Delete forever</button></div></div>;
 const rowButton=<button key={row.key} className={"mmRow"+(unread?" mmRowUnread":"")} onClick={()=>void openRow(row)}>{portrait}<span className="mmRowText"><strong>{row.name}{state?.pinned&&<span className="mmInboxPin" aria-label="Pinned"> ⌖</span>}{state?.muted&&<span className="mmInboxMute" aria-label="Muted"> ◌</span>}</strong><small>{cleanPreview(row.preview)}</small></span><span className="mmRowEnd"><time>{row.time}</time>{unread?<b aria-label="Unread messages">{view.cutoff||state?.manual_unread?"•":row.unread}</b>:<span>›</span>}</span></button>;
 return inbox.enabled&&row.kind!=="demo"?<MessengerSwipeRow key={row.key} name={row.name} open={revealed?.key===row.key?revealed.side:null} onOpenChange={side=>setRevealed(side?{key:row.key,side}:null)} onAction={action=>void runAction(row,action)} pinned={Boolean(state?.pinned)} unread={unread} muted={Boolean(state?.muted)} busy={inbox.busy}>{rowButton}</MessengerSwipeRow>:rowButton;
})}</div>{filter==="Groups"&&<Link href="/messages/new?mode=group" className="mmGuestAction">＋ Create a group</Link>}</>}</div></div>}
