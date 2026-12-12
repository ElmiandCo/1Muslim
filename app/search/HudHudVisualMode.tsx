"use client";
import {useEffect,useLayoutEffect,useRef,useState,type MutableRefObject} from "react";
import {createPortal} from "react-dom";
import {createClient} from "../../utils/supabase/client";
import {catalog,concepts,dashboard,detectionDelay,nextDrill,publicTarget,voiceScore,visualVersion,type Review} from "../lib/hudhud-visual-training";
import {currentHudHudVisibleScene,type HudHudVisibleScene} from "../lib/hudhud-live-screen-context";
import HudHudNanoOrb from "../components/HudHudNanoOrb";
import HudHudLiveColorStage from "../components/HudHudLiveColorStage";
import HudHudUserIntentCanvas from "./HudHudUserIntentCanvas";
import {correctionOptions,heldOutStats,liveVisualIntent,suggestedContext,timingStats,type Timing} from "../lib/hudhud-visual-learning";
import type {HudHudColorCue} from "../lib/hudhud-live-color-intent";
import type {VisualUsage} from "../../lib/server/hudhud-visual-feedback";
import {decodeHomePhoto,photoInView} from "../lib/hudhud-rendered-photo";
import {UnsplashPhotoCredit} from "../components/UnsplashPhotoCredit";
import {clearVisualCache} from "./useHudHudTopicImages";
import type {ImageSearchResult} from "../../lib/server/one-muslim-image-search";
import "./hudhud-visual-mode.css";

type Photo=ImageSearchResult&{candidate:string;ticket:string};
type Mode="visual"|"act";
export type VisualSpeech=MutableRefObject<((text:string,final:boolean)=>void)|null>;
type Props={userId:string;night:boolean;listening:boolean;speaker:boolean;onSound:()=>void;
 listen:()=>void;pause:()=>void;silence:()=>void;say:(text:string)=>void;channel:VisualSpeech;error:string};
