"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import Link from "next/link";
import styles from "./home-messenger.module.css";
import {messengerAvatarUrl} from "../lib/messenger-avatar";
import {INBOX_STATE_ENABLED,useMessengerInboxState} from "./useMessengerInboxState";
import {dateMs,inboxKey,inboxVisibility,inboxUnread} from "../lib/messenger-inbox-state";
import {homePhotoLink,homePhotoUrl,homePhotoNeedsRenewal,type HomePhotoLink} from "../lib/home-messenger-photo-link";
type Participant={conversation_id:string;user_id:string};
type Msg={id:string;conversation_id:string;sender_id:string;body:string;created_at:string;attachment_path:string|null;attachment_type:string|null};
type Profile={id:string;display_name:string|null;username:string|null;gender?:string|null;avatar_gender?:string|null;avatar_config?:Record<string,unknown>|null;avatar_url?:string|null};
// Query only the same authorized profile IDs; optional columns cannot erase
// the identity or a separately readable stored photo.
async function enrichHomeAvatarProfiles(db:ReturnType<typeof createClient>,rows:Profile[]){
 const ids=rows.map(p=>p.id);
 if(!ids.length)return rows;
 const combined=await db.from("profiles").select("id,gender,avatar_gender,avatar_config,avatar_url").in("id",ids);
 const pieces=combined.error?await Promise.all([
  db.from("profiles").select("id,avatar_config").in("id",ids),
  db.from("profiles").select("id,avatar_url").in("id",ids),
  db.from("profiles").select("id,gender,avatar_gender").in("id",ids)
 ]):[combined];
 const extras=new Map<string,Partial<Profile>>();
 for(const piece of pieces)if(!piece.error)for(const row of piece.data??[]){
  const value=row as Partial<Profile>&{id:string};
  extras.set(value.id,{...extras.get(value.id),...value});
 }
 return rows.map(p=>({...p,...extras.get(p.id)}));
}
export default function HomeMessagesChooser(){
 const db=useMemo(()=>createClient(),[]);
 const [uid,setUid]=useState<string|null>(null);
 useEffect(()=>{let active=true,changed=false;
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>{changed=true;if(active)setUid(session?.user.id??null)});
  void db.auth.getUser().then(({data})=>{if(active&&!changed)setUid(data.user?.id??null)});
  return()=>{active=false;subscription.unsubscribe()}
 },[db]);
 // Remount on identity changes: cached messages, media and previews never cross accounts.
 return <HomeMessagesForViewer key={uid??"guest"} uid={uid}/>;
}
function HomeMessagesForViewer({uid}:{uid:string|null}){
 const db=useMemo(()=>createClient(),[]);
 const [threads,setThreads]=useState<Participant[]>([]);
 const [profiles,setProfiles]=useState<Record<string,Profile>>({});
 const [messages,setMessages]=useState<Msg[]>([]);
 const [selected,setSelected]=useState<string|null>(null);
 const [filter,setFilter]=useState<"all"|"unread"|"groups">("all");
 const [search,setSearch]=useState("");
 const [draft,setDraft]=useState("");
 const [busy,setBusy]=useState(false);
 const photoInput=useRef<HTMLInputElement>(null);
 const [photoUrls,setPhotoUrls]=useState<Record<string,HomePhotoLink>>({});
 const [error,setError]=useState("");
 const [newChat,setNewChat]=useState(false);
 const [candidates,setCandidates]=useState<Profile[]>([]);
 const [peopleLoading,setPeopleLoading]=useState(false);
 const [unread,setUnread]=useState<Record<string,number>>({});
 const [previews,setPreviews]=useState<Record<string,string>>({});
 const [lastActivity,setLastActivity]=useState<Record<string,string>>({});
 const [mobileThread,setMobileThread]=useState(false);
 const inbox=useMessengerInboxState(uid??undefined);
 const threadView=(id:string)=>inboxVisibility(inbox.rows[inboxKey("direct",id)],lastActivity[id],inbox.now);
 const threadAllowed=(id:string)=>!INBOX_STATE_ENABLED||inbox.ready&&threadView(id).visible;
 const selectedAllowed=Boolean(selected&&threadAllowed(selected));
 const historyCutoff=selected&&INBOX_STATE_ENABLED?threadView(selected).cutoff:0;
 const access=useRef({selected,selectedAllowed,historyCutoff});
 access.current={selected,selectedAllowed,historyCutoff};
 const visibleMessages=useMemo(()=>selectedAllowed?messages.filter(m=>m.conversation_id===selected&&(!historyCutoff||dateMs(m.created_at)>historyCutoff)):[],[messages,selected,selectedAllowed,historyCutoff]);
 useEffect(()=>{setMessages([]);setPhotoUrls({})},[selected,selectedAllowed,historyCutoff]);
 useEffect(()=>{if(INBOX_STATE_ENABLED&&inbox.ready&&selected&&!selectedAllowed){setSelected(null);setMobileThread(false)}},[inbox.ready,selected,selectedAllowed]);
 const loadThreads=useCallback(async()=>{if(!uid)return;
  const {data,error:err}=await db.from("dm_participants").select("conversation_id,user_id").order("joined_at",{ascending:false});
  if(err){setError(err.message);return}
  const rows=(data||[]) as Participant[];const own=new Set(rows.filter(x=>x.user_id===uid).map(x=>x.conversation_id));
  const peers=rows.filter(x=>own.has(x.conversation_id)&&x.user_id!==uid);
  setThreads(peers);
  const ids=[...new Set(peers.map(x=>x.user_id))];
  if(ids.length){
   const {data:p,error:profileError}=await db.from("profiles").select("id,display_name,username,gender,avatar_gender,avatar_config,avatar_url").in("id",ids);
   if(profileError){
    const basic=await db.from("profiles").select("id,display_name,username").in("id",ids);
    if(basic.error)setError("Unable to load member profiles: "+basic.error.message);
    else{const rows=await enrichHomeAvatarProfiles(db,(basic.data??[]) as Profile[]);setProfiles(Object.fromEntries(rows.map(x=>[x.id,x])))}
   }else setProfiles(Object.fromEntries(((p||[]) as Profile[]).map(x=>[x.id,x])));
  }
  if(own.size){const {data:reads}=await db.from("dm_participants").select("conversation_id,last_read_at").eq("user_id",uid).in("conversation_id",[...own]);
   const {data:recent}=await db.from("dm_messages").select("conversation_id,sender_id,created_at,body").in("conversation_id",[...own]).order("created_at",{ascending:false}).limit(500);
   const last=new Map((reads||[]).map(x=>[x.conversation_id,x.last_read_at]));const counts:Record<string,number>={};
   for(const m of recent||[]){if(m.sender_id!==uid&&(!last.get(m.conversation_id)||new Date(m.created_at)>new Date(last.get(m.conversation_id)!)))counts[m.conversation_id]=(counts[m.conversation_id]||0)+1}
   if(selected)counts[selected]=0;setUnread(counts);
   const latest:Record<string,string>={};const times:Record<string,string>={};for(const m of recent||[]){if(!(m.conversation_id in latest)){latest[m.conversation_id]=m.body||"";times[m.conversation_id]=m.created_at}}
   setPreviews(latest);setLastActivity(times)}else{setUnread({});setPreviews({});setLastActivity({})}
 },[db,uid,selected]);
 useEffect(()=>{void loadThreads();const t=setInterval(()=>void loadThreads(),12000);return()=>clearInterval(t)},[loadThreads]);
 const lastRead=useRef("");
 useEffect(()=>{lastRead.current=""},[selected,selectedAllowed,historyCutoff]);
 const markRead=useCallback(async(id:string)=>INBOX_STATE_ENABLED
  ?db.rpc("messenger_set_inbox_state",{p_kind:"direct",p_thread:id,p_action:"mark_read"})
  :db.from("dm_participants").update({last_read_at:new Date().toISOString()}).eq("conversation_id",id).eq("user_id",uid),[db,uid]);
 const loadMessages=useCallback(async()=>{
  if(!selected||!uid||!selectedAllowed)return;
  const valid=()=>access.current.selected===selected&&access.current.selectedAllowed&&access.current.historyCutoff===historyCutoff;
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||user?.id!==uid||!valid())return;
  const {data,error:err}=await db.from("dm_messages").select("id,conversation_id,sender_id,body,created_at,attachment_path,attachment_type").eq("conversation_id",selected).order("created_at",{ascending:true}).limit(200);
  if(!valid())return;
  if(err){setMessages([]);setPhotoUrls({});setError(err.message);return}
  const visible=((data||[]) as Msg[]).filter(m=>!historyCutoff||dateMs(m.created_at)>historyCutoff);
  setMessages(visible);
  const readKey=selected+":"+(visible.at(-1)?.id??"empty");
  if(lastRead.current!==readKey){lastRead.current=readKey;const {error:readError}=await markRead(selected);
   if(valid()){if(readError)lastRead.current="";else setUnread(prev=>({...prev,[selected]:0}))}}
 },[db,selected,uid,selectedAllowed,historyCutoff,markRead]);
 // Stable path key: five-second message polling must not restart photo signing.
 const photoScope=JSON.stringify([selected,historyCutoff]);
 const photoPathsKey=JSON.stringify([...new Set(visibleMessages.filter(m=>m.attachment_type==="image"&&m.attachment_path).map(m=>m.attachment_path!))].sort());
 useEffect(()=>{
  let alive=true,inFlight=false;
  const paths=JSON.parse(photoPathsKey) as string[];
  const cache:Record<string,HomePhotoLink>={};
  setPhotoUrls({});
  if(!selectedAllowed||!selected||!uid||!paths.length)return;
  const valid=()=>alive&&access.current.selectedAllowed&&access.current.selected===selected&&access.current.historyCutoff===historyCutoff;
  const refresh=async()=>{
   if(!valid()||document.hidden||inFlight)return;
   const now=Date.now();let expired=false;
   for(const path of paths)if(cache[path]&&!homePhotoUrl(cache[path],photoScope,now)){delete cache[path];expired=true}
   if(expired)setPhotoUrls({...cache});
   const due=paths.filter(path=>homePhotoNeedsRenewal(cache[path],photoScope,now));
   if(!due.length)return;
   inFlight=true;
   try{
    const {data:{user},error:authError}=await db.auth.getUser();
    if(authError||user?.id!==uid||!valid())return;
    const startedAt=Date.now();
    const results=await Promise.allSettled(due.map(async p=>{
     const {data,error}=await db.storage.from("dm-attachments").createSignedUrl(p,INBOX_STATE_ENABLED?120:3600);
     return [p,!error&&data?.signedUrl?homePhotoLink(data.signedUrl,photoScope,startedAt,INBOX_STATE_ENABLED?120:3600):undefined] as const;
    }));
    if(!valid())return;
    let changed=false;
    for(const result of results)if(result.status==="fulfilled"){
     const [path,link]=result.value;
     if(link&&homePhotoUrl(link,photoScope,Date.now())){cache[path]=link;changed=true}
    }
    if(changed)setPhotoUrls({...cache});
   }catch{/* A failed refresh retains only the remaining valid lifetime; retry on the next tick. */}
   finally{inFlight=false}
  };
  void refresh();
  const timer=window.setInterval(()=>void refresh(),5000);
  const resume=()=>{if(!document.hidden)void refresh()};
  document.addEventListener("visibilitychange",resume);
  return()=>{alive=false;window.clearInterval(timer);document.removeEventListener("visibilitychange",resume)};
 },[db,uid,selected,selectedAllowed,historyCutoff,photoScope,photoPathsKey]);
 useEffect(()=>{void loadMessages();const t=setInterval(()=>void loadMessages(),5000);return()=>clearInterval(t)},[loadMessages]);
 const open=(id:string)=>{if(!threadAllowed(id)){setError("This conversation is unavailable. Manage it in Messenger.");return}setSelected(id);setMobileThread(true);setNewChat(false);setError("");setUnread(prev=>({...prev,[id]:0}));};
 const send=async()=>{if(!uid||!selected||!selectedAllowed||!draft.trim()||busy)return;setBusy(true);setError("");const {error:err}=await db.from("dm_messages").insert({conversation_id:selected,sender_id:uid,body:draft.trim()});if(err)setError(err.message);else{setDraft("");await loadMessages()}setBusy(false)};
 const sendPhoto=async(file:File)=>{if(!uid||!selected||!selectedAllowed||busy)return;
  if(!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)){setError("Choose a JPG, PNG, WebP, or GIF image.");return}
  if(file.size>25*1024*1024){setError("Images must be 25 MB or smaller.");return}
  setBusy(true);setError("");const extension=file.type.split("/")[1]==="jpeg"?"jpg":file.type.split("/")[1];
  const path=selected+"/"+uid+"/"+crypto.randomUUID()+"."+extension;
  const {error:upError}=await db.storage.from("dm-attachments").upload(path,file,{contentType:file.type,upsert:false});
  if(upError){setError(upError.message);setBusy(false);return}
  const {error:msgError}=await db.from("dm_messages").insert({conversation_id:selected,sender_id:uid,body:"📷 Photo",attachment_path:path,attachment_type:"image"});
  if(msgError)setError(msgError.message);else await loadMessages();setBusy(false);
 };
 const findPeople=async()=>{if(!uid)return;setPeopleLoading(true);setError("");
  // Search only guaranteed public identity columns first. Avatar metadata is
  // fetched separately so a schema mismatch cannot break member discovery.
  const q=search.trim().replace(/[%_,().]/g,"").slice(0,80);
  let request=db.from("profiles").select("id,display_name,username").neq("id",uid).limit(50);
  if(q.length>=2)request=request.or(`display_name.ilike.%${q}%,username.ilike.%${q}%`);
  let {data,error:lookupError}=await request;
  if(lookupError){
   // A plain member list is a safe fallback when PostgREST search syntax fails.
   const fallback=await db.from("profiles").select("id,display_name,username").neq("id",uid).limit(200);
   if(fallback.error){setError("Unable to search members: "+fallback.error.message);setCandidates([]);setPeopleLoading(false);return}
   const term=q.toLocaleLowerCase();data=(fallback.data||[]).filter(p=>!term||[p.display_name,p.username].some(v=>String(v||"").toLocaleLowerCase().includes(term))).slice(0,50);lookupError=null;
  }
  const rows=(data||[]) as Profile[];
  setCandidates(await enrichHomeAvatarProfiles(db,rows));
  setPeopleLoading(false);
 };
 useEffect(()=>{if(!newChat)return;const t=setTimeout(()=>void findPeople(),250);return()=>clearTimeout(t)},[newChat,search,uid]);
 const start=async(id:string)=>{setBusy(true);const {data,error:err}=await db.rpc("dm_start_conversation",{other_user:id});if(err)setError(err.message);else if(typeof data==="string"){await loadThreads();open(data)}setBusy(false)};
 const name=(id:string)=>profiles[id]?.display_name?.trim()||profiles[id]?.username?.trim()||"Member";
 const avatar=(p?:Profile)=>messengerAvatarUrl(p??{});
 const portrait=(p?:Profile)=> <span className={styles.avatar}>{avatar(p)?<img src={avatar(p)} alt="" loading="lazy" onError={e=>{if(!e.currentTarget.src.endsWith("/assets/avatars/default-male.jpg"))e.currentTarget.src="/assets/avatars/default-male.jpg"}}/>:(p?.display_name||p?.username||"M").charAt(0).toUpperCase()}</span>;
 const snippet=(value:string)=>{const Segmenter=(Intl as unknown as {Segmenter?:new (locale:string,options:{granularity:"grapheme"})=>{segment:(s:string)=>Iterable<{segment:string}>}}).Segmenter;const chars=Segmenter?Array.from(new Segmenter("en",{granularity:"grapheme"}).segment(value),x=>x.segment):Array.from(value);return chars.slice(0,40).join("")+(chars.length>40?"…":"")};
 const current=selectedAllowed?threads.find(t=>t.conversation_id===selected):undefined;
 const isUnread=(id:string)=>INBOX_STATE_ENABLED?inboxUnread(inbox.rows[inboxKey("direct",id)],lastActivity[id],unread[id]??0,threadView(id).cutoff):unread[id]>0;
 const shown=threads.filter(t=>threadAllowed(t.conversation_id)&&(filter!=="unread"||isUnread(t.conversation_id))&&filter!=="groups"&&name(t.user_id).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>(INBOX_STATE_ENABLED?Number(Boolean(inbox.rows[inboxKey("direct",b.conversation_id)]?.pinned))-Number(Boolean(inbox.rows[inboxKey("direct",a.conversation_id)]?.pinned)):0)||(dateMs(lastActivity[b.conversation_id])-dateMs(lastActivity[a.conversation_id])));
 return <div className={styles.root}><header className={styles.heading}><strong>CONNECT WITH THE UMMAH</strong><span lang="ar" dir="rtl">رسائل</span></header>
 <div className={styles.panel}>
 <aside className={`${styles.sidebar} ${mobileThread?styles.mobileHidden:""}`}>
 <div className={styles.title}><Link className={styles.titleLink} href="/messages" title="Open Backpages Messenger">💬 Messages</Link><div className={styles.titleActions}><button onClick={()=>{setSearch("");setNewChat(true);setMobileThread(false);setError("")}} title="Compose a new message" aria-label="Compose a new message">✎</button><Link href="/messages" className={styles.expand} aria-label="Expand Messenger">Expand ↗</Link></div></div>
 <input className={styles.search} placeholder="⌕  Search messages..." aria-label="Search messages" value={search} onChange={e=>setSearch(e.target.value)}/>
 <div className={styles.tabs}>{(["all","unread","groups"] as const).map(x=><button key={x} className={filter===x?styles.active:""} onClick={()=>{setFilter(prev=>prev===x&&x==="unread"?"all":x);setSelected(null);setMobileThread(false);setMessages([])}}>{x==="all"?"All":x==="unread"?"Unread":"Groups"}</button>)}</div>
 {!uid?<p className={styles.empty}>Sign in to view and send messages.</p>:newChat?<div className={styles.list}><button className={styles.newChatBack} onClick={()=>setNewChat(false)}>← Conversations</button><p className={styles.composeHint}>1. Search a member above · 2. Select their avatar · 3. Write and send.</p>{peopleLoading&&<p className={styles.empty}>Finding members…</p>}{!peopleLoading&&!candidates.length&&<p className={styles.empty}>No members found. Try a username.</p>}{candidates.map(p=><button key={p.id} className={styles.row} disabled={busy} onClick={()=>void start(p.id)}>{portrait(p)}<span>{p.display_name||p.username||"Member"}</span></button>)}</div>:<div className={styles.list}>{shown.map(t=><button key={t.conversation_id} className={`${styles.row} ${selected===t.conversation_id&&mobileThread?styles.selected:""}`} onClick={()=>open(t.conversation_id)}>{portrait(profiles[t.user_id])}<span className={styles.rowText}><strong>{name(t.user_id)}</strong><small>{snippet(/^📷\s/.test(previews[t.conversation_id]||"")?"📷 Photo":previews[t.conversation_id]||"")}</small></span>{isUnread(t.conversation_id)&&<b className={styles.badge}>{unread[t.conversation_id]||1}</b>}</button>)}{filter==="groups"&&<p className={styles.empty}>Open group chats from the full Messenger.</p>}{!shown.length&&filter!=="groups"&&<p className={styles.empty}>{filter==="unread"?"All caught up — no unread messages.":"No conversations yet. Tap ✎ to start one."}</p>}</div>}
 </aside>
 <section className={`${styles.thread} ${!mobileThread?styles.mobileHiddenThread:""}`}>
 <div className={styles.threadHeader}><Link href={current?`/messages/sync?recipient=${encodeURIComponent(current.user_id)}`:"/messages/sync"} aria-label={current?`Ping ${name(current.user_id)}`:"Open Ping"} title="Ping" style={{marginLeft:"auto",order:10,display:"inline-flex",alignItems:"center",justifyContent:"center",padding:"8px 14px",borderRadius:24,border:"1px solid #bca782",background:"rgba(12,12,16,.92)",color:"#e8d5a8",fontWeight:700,fontSize:13,textDecoration:"none",boxShadow:"0 6px 24px #0003",whiteSpace:"nowrap"}}>🔗 Ping</Link>{mobileThread&&<button className={styles.back} onClick={()=>{setMobileThread(false);setSelected(null);setMessages([])}} aria-label="Back to conversations">‹</button>}{current?portrait(profiles[current.user_id]):<span className={styles.avatar}>💬</span>}<span><strong>{current?name(current.user_id):"Your messages"}</strong><small>{current?"Private conversation":"Select a conversation to begin"}</small></span></div>
 <div className={styles.messages}>{selectedAllowed?visibleMessages.map(m=>{const photoUrl=homePhotoUrl(photoUrls[m.attachment_path??""],photoScope,Date.now());return <div key={m.id} className={`${styles.bubble} ${m.sender_id===uid?styles.mine:""}`}><small>{m.sender_id===uid?"You":current?name(current.user_id):"Member"} · {new Date(m.created_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</small>{m.attachment_type!=="image"&&<span>{m.body}</span>}{m.attachment_type==="image"&&m.attachment_path&&(photoUrl?<a href={photoUrl} onClick={e=>{if(!homePhotoUrl(photoUrls[m.attachment_path!],photoScope,Date.now())){e.preventDefault();setPhotoUrls(v=>({...v}))}}} target="_blank" rel="noopener noreferrer" aria-label="View full image"><img src={photoUrl} alt="Shared photo" loading="lazy" style={{display:"block",maxWidth:"100%",maxHeight:260,borderRadius:12,objectFit:"contain",marginTop:6}}/></a>:<small>Loading photo…</small>)}</div>}):<div className={styles.empty}>Select a conversation from the left, or start a new message. 💚</div>}</div>
 <form className={styles.composer} onSubmit={e=>{e.preventDefault();void send()}}><input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void sendPhoto(file);e.target.value=""}}/><button type="button" disabled={!selectedAllowed||!uid||busy} onClick={()=>photoInput.current?.click()} title="Attach photo" aria-label="Attach photo" style={{background:"rgba(9,11,17,.9)",border:"1px solid rgba(206,215,228,.55)",fontSize:19}}>📷</button><input aria-label="Write a message" placeholder="Write a message..." value={draft} onChange={e=>setDraft(e.target.value)} disabled={!selectedAllowed||!uid}/><button type="submit" disabled={!selectedAllowed||!draft.trim()||busy} aria-label="Send message">➤</button></form>
 </section></div>{(error||inbox.error)&&<p role="alert" className={styles.error}>{error||inbox.error}</p>}</div>
}