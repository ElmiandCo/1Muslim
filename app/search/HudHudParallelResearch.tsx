"use client";
import {useEffect,useRef,useState} from "react";
import {createParallelResearch,parseParallelResearch,type ResearchTask} from "../lib/hudhud-parallel-research.mjs";
import "./hudhud-parallel-research.css";
type Options={enabled:boolean;busy:boolean;speaker:boolean;foreground:boolean;say?:(text:string)=>void};
const label=(task:ResearchTask)=>task.state==="searching"?"Finding public sources…":task.state==="ready"?(task.partial?"Partial results · ":"Ready · ")+task.sources.length+" source"+(task.sources.length===1?"":"s"):task.state==="empty"?"No sources returned":task.state==="cancelled"?"Cancelled":"Search unavailable · try again";
export function useHudHudParallelResearch(options:Options){
 const [tasks,setTasks]=useState<ResearchTask[]>([]);
 const [notice,setNotice]=useState("");
 const [wait,setWait]=useState(false);
 const [open,setOpen]=useState(false);
 const registry=useRef<ReturnType<typeof createParallelResearch>|null>(null);
 if(!registry.current)registry.current=createParallelResearch(setTasks,(url,init)=>fetch(url,init));
 const current=registry.current;
 const latest=useRef(options);latest.current=options;
 const announced=useRef(new Set<number>());
 const audio=useRef<AudioContext|null>(null);
 const soundActive=useRef(false);
 const [speakingNow,setSpeakingNow]=useState(false);
 useEffect(()=>{
  const begin=()=>{soundActive.current=true;setSpeakingNow(true)};
  const end=()=>{soundActive.current=false;setSpeakingNow(false)};
  window.addEventListener("1muslim:hudhud:user-sound-start",begin);
  window.addEventListener("1muslim:hudhud:user-sound-end",end);
  return()=>{window.removeEventListener("1muslim:hudhud:user-sound-start",begin);window.removeEventListener("1muslim:hudhud:user-sound-end",end);current.dispose();void audio.current?.close().catch(()=>{});audio.current=null};
 },[current]);
 useEffect(()=>{if(!options.foreground){setWait(false);return}const timer=setTimeout(()=>setWait(true),650);return()=>clearTimeout(timer)},[options.foreground]);
 useEffect(()=>{if(!options.speaker&&audio.current){void audio.current.close().catch(()=>{});audio.current=null}},[options.speaker]);
 const prime=()=>{
  if(!latest.current.speaker||!navigator.userActivation?.isActive||!window.AudioContext)return;
  try{audio.current??=new AudioContext();if(audio.current.state==="suspended")void audio.current.resume().catch(()=>{})}catch{}
 };
 const ding=()=>{
  const ctx=audio.current;
  if(!ctx||ctx.state!=="running"||!latest.current.speaker)return;
  try{
   const tone=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
   tone.type="sine";tone.frequency.setValueAtTime(660,now);tone.frequency.setValueAtTime(880,now+.09);
   gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.028,now+.018);gain.gain.exponentialRampToValueAtTime(.0001,now+.19);
   tone.connect(gain);gain.connect(ctx.destination);tone.onended=()=>{tone.disconnect();gain.disconnect()};tone.start(now);tone.stop(now+.2);
  }catch{}
 };
 const busy=options.busy||speakingNow;
 useEffect(()=>{
  if(!options.enabled||!options.speaker||!options.say||busy)return;
  const item=tasks.find(task=>task.state==="ready"&&!announced.current.has(task.id));
  if(!item)return;
  const timer=setTimeout(()=>{
   const now=latest.current;
   if(!now.enabled||!now.speaker||now.busy||soundActive.current||document.hidden||!now.say||!current.snapshot().some(task=>task.id===item.id&&task.state==="ready"))return;
   announced.current.add(item.id);ding();
   now.say((item.partial?"I have partial research results. ":"Your research is ready. ")+"I found "+item.sources.length+" public source"+(item.sources.length===1?"":"s")+" for "+item.query+".");
  },900);
  return()=>clearTimeout(timer);
 },[tasks,busy,options.enabled,options.speaker,current]);
 function command(words:string){
  const action=parseParallelResearch(words);
  if(!action||!latest.current.enabled)return false;
  setOpen(true);prime();
  if(action.kind==="start"){
   const result=current.start(action.query,action.vertical);
   setNotice(result==="started"?"You can keep talking with me.":result==="duplicate"?"Already looking for those sources.":result==="full"?"Two searches are running. Finish or cancel one first.":"Use a short public research topic.");
  }else if(action.kind==="cancel"){current.cancel();setNotice("Background searches cancelled.")}
  else if(action.kind==="clear"){current.clear();setNotice("")}
  else if(action.kind==="invalid")setNotice("Use a public research topic of 2–90 characters.");
  else setNotice(current.snapshot().length?"":"No background research yet.");
  return true;
 }
 const running=tasks.filter(task=>task.state==="searching").length;
 return {tasks,running,notice,open,wait:options.enabled&&wait,command,prime,toggle:()=>setOpen(value=>!value),cancel:()=>{current.cancel();setNotice("Background searches cancelled.")},clear:()=>{current.clear();setNotice("")}};
}
type Research=ReturnType<typeof useHudHudParallelResearch>;
export default function HudHudParallelResearch({research,compact}:{research:Research;compact:boolean}){
 const {tasks,running,notice,open,wait,toggle,cancel,clear,prime}=research;
 if(!tasks.length&&!notice&&!wait)return null;
 const ready=tasks.filter(task=>task.state==="ready").length;
 return <section className="hhParallelResearch" data-compact={compact} aria-label="HudHud background research" onPointerDown={prime}>
  <button className="hhParallelSummary" type="button" onClick={toggle} aria-expanded={open&&!compact}>
   <i aria-hidden="true" data-running={Boolean(running||wait)}/><span>{running?running+" background search"+(running===1?"":"es")+" running":wait?"Working on your request…":ready?ready+" research result"+(ready===1?"":"s")+" ready":"HudHud research"}</span><span aria-hidden="true">{open&&!compact?"−":"+"}</span>
  </button>
  <span className="hhParallelSr" role="status" aria-live="polite">{tasks.map(task=>task.query+": "+label(task)).join(". ")||notice||(wait?"Working on your request":"")}</span>
  {open&&!compact&&<div className="hhParallelDetails">
   {notice&&<p>{notice}</p>}{running>0&&<p>What else would you like to ask while I work?</p>}
   {tasks.map(task=><article key={task.id}><strong dir="auto">{task.query}</strong><small>{label(task)}</small>
    {task.state==="ready"&&<div className="hhParallelSources">{task.sources.map(source=><a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer"><span>{source.title}</span><small>{source.host} ↗</small></a>)}</div>}
   </article>)}
   <div className="hhParallelActions">{running>0&&<button type="button" onClick={cancel}>Cancel searches</button>}{tasks.some(task=>task.state!=="searching")&&<button type="button" onClick={clear}>Clear finished</button>}</div>
  </div>}
 </section>;
}
