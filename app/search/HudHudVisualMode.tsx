"use client";
import {useEffect,useLayoutEffect,useRef,useState,type MutableRefObject} from "react";
import {createPortal} from "react-dom";
import {createClient} from "../../utils/supabase/client";
import {catalog,concepts,dashboard,detectionDelay,nextDrill,publicTarget,voiceScore,visualVersion,type Review} from "../lib/hudhud-visual-training";
import {currentHudHudVisibleScene,type HudHudVisibleScene} from "../lib/hudhud-live-screen-context";
import {decodeHomePhoto} from "../lib/hudhud-rendered-photo";
import {UnsplashPhotoCredit} from "../components/UnsplashPhotoCredit";
import {clearVisualCache} from "./useHudHudTopicImages";
import type {ImageSearchResult} from "../../lib/server/one-muslim-image-search";
import "./hudhud-visual-mode.css";

type Photo=ImageSearchResult&{candidate:string;ticket:string};
type Mode="visual"|"act";
export type VisualSpeech=MutableRefObject<((text:string,final:boolean)=>void)|null>;
type Props={userId:string;night:boolean;listening:boolean;speaker:boolean;onSound:()=>void;
 listen:()=>void;pause:()=>void;silence:()=>void;say:(text:string)=>void;channel:VisualSpeech;error:string};
