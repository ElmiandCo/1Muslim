"use client";
import {useEffect,useRef,useState} from "react";
import styles from "./pulse.module.css";
const recorded=new Map<string,number>();
export default function PulseViewCounter({postId,viewerId,initial}:{postId:string;viewerId:string|null;initial?:number|null}){
 const root=useRef<HTMLDivElement>(null),[count,setCount]=useState<number|null>(initial??null);
 useEffect(()=>{setCount(initial??null)},[initial,postId]);
 useEffect(()=>{
  const el=root.current;if(!viewerId||!el||typeof IntersectionObserver==="undefined")return;
  const key=viewerId+":"+postId,known=recorded.get(key);
  if(known!==undefined){setCount(c=>Math.max(c??0,known));return}
  let live=true,timer:number|undefined,pending=false;
  const clear=()=>{if(timer!==undefined)window.clearTimeout(timer);timer=undefined};
  const record=async()=>{if(pending||!live||document.visibilityState!=="visible")return;pending=true;try{const r=await fetch("/api/pulse/view",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({postId})});if(!r.ok)return;const data=await r.json();if(typeof data.views==="number"&&Number.isFinite(data.views)){if(recorded.size>500)recorded.clear();recorded.set(key,data.views);if(live)setCount(data.views)}}catch{}finally{pending=false}};
  const observer=new IntersectionObserver(([entry])=>{clear();if(entry.isIntersecting&&document.visibilityState==="visible")timer=window.setTimeout(()=>void record(),1100)},{threshold:.6});
  observer.observe(el);const onVisibility=()=>{if(document.hidden)clear()};document.addEventListener("visibilitychange",onVisibility);
  return()=>{live=false;clear();observer.disconnect();document.removeEventListener("visibilitychange",onVisibility)};
 },[postId,viewerId]);
 return <div className={styles.views} ref={root} aria-label={count===null?"View count unavailable":count+" signed-in viewers"}>{count!==null&&<><svg viewBox="0 0 24 24" strokeWidth="1.7" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg><span>{count.toLocaleString()} {count===1?"view":"views"}</span></>}</div>
}