type Status={pending:number;version:string;revision:string;canRollback:boolean;updated:string|null};
type SearchDiagnostics={returned:number;eligible:number;rightsExcluded:number;checked:number;verified:number;incomplete:boolean;source?:{ranked:number;approved:number;exactDevice:number;discovery:number;braveUnavailable:boolean}|null};
type Result={diagnostics?:SearchDiagnostics;owner?:boolean;rows:Review[];photos:Photo[];held:boolean;more:boolean;status:Status;saved?:string;usage?:VisualUsage;path:"cold"|"cache";revision:string};
const endpoint="/api/admin/hudhud-visual";
const expired="Session expired. Please sign in again.";
async function api(body?:Record<string,unknown>,signal?:AbortSignal){
 const response=await fetch(endpoint+(body?"":"?history"),{cache:"no-store",signal,
  ...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>null);
 if(response.status===403)throw Error(expired);
 if(!response.ok||!data)throw Error(data?.error||"Unable to reach the visual lab.");
 return data as Result;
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
   setNotice("Saved · Open Test Mode to update rankings");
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

type Run=Timing&{id:string;started:number;subject:string};
type Slide={photo:Photo;round:string;target:string;held:boolean;saved?:string;run:Run;score:number;correction:string;better:string};
const clock=(n:number|null|undefined)=>n==null?"—":n+" ms";
const emptyUsage:VisualUsage={checks:0,lookups:0,tokens:0,estimate:0,incomplete:false};
const emptyStatus:Status={pending:0,version:"baseline",revision:"",updated:null,canRollback:false};
const gradeNames=["","Irrelevant","Wrong image","Partial fit","Strong reserve","Preferred"];
function Studio(props:Props&{close:()=>void}){
 const [mode,setMode]=useState<Mode>("visual"),[night,setNight]=useState(props.night);
 const [rows,setRows]=useState<Review[]>([]),[category,setCategory]=useState("All");
 const [target,setTarget]=useState(""),[draft,setDraft]=useState(""),[caption,setCaption]=useState("");
 const [status,setStatus]=useState("Choose a subject or start a drill."),[correction,setCorrection]=useState("");
 const [busy,setBusy]=useState(false),[visible,setVisible]=useState(false);
 const [photo,setPhoto]=useState<Photo|null>(null),[held,setHeld]=useState(false);
 const [stats,setStats]=useState(false),[binary,setBinary]=useState(false);
 const [diagnostics,setDiagnostics]=useState<SearchDiagnostics[]>([]);
 const [color,setColor]=useState<HudHudColorCue|null>(null),[grade,setGrade]=useState(0),[better,setBetter]=useState("");
 const [saved,setSaved]=useState<string>(),[editing,setEditing]=useState(false);
 const [release,setRelease]=useState(emptyStatus),[usage,setUsage]=useState(emptyUsage);
 const [slides,setSlides]=useState<Slide[]>([]),[sample,setSample]=useState<Run|null>(null);
 const store="1muslim:visual-metrics:v2:"+props.userId;
 const [samples,setSamples]=useState<Run[]>(()=>{
  try{const saved=JSON.parse(localStorage.getItem(store)||"[]");return Array.isArray(saved)?saved.slice(-300):[]}catch{return []}
 });
 const frame=useRef<HTMLDivElement>(null),mic=useRef<number|null>(null),run=useRef<Run|null>(null);
 const dialog=useRef<HTMLDialogElement>(null),round=useRef(""),request=useRef<AbortController|null>(null);
 const pool=useRef<Photo[]>([]),tried=useRef(new Set<string>()),phase=useRef(0),more=useRef(false);
 const locked=useRef(""),pending=useRef(""),timer=useRef(0),alive=useRef(true),saving=useRef(false);
 const previous=useRef(""),switched=useRef(false),repeated=useRef(false),isDrill=useRef(false);
 const speech=useRef<(text:string,final:boolean)=>void>(()=>{});
 const controls=useRef(props);controls.current=props;
 const items=category==="All"?concepts:catalog[category];
 const [last,setLast]=useState("");
 const correcting=(grade===2||grade===3)&&(!saved||editing);
 const act=mode==="act";
 useEffect(()=>{
  if(props.listening)mic.current=performance.now();
  else mic.current=null;
 },[props.listening]);
 function update(data:Result){setRows(data.rows);setRelease(data.status)}
 function timed(subject:string,kind:Timing["kind"],path:Timing["path"],started=performance.now()):Run{
  return {id:fresh(),subject,kind,path,key:"",mic:mic.current===null?null:Math.max(0,Math.round(started-mic.current)),
   request:null,decode:null,paint:null,valid:false,failure:false,started,version:release.version};
 }
 function record(t:Run){
  const measured={...t,key:[t.subject,t.kind,t.path].join(" · ")};
  run.current=measured;setSample(measured);
  // Browser drills and preview fixtures never populate production records.
  if(!["1muslim.live","1muslimlive.com"].includes(location.hostname)||document.hidden)return;
  setSamples(old=>[...old.filter(row=>row.id!==t.id),measured].slice(-300));
 }
 useEffect(()=>{try{localStorage.setItem(store,JSON.stringify(samples))}catch{}},[store,samples]);
 function fail(reason:string){
  if(run.current&&act)record({...run.current,failure:true,valid:false});
  setVisible(false);setBusy(false);setStatus(reason);
 }
 function resetRating(){setGrade(0);setSaved(undefined);setEditing(false);setBetter("");setCorrection("")}
 function remember(){
  if(!photo||!visible||!run.current)return;
  const slide={photo,round:round.current,target,held,saved,run:run.current,score:grade,correction,better};
  setSlides(old=>[...old.slice(-29),slide]);
 }
 function reset(){
  clearTimeout(timer.current);pending.current="";locked.current="";
  request.current?.abort();round.current=fresh();pool.current=[];tried.current.clear();phase.current=0;more.current=false;
  setPhoto(null);setColor(null);setVisible(false);setTarget("");setDiagnostics([]);resetRating();setHeld(false);setBusy(false);
  run.current=null;setSample(null);
 }
 function stop(){clearTimeout(timer.current);pending.current="";props.pause();props.silence();setCaption("")}
 useLayoutEffect(()=>{
  alive.current=true;
  const node=dialog.current!;node.showModal();
  props.channel.current=(text,final)=>speech.current(text,final);
  void api().then(data=>{if(alive.current&&!saving.current)update(data)}).catch(e=>{if(alive.current)setStatus(message(e))});
  const hide=()=>{if(document.hidden){clearTimeout(timer.current);pending.current="";controls.current.pause();setCaption("");request.current?.abort()}};
  document.addEventListener("visibilitychange",hide);
  return()=>{
   alive.current=false;props.channel.current=null;clearTimeout(timer.current);request.current?.abort();
   document.removeEventListener("visibilitychange",hide);controls.current.pause();controls.current.silence();node.close();
  };
 },[]);
 async function nextPhoto(subject:string,key:string,roundMode:Mode=mode){
  if(!alive.current||round.current!==key||!run.current)return;
  setVisible(false);setPhoto(null);resetRating();setBusy(true);setStatus("Checking sources…");
  const timing=run.current;
  const controller=new AbortController();request.current?.abort();request.current=controller;
  const timeout=setTimeout(()=>controller.abort(),24500);
  try{
   while(!pool.current.length&&phase.current<3){
    const pass=phase.current++;
    if(pass===1&&!more.current)continue;
    if(timing.request===null)timing.request=Math.round(performance.now()-timing.started);
    const data=await api({op:"find",mode:roundMode,round:key,target:subject,drill:isDrill.current,more:pass===1,expanded:pass===2},controller.signal);
    if(controller.signal.aborted||round.current!==key||request.current!==controller)return;
    timing.path=data.path;timing.version=data.revision;
    if(data.diagnostics)setDiagnostics(old=>[...old.slice(-5),data.diagnostics!]);
    const u=data.usage;
    if(u)setUsage(old=>({checks:old.checks+u.checks,lookups:old.lookups+u.lookups,tokens:old.tokens+u.tokens,
     estimate:old.estimate+u.estimate,incomplete:old.incomplete||u.incomplete}));
    setHeld(data.held);more.current=data.more;
    pool.current=data.photos.filter(p=>!tried.current.has(p.candidate));
   }
   const candidate=pool.current.shift();
   if(!candidate){fail("No eligible image passed the source and visual checks. Retry or skip.");return}
   tried.current.add(candidate.candidate);
   setPhoto(candidate);setStatus("Decoding image…");
  }catch(e){
   if(round.current===key&&alive.current&&request.current===controller)fail(controller.signal.aborted?"Interrupted. Retry or skip.":message(e));
  }finally{clearTimeout(timeout);if(round.current===key&&alive.current&&request.current===controller)setBusy(false)}
 }
 function begin(subject:string,spoken=false,roundMode:Mode=mode,started=performance.now(),cue?:HudHudColorCue){
  if(!subject||saving.current)return;
  const changed=Boolean(locked.current&&locked.current!==subject&&visible);
  remember();reset();switched.current=changed;isDrill.current=spoken;
  locked.current=subject;setTarget(subject);setDraft("");setStats(false);
  run.current=timed(subject,cue?"color":"image",cue?"local":"cold",started);
  if(cue){setColor(cue);setStatus("Showing "+cue.name);return}
  void nextPhoto(subject,round.current,roundMode);
 }
 function drill(list=rows){begin(nextDrill(list,items,target),true)}
 function alternate(){
  if(!photo||!target||busy)return;
  remember();switched.current=false;run.current=timed(target,"image","warm");
  void nextPhoto(target,round.current);
 }
 function back(){
  const slide=slides.at(-1);
  if(!slide||saving.current)return;
  reset();setSlides(old=>old.slice(0,-1));setStats(false);
  locked.current=slide.target;round.current=slide.round;isDrill.current=slide.held;
  tried.current.add(slide.photo.candidate);run.current=slide.run;
  setPhoto(slide.photo);setTarget(slide.target);setHeld(slide.held);setSaved(slide.saved);
  setGrade(slide.score);setCorrection(slide.correction);setBetter(slide.better);
  setStatus(slide.saved?"Saved":"Revisiting image");
 }
 function explain(value:string){setCorrection(value);setBetter(suggestedContext(value,target))}
 async function score(value:number,confirm=false){
  if(saving.current)return;
  if(!value){
   if(act){remember();reset();setCaption("");setStatus("Say another subject.")}
   else drill();
   return;
  }
  if(!target||!visible||(!photo&&!color)||saved&&!editing)return;
  if((value===2||value===3)&&!confirm){setGrade(value);setStatus("Review the correction, then save.");return}
  const key=round.current,t=run.current;
  if(!t)return;
  if(color){
   record({...t,valid:value===5,failure:value!==5});setGrade(value);setSaved("color");setEditing(false);
   setStatus("Saved on this device");return;
  }
  saving.current=true;setBusy(true);
  try{
   const data=await api({op:"rate",mode,round:key,target,id:fresh(),score:value,previous:saved,
    ticket:photo?.ticket,confirmed:confirm,correction:confirm?correction.trim():"",better:confirm&&correction.trim()?better:"",
    latency:t.paint,blank:t.paint,timing:{mic:t.mic,request:t.request,decode:t.decode,path:t.path},
    repeat:repeated.current,switched:switched.current&&value===1});
   if(!alive.current||key!==round.current)return;
   update(data);setSaved(data.saved);setEditing(false);setGrade(value);
   if(act)record({...t,valid:value===5,failure:value<4});
   setStatus("Saved");setLast(target+" · "+value+"/5");
  }catch(e){if(alive.current)setStatus(message(e))}
  finally{saving.current=false;if(alive.current)setBusy(false)}
 }
 async function change(op:"activate"|"rollback"|"undo"|"refresh"){
  if(saving.current||busy)return;
  saving.current=true;setBusy(true);
  try{
   const data=await api(op==="refresh"?undefined:{op,revision:release.revision,id:rows.find(r=>r.slide)?.id});
   if(!alive.current)return;
   update(data);
   if(op==="activate"||op==="rollback"){
    clearVisualCache(data.status.version);pool.current=[];phase.current=0;
    setStatus(op==="activate"?"Rankings updated":"Previous rankings restored");
   }else if(op==="undo"){reset();setSlides([]);setStatus("Unsaved the latest change")}
   else setStatus("Knowledge refreshed");
  }catch(e){if(alive.current)setStatus(message(e))}
  finally{saving.current=false;if(alive.current)setBusy(false)}
 }
 speech.current=(text,final)=>{
  if(saving.current)return;
  if(/^stop(?: listening)?[.!]?$/i.test(text)){stop();return}
  if(correcting){
   setCaption(text.slice(-180));
   if(final)explain((correction+" "+text).trim().slice(0,100));
   return;
  }
  const rate=voiceScore(text);
  if(rate!==null){
   clearTimeout(timer.current);pending.current="";
   if(final)void score(rate);
   return;
  }
  setCaption(text.slice(-230));
  const intent=liveVisualIntent(text);
  const topic=intent.color?.name||(concepts.includes(intent.topic)?intent.topic:"");
  if(!topic||topic===locked.current){
   clearTimeout(timer.current);pending.current="";
   if(intent.reset&&!topic){reset();setCaption("");setStatus("Cleared. Ready for a new subject.")}
   return;
  }
  if(pending.current===topic)return;
  clearTimeout(timer.current);
  const recognized=performance.now();
  // Invalidate the previous subject immediately. Only the public label
  // enters the delayed lookup. Filler words do not restart its clock.
  if(locked.current){remember();reset()}
  pending.current=topic;
  timer.current=window.setTimeout(()=>{
   if(alive.current&&pending.current===topic&&!document.hidden)speechBegin();
  },intent.color?0:detectionDelay(rows,topic,true));
  function speechBegin(){begin(topic,false,mode,recognized,intent.color||undefined)}
 };
 function painted(node:HTMLElement,key:string,t:Run){
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!alive.current||!node.isConnected||key!==round.current||document.hidden||run.current!==t)return;
   const box=node.getBoundingClientRect();
   if(!box.width||!box.height||box.bottom<=0||box.top>=innerHeight||box.right<=0||box.left>=innerWidth||
    (node instanceof HTMLImageElement&&!photoInView(node))){
    if(performance.now()-t.started<30000)painted(node,key,t);
    else fail("Move the panel into view to retry.");
    return;
   }
   setVisible(true);
   if(t.paint===null){
    if(isDrill.current&&controls.current.speaker&&t.kind==="image")controls.current.say("Is this a "+t.subject+"?");
    t.paint=Math.max(1,Math.round(performance.now()-t.started));
    if(act)record(t);
   }else setSample(t);
   setStatus(saved?"Saved":"Visible in "+clock(t.paint));
  }));
 }
 useLayoutEffect(()=>{
  if(color&&frame.current&&run.current)painted(frame.current,round.current,run.current);
 },[color]);
 useEffect(()=>{
  if(!photo||visible)return;
  const key=round.current;
  const id=setTimeout(()=>{if(round.current===key&&!document.hidden)void nextPhoto(target,key)},8500);
  return()=>clearTimeout(id);
 },[photo,visible,target]);
 const show=async(img:HTMLImageElement,candidate:Photo,key:string)=>{
  const t=run.current;
  const decoded=await decodeHomePhoto(img,img.src);
  if(!t||!alive.current||key!==round.current||!img.isConnected||run.current!==t)return;
  if(!decoded){void nextPhoto(target,key);return}
  if(t.paint===null)t.decode=Math.round(performance.now()-t.started);
  repeated.current=previous.current===candidate.candidate;previous.current=candidate.candidate;
  img.style.opacity="1";
  painted(img,key,t);
 };
 const paired=act||binary||!!color;
 const timing=sample&&timingStats(samples,sample.key);
 const checks=heldOutStats(rows,release.version),baseline=heldOutStats(rows,"baseline");
 const accuracy=(result:typeof checks)=>result.accuracy===null?"—":result.accuracy+"%";
 const version=release.version.slice(0,8);

 return <dialog className="hvStudio" ref={dialog} data-visual-night={night} aria-label="HudHud Test Mode" onCancel={e=>{e.preventDefault();props.close()}}>
  <div className="hvShell">
   <header><strong>HudHud <small>Test Mode</small></strong>
    <button onClick={()=>setNight(!night)}>{night?"Day":"Night"}</button>
    <button onClick={props.close}>Exit</button></header>
   <nav aria-label="Test mode">{(["visual","act"] as const).map(m=>
    <button key={m} disabled={busy&&saving.current} aria-pressed={mode===m} onClick={()=>{
     stop();reset();setMode(m);setStats(false);setSlides([]);setStatus(m==="act"?"Start the mic and describe a subject.":"Choose a subject or start a drill.");
    }}>{m==="visual"?"Visual Intelligence":"Act First"}</button>)}</nav>
   <section className="hvPrompt">
    {!act&&<><form onSubmit={e=>{e.preventDefault();const topic=publicTarget(draft);if(topic)begin(topic);else setStatus("Choose a supported public subject below.")}}>
      <input list="hvTopics" aria-label="Search public subjects" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Search a subject…"/>
      <datalist id="hvTopics">{items.map(item=><option key={item}>{item}</option>)}</datalist>
      <button>Search</button></form>
     <div className="hvOptions"><select aria-label="Category" value={category} onChange={e=>{setCategory(e.target.value);setDraft("")}}>
      {["All",...Object.keys(catalog)].map(k=><option key={k}>{k}</option>)}</select>
      <select aria-label="Subject" value={items.includes(target)?target:""} onChange={e=>begin(e.target.value)}>
       <option value="">Subject</option>{items.map(t=><option key={t}>{t}</option>)}</select>
      <button onClick={()=>drill()}>Drill</button></div></>}
    <div className="hvTarget"><strong>{target||"Ready"}</strong><span role="status">{status}</span></div>
   </section>
   <section className="hvPanes" data-night={night}>
    <div className="hvWords" aria-live="off">
     <HudHudNanoOrb listening={props.listening} userSpeaking={!!caption&&props.listening} transcript={caption} processing={busy} className="hvOrb"/>
     {caption?<HudHudUserIntentCanvas text={caption} raw={caption} active/>:
      <span>{act?"Try “The topic is red”":target||"Choose a subject or speak"}</span>}
    </div>
    <div className="hvFrame" ref={frame}>
     {color&&<HudHudLiveColorStage cue={color} onExplore={()=>begin(color.name,false,mode,performance.now(),{...color})}/>}
     {photo&&<img key={photo.ticket} alt={visible?photo.title:""} src={photo.imageUrl} referrerPolicy="no-referrer" decoding="async"
      onLoad={event=>void show(event.currentTarget,photo,round.current)} onError={()=>void nextPhoto(target,round.current)}/>}
     {!visible&&!color&&<span className="hvEmpty">{busy?"Checking…":photo?"Loading…":act?"Listening for a public subject":"No image selected"}</span>}
     {photo&&visible&&<div className="hvCredit"><a href={photo.pageUrl} rel="noreferrer" target="_blank">{photo.source}</a>
      {photo.licenseUrl&&<a href={photo.licenseUrl} rel="noreferrer" target="_blank">{photo.license||"License"}</a>}
      <UnsplashPhotoCredit photo={photo}/></div>}
    </div>
   </section>
   {act&&<section className="hvTiming" aria-label="Act First timing">
    <strong>{sample?.subject||"Topic to visible"} · {clock(sample?.paint)}</strong>
    <small>{sample?.kind} {sample?.path} · Mic to topic {clock(sample?.mic)} · Request +{clock(sample?.request)} · Decode +{clock(sample?.decode)}</small>
    <small>Best {clock(timing?.fastest)} · Median {clock(timing?.median)} · p95 {clock(timing?.p95)} · {timing?.failures||0} failed · {timing?.count||0} confirmed here</small>
   </section>}
   <div className="hvRate" aria-label="Rate the match">
    {slides.length>0&&<button aria-label="Back to previous slide" disabled={busy&&saving.current} onClick={back}>←</button>}
    {saved&&!editing?<button className="hvSaved" disabled={busy} onClick={()=>setEditing(true)}>✓ Saved · Edit</button>:
     <select aria-label="Rate the image" value={grade||""} disabled={busy||!visible}
      onChange={e=>{const n=Number(e.target.value);if(n>=1&&n<=5)void score(n)}}>
      <option value="">Rate image ★</option>
      {(paired?[1,5]:[1,2,3,4,5]).map(n=><option key={n} value={n}>{paired?n===5?"Yes · correct":"No · incorrect":n+" ★ · "+gradeNames[n]}</option>)}
     </select>}
    {target&&!visible&&!photo&&!busy&&<button type="button" onClick={()=>begin(target,isDrill.current)}>Retry</button>}
    <button disabled={busy&&saving.current} onClick={()=>void score(0)}>{saved?"Next →":"Skip →"}</button>
   </div>
   {correcting&&<section className="hvCorrection">
    <label>{gradeNames[grade]} · Describe the mismatch
     <input maxLength={100} aria-label="Correction" value={correction} placeholder="Type or speak a correction" onChange={e=>explain(e.target.value)}/>
    </label>
    <label>{grade===3?"Prefer this photo for":"Actual subject"}
     <select value={better} disabled={!correction.trim()} onChange={e=>setBetter(e.target.value)}>
      <option value="">Exclude for {target} only</option>
      {correctionOptions(target).map(item=><option key={item}>{item}</option>)}
     </select>
    </label>
    <small>Exclude for {target}{grade===3&&better?" · Prefer only when eligible for "+better:""}</small>
    <button disabled={busy} onClick={()=>void score(grade,true)}>Confirm and save</button>
   </section>}
   {photo&&visible&&<button className="hvAlternate" disabled={busy} onClick={alternate}>Another image</button>}
   <div className="hvFoot"><button aria-pressed={props.listening} onClick={()=>props.listening?stop():props.listen()}>{props.listening?"Stop mic":"Start mic"}</button>
    <button onClick={props.onSound}>{props.speaker?"Mute":"Sound"}</button>
    </div>
   <small>{props.error||[last,held&&"Held-out evaluation"].filter(Boolean).join(" · ")||"Only approved public subjects are searched."}</small>
   <details className="hvAdvanced"><summary>Advanced · owner controls</summary>
   <div className="hvOptions">
    {!act&&!correcting&&<button onClick={()=>setBinary(!binary)}>{binary?"1–5":"Yes / No"}</button>}
    <button disabled={!rows.some(r=>r.slide)||busy} onClick={()=>void change("undo")}>Undo</button>
    <button aria-expanded={stats} onClick={()=>setStats(!stats)}>Knowledge</button>
   </div>
   <section className="hvRelease">
    <div><strong>Visual rankings</strong><small>Active {version} · {release.pending} pending</small></div>
    <button disabled={busy||!release.pending} onClick={()=>void change("activate")}>Update Intelligence</button>
    <small>Updated {release.updated?new Date(release.updated).toLocaleString():"—"} · Held-out accuracy {accuracy(checks)} ({checks.count})</small>
    <button disabled={busy||!release.canRollback} onClick={()=>void change("rollback")}>Roll back</button>
    <small>Session · {usage.lookups} searches · {usage.checks} visual checks · {usage.tokens} tokens · Estimated checks {usage.incomplete?"partial ":""}{"$"+usage.estimate.toFixed(5)}</small>
   </section>
   {diagnostics.length>0&&<section className="hvDiagnostics" aria-label="Image retrieval diagnostics">{diagnostics.map((d,i)=><small key={i}>Pass {i+1}: {d.returned} returned · {d.eligible} eligible · {d.rightsExcluded} rights exclusions · {d.checked} checked · {d.verified} verified{d.incomplete?" · verification incomplete":""}{d.source?" · "+d.source.exactDevice+" exact-source matches · "+d.source.discovery+" discovery matches"+(d.source.braveUnavailable?" · Brave unavailable":""):""}</small>)}</section>}
   {stats&&<section className="hvStats"><h2>Category knowledge</h2>
    <button disabled={busy} onClick={()=>void change("refresh")}>Refresh Knowledge</button>
    <p>Last {rows.length} reviews · {visualVersion}. Accuracy uses held-out first choices. Timings are grouped by subject and cache state on this device. Only confirmed matches count toward records.</p>
    <p>Baseline · {accuracy(baseline)} ({baseline.count}) · Median {clock(baseline.median)} · p95 {clock(baseline.p95)}</p>
    {release.version!=="baseline"&&<p>Active · {accuracy(checks)} ({checks.count}) · Median {clock(checks.median)} · p95 {clock(checks.p95)}</p>}
    {dashboard(rows).map(d=><button key={d.category} onClick={()=>{stop();reset();setSlides([]);setCategory(d.category);setStats(false);setMode("visual");begin(nextDrill(rows,catalog[d.category],target),false,"visual")}}>
     <strong>{d.category} · {d.level}</strong><span>{d.count} ratings · {d.coverage}/{d.total} topics · {d.tests} checks · {d.accuracy===null?"—":Math.round(100*d.accuracy)+"%"}</span></button>)}
   </section>}
   </details>
  </div>
 </dialog>;
}