const endpoint="/api/admin/hudhud-visual";
const expired="Session expired. Please sign in again.";
async function api(body?:Record<string,unknown>,signal?:AbortSignal){
 const response=await fetch(endpoint+(body?"":"?history"),{cache:"no-store",signal,
  ...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>null);
 if(response.status===403)throw Error(expired);
 if(!response.ok||!data)throw Error(data?.error||"Unable to reach the visual lab.");
 return data as {owner?:boolean;rows:Review[];photos:Photo[];held:boolean;more:boolean;retained?:number};
}
const message=(e:unknown)=>e instanceof Error?e.message:"Please retry.";
const fresh=()=>crypto.randomUUID();
const reject=(src:string)=>window.dispatchEvent(new CustomEvent("hudhud:reject-visible",{detail:src}));

export default function HudHudVisualMode(props:Props){
 const [allowed,setAllowed]=useState(false),[open,setOpen]=useState(false);
 const [scene,setScene]=useState<HudHudVisibleScene|null>(null);
 const [notice,setNotice]=useState(""),saving=useRef(false);
 useEffect(()=>{
  let alive=true;
  const controller=new AbortController();
  const check=async()=>{
   try{
    const response=await fetch(endpoint,{signal:controller.signal,cache:"no-store"});
    const ok=response.ok&&(await response.json()).owner===true;
    if(alive){setAllowed(ok);if(!ok)setOpen(false)}
   }catch{if(alive){setAllowed(false);setOpen(false)}}
  };
  void check();
  const {data}=createClient().auth.onAuthStateChange((_event,session)=>{
   if(session?.user.id!==props.userId){setAllowed(false);setOpen(false);controller.abort()}
  });
  window.addEventListener("focus",check);
  return()=>{alive=false;data.subscription.unsubscribe();controller.abort();window.removeEventListener("focus",check)};
 },[props.userId]);
 useEffect(()=>{
  if(!allowed||open){setScene(null);return}
  const timer=setInterval(()=>{const s=currentHudHudVisibleScene();setScene(s?.target?s:null)},300);
  return()=>clearInterval(timer);
 },[allowed,open]);
 useEffect(()=>{if(notice){const timer=setTimeout(()=>setNotice(""),3800);return()=>clearTimeout(timer)}},[notice]);
 if(!allowed)return null;
 const grade=async(score:number)=>{
  if(saving.current||!scene||currentHudHudVisibleScene()?.imageUrl!==scene.imageUrl)return;
  saving.current=true;
  if(score===1)reject(scene.imageUrl);
  try{
   const meta={round:fresh(),mode:"home",target:scene.target,rejectOnly:score===1};
   let data=await api({...meta,op:"find",match:scene.pageUrl});
   if(!data.photos.length)data=await api({...meta,op:"find",match:scene.pageUrl,expanded:true});
   const photo=data.photos.find(p=>p.pageUrl===scene.pageUrl&&(p.imageUrl===scene.imageUrl||p.thumbnailUrl===scene.imageUrl));
   if(!photo)throw Error(score===1?"Hidden here. Source could not be verified for training.":"Source is unavailable for verification.");
   await api({...meta,op:"rate",ticket:photo.ticket,score,id:fresh()});
   clearVisualCache();setNotice(score===1?"Rejected for this subject":"Approved for this subject");
  }catch(e){setNotice(message(e));if(message(e)===expired)setAllowed(false)}
  finally{saving.current=false}
 };
 const host=document.querySelector(".smhPage .hhCreditHost");
 return <>
  <button type="button" className="hvLaunch" onClick={()=>{props.silence();props.pause();setOpen(true)}}>Test Mode</button>
  {host&&scene&&!open&&createPortal(<div className="hvQuick" onClick={e=>e.stopPropagation()}>
   <button type="button" aria-label="Approve displayed image" onClick={()=>void grade(5)}>👍</button>
   <button type="button" aria-label="Reject and replace displayed image" onClick={()=>void grade(1)}>👎</button>
  </div>,host)}
  {notice&&<span className="hvNotice" role="status">{notice}</span>}
  {open&&createPortal(<Studio {...props} close={()=>setOpen(false)}/>,document.body)}
 </>;
}

function Studio(props:Props&{close:()=>void}){
 const [mode,setMode]=useState<Mode>("visual"),[night,setNight]=useState(props.night);
 const [rows,setRows]=useState<Review[]>([]),[category,setCategory]=useState("All");
 const [target,setTarget]=useState(""),[draft,setDraft]=useState(""),[caption,setCaption]=useState("");
 const [status,setStatus]=useState("Choose a subject or start a drill."),[correction,setCorrection]=useState("");
 const [busy,setBusy]=useState(false),[visible,setVisible]=useState(false);
 const [photo,setPhoto]=useState<Photo|null>(null),[held,setHeld]=useState(false);
 const [stats,setStats]=useState(false),[binary,setBinary]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null),round=useRef(""),request=useRef<AbortController|null>(null);
 const pool=useRef<Photo[]>([]),tried=useRef(new Set<string>()),phase=useRef(0),more=useRef(false);
 const locked=useRef(""),pending=useRef(""),timer=useRef(0),alive=useRef(true),saving=useRef(false);
 const start=useRef(0),latency=useRef(0),previous=useRef(""),switched=useRef(false),repeated=useRef(false);
 const speech=useRef<(text:string,final:boolean)=>void>(()=>{});
 const controls=useRef(props);controls.current=props;
 const items=category==="All"?concepts:catalog[category];
 const [last,setLast]=useState("");
 function reset(){
  clearTimeout(timer.current);pending.current="";locked.current="";
  request.current?.abort();round.current=fresh();pool.current=[];tried.current.clear();phase.current=0;more.current=false;
  setPhoto(null);setVisible(false);setTarget("");setCorrection("");setHeld(false);setBusy(false);setCaption("");
 }
 function stop(){clearTimeout(timer.current);pending.current="";props.pause();props.silence();setCaption("")}
 useLayoutEffect(()=>{
  alive.current=true;
  const node=dialog.current!;node.showModal();
  props.channel.current=(text,final)=>speech.current(text,final);
  void api().then(data=>{if(alive.current&&!saving.current)setRows(data.rows)}).catch(e=>{if(alive.current)setStatus(message(e))});
  const hide=()=>{if(document.hidden){clearTimeout(timer.current);pending.current="";controls.current.pause();setCaption("")}};
  document.addEventListener("visibilitychange",hide);
  return()=>{
   alive.current=false;props.channel.current=null;clearTimeout(timer.current);request.current?.abort();
   document.removeEventListener("visibilitychange",hide);controls.current.pause();controls.current.silence();node.close();
  };
 },[]);
 async function nextPhoto(subject:string,key:string,roundMode:Mode=mode){
  if(!alive.current||round.current!==key)return;
  setVisible(false);setPhoto(null);setCorrection("");setBusy(true);setStatus("Checking sources and image content…");
  const controller=new AbortController();request.current?.abort();request.current=controller;
  const timeout=setTimeout(()=>controller.abort(),24500);
  try{
   while(!pool.current.length&&phase.current<3){
    const pass=phase.current++;
    if(pass===1&&!more.current)continue;
    const data=await api({op:"find",mode:roundMode,round:key,target:subject,more:pass===1,expanded:pass===2},controller.signal);
    if(controller.signal.aborted||round.current!==key)return;
    setHeld(data.held);more.current=data.more;
    pool.current=data.photos.filter(p=>!tried.current.has(p.candidate));
   }
   const candidate=pool.current.shift();
   if(!candidate){setStatus("No more verified matches. Skip or choose another subject.");return}
   tried.current.add(candidate.candidate);
   setPhoto(candidate);setStatus("Loading image…");
  }catch(e){
   if(round.current===key&&alive.current)setStatus(controller.signal.aborted?"Timed out. Retry or skip.":message(e));
  }finally{clearTimeout(timeout);if(round.current===key&&alive.current)setBusy(false)}
 }
 function begin(subject:string,spoken=false,roundMode:Mode=mode){
  if(!subject||saving.current)return;
  const changed=Boolean(locked.current&&locked.current!==subject&&visible);
  reset();start.current=performance.now();switched.current=changed;
  locked.current=subject;setTarget(subject);setDraft("");setStats(false);
  if(spoken&&props.speaker)props.say("Is this a "+subject+"?");
  void nextPhoto(subject,round.current,roundMode);
 }
 function drill(list=rows){begin(nextDrill(list,items,target),true)}
 async function score(value:number){
  if(saving.current||!target||value&&(!photo||!visible)||value===5&&correction.trim())return;
  const key=round.current;saving.current=true;setBusy(true);
  let advancing=false;
  try{
   const data=await api({op:value?"rate":"skip",mode,round:key,target,id:fresh(),score:value,
    ticket:photo?.ticket,correction,latency:latency.current,blank:latency.current,
    repeat:repeated.current,switched:switched.current&&value===1});
   if(!alive.current||key!==round.current)return;
   clearVisualCache();setRows(data.rows);
   setLast(value?target+" · "+value+"/5":data.retained?target+" · kept "+data.retained+"/5":target+" · skipped");
   saving.current=false;
   if(value>0&&value<5){advancing=true;start.current=performance.now();switched.current=false;void nextPhoto(target,key);return}
   if(mode==="visual"){advancing=true;drill(data.rows)}
   else{reset();setStatus("Keep talking to show the next subject.")}
  }catch(e){if(alive.current)setStatus(message(e))}
  finally{saving.current=false;if(!advancing&&alive.current)setBusy(false)}
 }
 async function undo(){
  if(!rows.length||saving.current)return;
  const row=rows[0];saving.current=true;setBusy(true);
  try{
   const data=await api({op:"undo",id:row.id});
   if(!alive.current)return;
   setRows(data.rows);clearVisualCache();setLast("Undid "+row.target+" rating");reset();setStatus("Rating removed. Choose a subject to continue.");
  }catch(e){setStatus(message(e))}
  finally{saving.current=false;setBusy(false)}
 }
 speech.current=(text,final)=>{
  const rate=voiceScore(text);
  if(rate!==null){
   clearTimeout(timer.current);pending.current="";
   if(final)void score(rate);
   return;
  }
  if(/^stop(?: listening)?[.!]?$/i.test(text)){stop();return}
  setCaption(text.slice(-230));
  const topic=publicTarget(text,true);
  if(!topic||topic===locked.current){clearTimeout(timer.current);pending.current="";return}
  if(locked.current&&!/\b(now|next|instead|switch|show|about|see|look at|actually|change)\b/i.test(text))return;
  if(pending.current===topic)return;
  clearTimeout(timer.current);pending.current=topic;
  timer.current=window.setTimeout(()=>{
   if(alive.current&&pending.current===topic&&!document.hidden){begin(topic);setCaption(text.slice(-230))}
  },detectionDelay(rows,topic,true));
 };
 useEffect(()=>{
  if(!photo||visible)return;
  const key=round.current;
  const id=setTimeout(()=>void nextPhoto(target,key),6500);
  return()=>clearTimeout(id);
 },[photo,visible,target]);
 const show=async(img:HTMLImageElement,candidate:Photo,key:string)=>{
  const decoded=await decodeHomePhoto(img,img.src);
  if(!alive.current||key!==round.current||!img.isConnected)return;
  if(!decoded){void nextPhoto(target,key);return}
  img.style.opacity="1";
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!alive.current||!img.isConnected||key!==round.current||document.hidden)return;
   const box=img.getBoundingClientRect();
   if(!box.width||!box.height)return;
   latency.current=Math.round(performance.now()-start.current);
   repeated.current=previous.current===candidate.candidate;previous.current=candidate.candidate;
   setVisible(true);setStatus("Ready in "+latency.current+" ms");
  }));
 };
 const act=rows.filter(r=>r.mode==="act"&&r.action!=="skip");
 const mean=(key:"latency_ms"|"blank_ms")=>act.length?Math.round(act.reduce((sum,r)=>sum+(r[key]||0),0)/act.length)+" ms":"—";
 const paired=mode==="act"||binary;
 return <dialog className="hvStudio" ref={dialog} data-visual-night={night} aria-label="HudHud Test Mode" onCancel={e=>{e.preventDefault();props.close()}}>
  <div className="hvShell">
   <header><strong>HudHud <small>Test Mode</small></strong>
    <button onClick={()=>setNight(!night)}>{night?"Day":"Night"}</button>
    <button onClick={props.close}>Exit</button></header>
   <nav aria-label="Test mode">{(["visual","act"] as const).map(m=>
    <button key={m} disabled={busy&&saving.current} aria-pressed={mode===m} onClick={()=>{
     stop();reset();setMode(m);setStats(false);setStatus(m==="act"?"Start the mic and describe a subject.":"Choose a subject or start a drill.");
    }}>{m==="visual"?"Visual Intelligence":"ACT ONE"}</button>)}</nav>
   <section className="hvPrompt">
    {mode==="act"?<div className="hvWords" aria-live="off">{caption||"Try saying “Let’s talk about cats…”"}</div>:
     <><form onSubmit={e=>{e.preventDefault();const topic=publicTarget(draft);if(topic)begin(topic);else setStatus("Choose a supported public subject below.")}}>
      <input list="hvTopics" aria-label="Search public subjects" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Ask about a subject…"/>
      <datalist id="hvTopics">{items.map(item=><option key={item}>{item}</option>)}</datalist>
      <button>Search</button></form>
     <div className="hvOptions"><select aria-label="Category" value={category} onChange={e=>{setCategory(e.target.value);setDraft("")}}>
      {["All",...Object.keys(catalog)].map(k=><option key={k}>{k}</option>)}</select>
      <select aria-label="Subject" value={items.includes(target)?target:""} onChange={e=>begin(e.target.value)}>
       <option value="">Subject</option>{items.map(t=><option key={t}>{t}</option>)}</select>
      <button onClick={()=>drill()}>Drill</button></div></>}
    <div className="hvTarget"><strong>{target||"Ready"}</strong><span role="status">{status}</span></div>
   </section>
   <div className="hvFrame">
    {photo&&<img key={photo.ticket} alt={visible?photo.title:""} src={photo.imageUrl} referrerPolicy="no-referrer" decoding="async"
     onLoad={event=>void show(event.currentTarget,photo,round.current)} onError={()=>void nextPhoto(target,round.current)}/>}
    {!visible&&<span className="hvEmpty">{busy?"Checking…":photo?"Loading…":"Choose a subject"}</span>}
    {photo&&visible&&<div className="hvCredit"><a href={photo.pageUrl} rel="noreferrer" target="_blank">{photo.source}</a>
     {photo.licenseUrl&&<a href={photo.licenseUrl} rel="noreferrer" target="_blank">{photo.license||"License"}</a>}
     <UnsplashPhotoCredit photo={photo}/></div>}
   </div>
   <div className="hvRate" aria-label="Rate the match">
    {(paired?[1,5]:[1,2,3,4,5]).map(n=><button key={n} disabled={busy||!visible||n===5&&!!correction.trim()} onClick={()=>void score(n)}
     aria-label={paired?n===5?"Yes, correct":"No, incorrect":n+" stars"}>{paired?n===5?"Yes":"No":n+" ★"}</button>)}
    <button disabled={!target||saving.current} onClick={()=>void score(0)}>Skip</button></div>
   <div className="hvOptions">
    <input maxLength={100} aria-label="Correction label" value={correction} placeholder="Correction (optional)" onChange={e=>setCorrection(e.target.value)}/>
    {mode==="visual"&&<button onClick={()=>setBinary(!binary)}>{binary?"1–5":"Yes / No"}</button>}
    <button disabled={!rows.length||busy} onClick={()=>void undo()}>Undo</button>
   </div>
   <div className="hvFoot"><button aria-pressed={props.listening} onClick={()=>props.listening?stop():props.listen()}>{props.listening?"Stop mic":"Start mic"}</button>
    <button onClick={props.onSound}>{props.speaker?"Mute":"Sound"}</button>
    <button aria-expanded={stats} onClick={()=>setStats(!stats)}>Knowledge</button></div>
   <small>{props.error||[last,held&&"Held-out evaluation"].filter(Boolean).join(" · ")||"Only approved subject labels are searched."}</small>
   {stats&&<section className="hvStats"><h2>Category knowledge</h2>
    <p>Last {rows.length} reviews · {visualVersion}. Coverage counts distinct subjects. Accuracy uses held-out first-choice checks. At least five checks across two subjects are needed.</p>
    <p>ACT ONE · {act.length} ratings · visible {mean("latency_ms")} · blank {mean("blank_ms")} · {act.filter(r=>r.switched).length} rejected switches · {act.filter(r=>r.repeated).length} repeats</p>
    {dashboard(rows).map(d=><button key={d.category} onClick={()=>{stop();setCategory(d.category);setStats(false);setMode("visual");begin(nextDrill(rows,catalog[d.category],target),false,"visual")}}>
     <strong>{d.category} · {d.level}</strong><span>{d.count} ratings · {d.coverage}/{d.total} topics · {d.tests} checks · {d.accuracy===null?"—":Math.round(100*d.accuracy)+"%"}</span></button>)}
   </section>}
  </div>
 </dialog>;
}
