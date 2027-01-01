"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import Link from "next/link";
import styles from "./home-messenger.module.css";
import {messengerAvatarUrl} from "../lib/messenger-avatar";
import {createHomeThreadScope,isCurrentHomeThreadScope,homeVisibleMessages,homeMemberId,homeViewerDenied,advanceHomeViewerScope,isCurrentHomeViewerScope,type HomeViewerScope} from "../lib/home-messenger-thread-scope";
type Participant={conversation_id:string;user_id:string};
type Msg={id:string;conversation_id:string;sender_id:string;body:string;created_at:string;attachment_path:string|null;attachment_type:string|null};
type Profile={id:string;display_name:string|null;username:string|null;gender?:string|null;avatar_gender?:string|null;avatar_config?:Record<string,unknown>|null;avatar_url?:string|null};
// Query only the same authorized profile IDs; optional columns cannot erase
// the identity or a separately readable stored photo.
async function enrichHomeAvatarProfiles(db:ReturnType<typeof createClient>,rows:Profile[],valid:()=>boolean){
 if(!valid())return rows;
 const ids=rows.map(p=>p.id);
 if(!ids.length)return rows;
 const combined=await db.from("profiles").select("id,gender,avatar_gender,avatar_config,avatar_url").in("id",ids);
 if(!valid())return rows;
 const pieces=combined.error?await Promise.all([
  db.from("profiles").select("id,avatar_config").in("id",ids),
  db.from("profiles").select("id,avatar_url").in("id",ids),
  db.from("profiles").select("id,gender,avatar_gender").in("id",ids)
 ]):[combined];
 if(!valid())return rows;
 const extras=new Map<string,Partial<Profile>>();
 for(const piece of pieces)if(!piece.error)for(const row of piece.data??[]){
  const value=row as Partial<Profile>&{id:string};
  extras.set(value.id,{...extras.get(value.id),...value});
 }
 return rows.map(p=>({...p,...extras.get(p.id)}));
}
export default function HomeMessagesChooser(){
 const db=useMemo(()=>createClient(),[]);
 const [viewer,setViewer]=useState<HomeViewerScope>({uid:null,epoch:0});
 const current=useRef(viewer);
 useEffect(()=>{let active=true,changed=false;
  const retire=(uid:string|null)=>{
   if(!active)return;
   const next=advanceHomeViewerScope(current.current,uid);
   if(next!==current.current){current.current=next;setViewer(next)}
  };
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{changed=true;retire(event==="SIGNED_OUT"?null:homeMemberId(session?.user))});
  void db.auth.getUser().then(({data,error})=>{if(active&&!changed)retire(error?null:homeMemberId(data.user))}).catch(()=>{if(active&&!changed)retire(null)});
  return()=>{active=false;subscription.unsubscribe()}
 },[db]);
 // Retire old async work before React commits, and remount even on batched A→B→A.
 const isViewerCurrent=useCallback(()=>isCurrentHomeViewerScope(current.current,viewer),[viewer]);
 const revokeViewer=useCallback(()=>{
  if(!isCurrentHomeViewerScope(current.current,viewer))return;
  const next=advanceHomeViewerScope(current.current,null);
  current.current=next;setViewer(next);
 },[viewer]);
 return <HomeMessagesForViewer key={viewer.epoch} uid={viewer.uid} isViewerCurrent={isViewerCurrent} revokeViewer={revokeViewer}/>;
}
function HomeMessagesForViewer({uid,isViewerCurrent,revokeViewer}:{uid:string|null;isViewerCurrent:()=>boolean;revokeViewer:()=>void}){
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
 const [photoUrls,setPhotoUrls]=useState<Record<string,string>>({});
 const [error,setError]=useState("");
 const [newChat,setNewChat]=useState(false);
 const [candidates,setCandidates]=useState<Profile[]>([]);
 const [peopleLoading,setPeopleLoading]=useState(false);
 const [unread,setUnread]=useState<Record<string,number>>({});
 const [previews,setPreviews]=useState<Record<string,string>>({});
 const [lastActivity,setLastActivity]=useState<Record<string,string>>({});
 const [mobileThread,setMobileThread]=useState(false);
 const viewerActive=useRef(true);
 useEffect(()=>{viewerActive.current=true;return()=>{viewerActive.current=false}},[]);
 const viewerValid=useCallback(()=>viewerActive.current&&isViewerCurrent(),[isViewerCurrent]);
 const denyIfRevoked=useCallback((user:{id:string;is_anonymous?:boolean}|null,error: {status?:number;code?:string;name?:string}|null)=>{
  if(uid&&viewerValid()&&homeViewerDenied(uid,user,error))revokeViewer();
 },[uid,viewerValid,revokeViewer]);
 const scope=useRef(createHomeThreadScope(null));
 const switchThread=(id:string|null)=>{
  if(scope.current.conversationId!==id){scope.current=createHomeThreadScope(id);setMessages([]);setDraft("");setPhotoUrls({});if(photoInput.current)photoInput.current.value=""}
  setSelected(id);
 };
 const visibleMessages=useMemo(()=>homeVisibleMessages(messages,selected),[messages,selected]);
 const loadThreads=useCallback(async()=>{
  const valid=()=>viewerValid();
  if(!uid||!valid())return;
  const {data:{user},error:authError}=await db.auth.getUser();
  denyIfRevoked(user,authError);
  if(authError||user?.id!==uid||user?.is_anonymous||!valid())return;
  const {data,error:err}=await db.from("dm_participants").select("conversation_id,user_id").order("joined_at",{ascending:false});
  if(!valid())return;
  if(err){setError(err.message);return}
  const rows=(data||[]) as Participant[];const own=new Set(rows.filter(x=>x.user_id===uid).map(x=>x.conversation_id));
  const peers=rows.filter(x=>own.has(x.conversation_id)&&x.user_id!==uid);
  setThreads(peers);
  const ids=[...new Set(peers.map(x=>x.user_id))];
  if(ids.length){
   const {data:p,error:profileError}=await db.from("profiles").select("id,display_name,username,gender,avatar_gender,avatar_config,avatar_url").in("id",ids);
   if(!valid())return;
   if(profileError){
    const basic=await db.from("profiles").select("id,display_name,username").in("id",ids);
    if(!valid())return;
    if(basic.error)setError("Unable to load member profiles: "+basic.error.message);
    else{const rows=await enrichHomeAvatarProfiles(db,(basic.data??[]) as Profile[],valid);if(!valid())return;setProfiles(Object.fromEntries(rows.map(x=>[x.id,x])))}
   }else setProfiles(Object.fromEntries(((p||[]) as Profile[]).map(x=>[x.id,x])));
  }
  if(own.size){const {data:reads}=await db.from("dm_participants").select("conversation_id,last_read_at").eq("user_id",uid).in("conversation_id",[...own]);
   if(!valid())return;
   const {data:recent}=await db.from("dm_messages").select("conversation_id,sender_id,created_at,body").in("conversation_id",[...own]).is("deleted_at",null).order("created_at",{ascending:false}).limit(500);
   if(!valid())return;
   const last=new Map((reads||[]).map(x=>[x.conversation_id,x.last_read_at]));const counts:Record<string,number>={};
   for(const m of recent||[]){if(m.sender_id!==uid&&(!last.get(m.conversation_id)||new Date(m.created_at)>new Date(last.get(m.conversation_id)!)))counts[m.conversation_id]=(counts[m.conversation_id]||0)+1}
   if(selected)counts[selected]=0;setUnread(counts);
   const latest:Record<string,string>={};const times:Record<string,string>={};for(const m of recent||[]){if(!(m.conversation_id in latest)){latest[m.conversation_id]=m.body||"";times[m.conversation_id]=m.created_at}}
   setPreviews(latest);setLastActivity(times)}else{setUnread({});setPreviews({});setLastActivity({})}
 },[db,uid,selected,viewerValid,denyIfRevoked]);
 useEffect(()=>{void loadThreads();const t=setInterval(()=>void loadThreads(),12000);return()=>clearInterval(t)},[loadThreads]);
 const loadMessages=useCallback(async()=>{
  if(!selected||!uid)return;
  const request=scope.current;
  const valid=()=>viewerValid()&&request.conversationId===selected&&isCurrentHomeThreadScope(scope.current,request);
  if(!valid())return;
  const {data:{user},error:authError}=await db.auth.getUser();
  denyIfRevoked(user,authError);
  if(authError||user?.id!==uid||user?.is_anonymous||!valid())return;
  const {data,error:err}=await db.from("dm_messages").select("id,conversation_id,sender_id,body,created_at,attachment_path,attachment_type").eq("conversation_id",selected).is("deleted_at",null).order("created_at",{ascending:true}).limit(200);
  if(!valid())return;
  if(err){setMessages([]);setPhotoUrls({});setError(err.message);return}
  setMessages(homeVisibleMessages((data||[]) as Msg[],selected));
  const {error:readError}=await db.from("dm_participants").update({last_read_at:new Date().toISOString()}).eq("conversation_id",selected).eq("user_id",uid);
  if(valid()&&!readError)setUnread(prev=>({...prev,[selected]:0}));
 },[db,selected,uid,viewerValid,denyIfRevoked]);
 useEffect(()=>{if(!uid||!viewerValid())return;let alive=true;const request=scope.current;
  const paths=[...new Set(visibleMessages.filter(m=>m.attachment_type==="image"&&m.attachment_path).map(m=>m.attachment_path!))].filter(p=>!photoUrls[p]);
  if(paths.length)void Promise.all(paths.map(async p=>{const {data}=await db.storage.from("dm-attachments").createSignedUrl(p,3600);return [p,data?.signedUrl] as const})).then(rows=>{if(alive&&viewerValid()&&isCurrentHomeThreadScope(scope.current,request))setPhotoUrls(v=>({...v,...Object.fromEntries(rows.filter((x): x is readonly [string,string]=>typeof x[1]==="string"))}))});
  return()=>{alive=false}
 },[db,visibleMessages,photoUrls,uid,viewerValid]);
 useEffect(()=>{void loadMessages();const t=setInterval(()=>void loadMessages(),5000);return()=>clearInterval(t)},[loadMessages]);
 const open=(id:string)=>{if(!uid||!viewerValid())return;switchThread(id);const request=scope.current;setMobileThread(true);setNewChat(false);setError("");setUnread(prev=>({...prev,[id]:0}));void db.from("dm_participants").update({last_read_at:new Date().toISOString()}).eq("conversation_id",id).eq("user_id",uid).then(({error:readError})=>{if(readError&&viewerValid()&&isCurrentHomeThreadScope(scope.current,request)){setError(readError.message);void loadThreads()}})};
 const send=async()=>{if(!uid||!selected||!draft.trim()||busy)return;const request=scope.current;const valid=()=>viewerValid()&&request.conversationId===selected&&isCurrentHomeThreadScope(scope.current,request);if(!valid())return;setBusy(true);setError("");const {error:err}=await db.from("dm_messages").insert({conversation_id:selected,sender_id:uid,body:draft.trim()});if(valid()){if(err)setError(err.message);else{setDraft("");await loadMessages()}}if(viewerValid())setBusy(false)};
 const sendPhoto=async(file:File)=>{if(!uid||!selected||busy)return;
  const request=scope.current;const valid=()=>viewerValid()&&request.conversationId===selected&&isCurrentHomeThreadScope(scope.current,request);if(!valid())return;
  if(!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)){setError("Choose a JPG, PNG, WebP, or GIF image.");return}
  if(file.size>25*1024*1024){setError("Images must be 25 MB or smaller.");return}
  setBusy(true);setError("");const extension=file.type.split("/")[1]==="jpeg"?"jpg":file.type.split("/")[1];
  const path=selected+"/"+uid+"/"+crypto.randomUUID()+"."+extension;
  const {error:upError}=await db.storage.from("dm-attachments").upload(path,file,{contentType:file.type,upsert:false});
  if(upError){if(valid())setError(upError.message);if(viewerValid())setBusy(false);return}
  // A photo already submitted belongs to its original recipient, never a new viewer.
  const {data:{user},error:authError}=await db.auth.getUser();
  denyIfRevoked(user,authError);
  if(!viewerValid()||authError||user?.id!==uid||user?.is_anonymous){if(valid())setError("Please sign in again to send photos.");if(viewerValid())setBusy(false);return}
  const {error:msgError}=await db.from("dm_messages").insert({conversation_id:selected,sender_id:uid,body:"📷 Photo",attachment_path:path,attachment_type:"image"});
  if(valid()){if(msgError)setError(msgError.message);else await loadMessages()}if(viewerValid())setBusy(false);
 };
 const findPeople=async(valid:()=>boolean)=>{if(!uid||!valid())return;setPeopleLoading(true);setError("");
  const {data:{user},error:authError}=await db.auth.getUser();
  if(!valid())return;
  denyIfRevoked(user,authError);
  if(authError||user?.id!==uid||user?.is_anonymous){setPeopleLoading(false);return}
  // Search only guaranteed public identity columns first. Avatar metadata is
  // fetched separately so a schema mismatch cannot break member discovery.
  const q=search.trim().replace(/[%_,().]/g,"").slice(0,80);
  let request=db.from("profiles").select("id,display_name,username").neq("id",uid).limit(50);
  if(q.length>=2)request=request.or(`display_name.ilike.%${q}%,username.ilike.%${q}%`);
  let {data,error:lookupError}=await request;
  if(!valid())return;
  if(lookupError){
   // A plain member list is a safe fallback when PostgREST search syntax fails.
   const fallback=await db.from("profiles").select("id,display_name,username").neq("id",uid).limit(200);
   if(!valid())return;
   if(fallback.error){setError("Unable to search members: "+fallback.error.message);setCandidates([]);setPeopleLoading(false);return}
   const term=q.toLocaleLowerCase();data=(fallback.data||[]).filter(p=>!term||[p.display_name,p.username].some(v=>String(v||"").toLocaleLowerCase().includes(term))).slice(0,50);lookupError=null;
  }
  const rows=(data||[]) as Profile[];
  const enriched=await enrichHomeAvatarProfiles(db,rows,valid);
  if(!valid())return;
  setCandidates(enriched);
  setPeopleLoading(false);
 };
 useEffect(()=>{if(!newChat)return;let alive=true;const valid=()=>alive&&viewerValid();const t=setTimeout(()=>void findPeople(valid),250);return()=>{alive=false;clearTimeout(t)}},[newChat,search,uid]);
 const start=async(id:string)=>{if(!uid||!viewerValid())return;setBusy(true);const {data,error:err}=await db.rpc("dm_start_conversation",{other_user:id});if(!viewerValid())return;if(err)setError(err.message);else if(typeof data==="string"){await loadThreads();if(viewerValid())open(data)}if(viewerValid())setBusy(false)};
 const name=(id:string)=>profiles[id]?.display_name?.trim()||profiles[id]?.username?.trim()||"Member";
 const avatar=(p?:Profile)=>messengerAvatarUrl(p??{});
 const portrait=(p?:Profile)=> <span className={styles.avatar}>{avatar(p)?<img src={avatar(p)} alt="" loading="lazy" onError={e=>{if(!e.currentTarget.src.endsWith("/assets/avatars/default-male.jpg"))e.currentTarget.src="/assets/avatars/default-male.jpg"}}/>:(p?.display_name||p?.username||"M").charAt(0).toUpperCase()}</span>;
 const snippet=(value:string)=>{const Segmenter=(Intl as unknown as {Segmenter?:new (locale:string,options:{granularity:"grapheme"})=>{segment:(s:string)=>Iterable<{segment:string}>}}).Segmenter;const chars=Segmenter?Array.from(new Segmenter("en",{granularity:"grapheme"}).segment(value),x=>x.segment):Array.from(value);return chars.slice(0,40).join("")+(chars.length>40?"…":"")};
 const current=threads.find(t=>t.conversation_id===selected);
 const shown=threads.filter(t=>(filter!=="unread"||unread[t.conversation_id]>0)&& (filter!=="groups")&&name(t.user_id).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>(Date.parse(lastActivity[b.conversation_id]||"")||0)-(Date.parse(lastActivity[a.conversation_id]||"")||0));
 return <div className={styles.root}><header className={styles.heading}><strong>CONNECT WITH THE UMMAH</strong><span lang="ar" dir="rtl">رسائل</span></header>
 <div className={styles.panel}>
 <aside className={`${styles.sidebar} ${mobileThread?styles.mobileHidden:""}`}>
 <div className={styles.title}><Link className={styles.titleLink} href="/messages" title="Open Backpages Messenger">💬 Messages</Link><div className={styles.titleActions}><button onClick={()=>{switchThread(null);setSearch("");setNewChat(true);setMobileThread(false);setError("")}} title="Compose a new message" aria-label="Compose a new message">✎</button><Link href="/messages" className={styles.expand} aria-label="Expand Messenger">Expand ↗</Link></div></div>
 <input className={styles.search} placeholder="⌕  Search messages..." aria-label="Search messages" value={search} onChange={e=>setSearch(e.target.value)}/>
 <div className={styles.tabs}>{(["all","unread","groups"] as const).map(x=><button key={x} type="button" aria-pressed={filter===x} className={filter===x?styles.active:""} onClick={()=>{setFilter(prev=>prev===x&&x==="unread"?"all":x);switchThread(null);setMobileThread(false)}}>{x==="all"?"All":x==="unread"?"Unread":"Groups"}</button>)}</div>
 {!uid?<p className={styles.empty}>Sign in to view and send messages.</p>:newChat?<div className={styles.list}><button className={styles.newChatBack} onClick={()=>setNewChat(false)}>← Conversations</button><p className={styles.composeHint}>1. Search a member above · 2. Select their avatar · 3. Write and send.</p>{peopleLoading&&<p className={styles.empty}>Finding members…</p>}{!peopleLoading&&!candidates.length&&<p className={styles.empty}>No members found. Try a username.</p>}{candidates.map(p=><button key={p.id} className={styles.row} disabled={busy} onClick={()=>void start(p.id)}>{portrait(p)}<span>{p.display_name||p.username||"Member"}</span></button>)}</div>:<div className={styles.list}>{shown.map(t=><button key={t.conversation_id} className={`${styles.row} ${selected===t.conversation_id&&mobileThread?styles.selected:""}`} onClick={()=>open(t.conversation_id)}>{portrait(profiles[t.user_id])}<span className={styles.rowText}><strong>{name(t.user_id)}</strong><small>{snippet(/^📷\s/.test(previews[t.conversation_id]||"")?"📷 Photo":previews[t.conversation_id]||"")}</small></span>{unread[t.conversation_id]>0&&<b className={styles.badge}>{unread[t.conversation_id]}</b>}</button>)}{filter==="groups"&&<p className={styles.empty}>Open group chats from the full Messenger.</p>}{!shown.length&&filter!=="groups"&&<p className={styles.empty}>{filter==="unread"?"All caught up — no unread messages.":"No conversations yet. Tap ✎ to start one."}</p>}</div>}
 </aside>
 <section className={`${styles.thread} ${!mobileThread?styles.mobileHiddenThread:""}`}>
 <div className={styles.threadHeader}><Link href={current?`/messages/sync?recipient=${encodeURIComponent(current.user_id)}`:"/messages/sync"} aria-label={current?`Ping ${name(current.user_id)}`:"Open Ping"} title="Ping" style={{marginLeft:"auto",order:10,display:"inline-flex",alignItems:"center",justifyContent:"center",padding:"8px 14px",borderRadius:24,border:"1px solid #bca782",background:"rgba(12,12,16,.92)",color:"#e8d5a8",fontWeight:700,fontSize:13,textDecoration:"none",boxShadow:"0 6px 24px #0003",whiteSpace:"nowrap"}}>🔗 Ping</Link>{mobileThread&&<button className={styles.back} onClick={()=>{setMobileThread(false);switchThread(null)}} aria-label="Back to conversations">‹</button>}{current?portrait(profiles[current.user_id]):<span className={styles.avatar}>💬</span>}<span><strong>{current?name(current.user_id):"Your messages"}</strong><small>{current?"Private conversation":"Select a conversation to begin"}</small></span></div>
 <div className={styles.messages}>{uid&&selected?visibleMessages.map(m=><div key={m.id} className={`${styles.bubble} ${m.sender_id===uid?styles.mine:""}`}><small>{m.sender_id===uid?"You":current?name(current.user_id):"Member"} · {new Date(m.created_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</small>{m.attachment_type!=="image"&&<span>{m.body}</span>}{m.attachment_type==="image"&&m.attachment_path&&(photoUrls[m.attachment_path]?<a href={photoUrls[m.attachment_path]} target="_blank" rel="noopener noreferrer" aria-label="View full image"><img src={photoUrls[m.attachment_path]} alt="Shared photo" loading="lazy" style={{display:"block",maxWidth:"100%",maxHeight:260,borderRadius:12,objectFit:"contain",marginTop:6}}/></a>:<small>Loading photo…</small>)}</div>):<div className={styles.empty}>Select a conversation from the left, or start a new message. 💚</div>}</div>
 <form className={styles.composer} onSubmit={e=>{e.preventDefault();void send()}}><input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void sendPhoto(file);e.target.value=""}}/><button type="button" disabled={!selected||!uid||busy} onClick={()=>photoInput.current?.click()} title="Attach photo" aria-label="Attach photo" style={{background:"rgba(9,11,17,.9)",border:"1px solid rgba(206,215,228,.55)",fontSize:19}}>📷</button><input aria-label="Write a message" placeholder="Write a message..." value={draft} onChange={e=>setDraft(e.target.value)} disabled={!selected||!uid}/><button type="submit" disabled={!selected||!draft.trim()||busy} aria-label="Send message">➤</button></form>
 </section></div>{error&&<p role="alert" className={styles.error}>{error}</p>}</div>
}