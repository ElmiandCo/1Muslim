"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import Link from "next/link";
import {parseQuranVerseKey,type HomeQuranNarrationState} from "../lib/quran-verse-navigation";
import {HUDHUD_CHAPTER_ATTRIBUTION} from "../lib/hudhud-quran-chapter";
import {homeQuranVisibleKeyAt,isHomeQuranBrowseGesture,homeQuranScrollEvent,homeQuranSourceHighlight,parseHomeQuranChapter,type HomeQuranChapter,type HomeQuranSourceBoundary} from "../lib/hudhud-home-quran-reader";

type Props={
 narration:HomeQuranNarrationState;
 /** Optional, exact source range from a real audio boundary; never inferred from time. */
 sourceBoundary?:HomeQuranSourceBoundary|null;
 onBrowseStart:()=>void;
 onBrowse:(key:string)=>void;
 onPlay:()=>void;
 onPause:()=>void;
 onAcceptOverview:()=>void;
 onClose:()=>void;
 onOpenLibrary:()=>void;
};

/** Presentation only. Lab owns the parent narration/audio lifecycle. The
 * parent must cancel the actual audio on browse, pause, close and navigation;
 * use the reducer's token to reject callbacks from a previous playback.
 * This component never plays, recites, starts a mic, or fabricates highlights.
 */
export default function HudHudContinuousQuranReader(props:Props){
 const {narration,sourceBoundary,onBrowseStart,onBrowse,onPlay,onPause,onAcceptOverview,onClose,onOpenLibrary}=props;
 const chapter=parseQuranVerseKey(narration.visibleKey)?.chapter??0;
 const [result,setResult]=useState<{chapter:number;data:HomeQuranChapter|null;failed:boolean}|null>(null);
 const [retry,setRetry]=useState(0);
 const viewport=useRef<HTMLDivElement>(null);
 const nodes=useRef(new Map<string,HTMLElement>());
 const reported=useRef<string|null>(null);
 const positionedData=useRef<HomeQuranChapter|null>(null);
 const expectedScroll=useRef<number|null>(null);
 const lastScroll=useRef<number|null>(null);
 const pauseRequestedFor=useRef<number|null>(null);
 const touchOrigin=useRef<{x:number;y:number}|null>(null);
 const data=result?.chapter===chapter?result.data:null;
 const failed=result?.chapter===chapter&&result.failed;
 useEffect(()=>{
  if(!chapter)return;
  const controller=new AbortController();
  setResult(null);
  void (async()=>{
   try{
    const response=await fetch("/api/hudhud/quran-chapter?chapter="+chapter+"&translation="+HUDHUD_CHAPTER_ATTRIBUTION.edition,{signal:controller.signal});
    if(!response.ok)throw Error("Source unavailable");
    const parsed=parseHomeQuranChapter(await response.json(),chapter);
    if(!parsed)throw Error("Incomplete chapter");
    if(!controller.signal.aborted)setResult({chapter,data:parsed,failed:false});
   }catch{
    if(!controller.signal.aborted)setResult({chapter,data:null,failed:true});
   }
  })();
  return ()=>controller.abort();
 },[chapter,retry]);

 useLayoutEffect(()=>{
  const box=viewport.current,row=nodes.current.get(narration.visibleKey);
  if(positionedData.current!==data){
   positionedData.current=data;
   reported.current=null;
   expectedScroll.current=null;
   lastScroll.current=box?.scrollTop??null;
  }
  if(!data||!box||!row||reported.current===narration.visibleKey)return;
  const desired=box.scrollTop+row.getBoundingClientRect().top-box.getBoundingClientRect().top-box.clientTop;
  const target=Math.max(0,Math.min(desired,box.scrollHeight-box.clientHeight));
  if(Math.abs(box.scrollTop-target)>=1){
   box.scrollTop=target;
   // The browser may round the assigned offset; use the real value.
   expectedScroll.current=box.scrollTop;
  }else expectedScroll.current=null;
  lastScroll.current=box.scrollTop;
  reported.current=narration.visibleKey;
 },[data,narration.visibleKey]);

 // A manual gesture cancels suppression before the browser moves the viewport.
 // Keyboard/assistive/scrollbar scrolling is also handled by onScroll.
 function pauseForBrowse(){
  if((narration.phase==="playing"||narration.phase==="starting")&&pauseRequestedFor.current!==narration.token){
   pauseRequestedFor.current=narration.token;
   onBrowseStart();
  }
 }
 function beginBrowse(){
  expectedScroll.current=null;
  pauseForBrowse();
 }
 function scrolled(){
  const box=viewport.current;
  if(!box||!data)return;
  const actual=box.scrollTop;
  const event=homeQuranScrollEvent(lastScroll.current,expectedScroll.current,actual);
  if(!Number.isFinite(actual))return;
  lastScroll.current=actual;
  expectedScroll.current=null;
  if(event!=="browse")return;
  pauseForBrowse();
  const line=box.getBoundingClientRect().top+box.clientTop+1;
  const key=homeQuranVisibleKeyAt(data.verses.length,index=>{
   const row=data.verses[index];
   const rect=nodes.current.get(row.key)?.getBoundingClientRect();
   return rect?{key:row.key,bottom:rect.bottom}:null;
  },line);
  if(key&&key!==reported.current){
   reported.current=key;
   onBrowse(key);
  }
 }
 function sourceText(verse:HomeQuranChapter["verses"][number],language:"ar"|"en"){
  const range=homeQuranSourceHighlight(narration,verse,language,sourceBoundary);
  return range?<>{range[0]}<mark style={{color:"inherit",background:"color-mix(in srgb, #50b985 25%, transparent)",borderRadius:3}}>{range[1]}</mark>{range[2]}</>:language==="ar"?verse.arabic:verse.english;
 }
 if(!chapter)return null;
 const playing=narration.phase==="playing"||narration.phase==="starting";
 const control={background:"transparent",border:0,color:"inherit",cursor:"pointer",minWidth:44,minHeight:44} as const;
 return <section aria-label="Qur’an continuous reader" onClick={event=>event.stopPropagation()} style={{display:"flex",flexDirection:"column",gap:2,minWidth:0}}>
  <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
   <span style={{fontSize:13}}>Surah {chapter} · Ayah {parseQuranVerseKey(narration.visibleKey)?.verse}</span>
   <button type="button" aria-label="Close Qur’an presentation" onClick={onClose} style={{...control,fontSize:18}}>×</button>
  </header>
  {data?<div ref={viewport} role="region" aria-label="Scroll verses within current surah" tabIndex={0}
   onScroll={scrolled}
   onWheel={event=>{if(!event.ctrlKey&&!event.metaKey&&isHomeQuranBrowseGesture(event.deltaX,event.deltaY))beginBrowse()}}
   onTouchStart={event=>{const t=event.touches.length===1?event.touches[0]:null;touchOrigin.current=t?{x:t.clientX,y:t.clientY}:null}}
   onTouchMove={event=>{if(event.touches.length!==1){touchOrigin.current=null;return}const t=event.touches[0],origin=touchOrigin.current;if(t&&origin&&isHomeQuranBrowseGesture(t.clientX-origin.x,t.clientY-origin.y,4))beginBrowse()}}
   onTouchEnd={()=>{touchOrigin.current=null}} onTouchCancel={()=>{touchOrigin.current=null}}
   onKeyDown={event=>{if(["ArrowDown","ArrowUp","PageDown","PageUp","Home","End"," "].includes(event.key))beginBrowse()}}
   style={{height:"clamp(180px, 42dvh, 400px)",overflowY:"auto",overscrollBehaviorY:"contain",overflowAnchor:"none",scrollBehavior:"auto",paddingInline:8}}>
   {data.verses.map((verse,i)=><article key={verse.key}
    ref={node=>{if(node)nodes.current.set(verse.key,node);else nodes.current.delete(verse.key)}}
    aria-current={narration.visibleKey===verse.key?"true":undefined}
    style={{boxSizing:"border-box",minHeight:i===data.verses.length-1?"100%":undefined,borderBottom:i<data.verses.length-1?"1px solid color-mix(in srgb, currentColor 18%, transparent)":undefined,paddingBlock:"10px"}}>
    <div style={{fontSize:12,opacity:.72,textAlign:"center"}}>{verse.key}</div>
    <p lang="ar" dir="rtl" style={{textAlign:"center",fontSize:"clamp(24px, 5vw, 34px)",lineHeight:1.85,whiteSpace:"pre-wrap",margin:"2px 0"}}>{sourceText(verse,"ar")}</p>
    <p lang="en" dir="ltr" style={{textAlign:"center",fontSize:16,lineHeight:1.5,whiteSpace:"pre-wrap",margin:"2px 0"}}>{sourceText(verse,"en")}</p>
   </article>)}
  </div>:failed?<div role="alert">Verified chapter text is unavailable. <button type="button" onClick={()=>setRetry(v=>v+1)}>Retry</button></div>:<div role="status">Loading verified chapter…</div>}
  {data&&<small style={{fontSize:11,textAlign:"center"}}><a href={data.translation.publisherUrl} style={{color:"inherit"}}>{data.translation.credit}</a> · Arabic source: AlQuran Cloud</small>}
  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
   <span style={{flex:1,fontSize:12}} aria-live="polite">{narration.phase==="paused"?"I can wait while you read.":narration.phase==="completed"?"Narration completed.":narration.phase==="overview-offer"?"Would you like a fresh overview?":""}</span>
   {narration.phase==="overview-offer"?<button type="button" disabled={!data} onClick={onAcceptOverview} style={control}>Fresh overview</button>:
    <button type="button" disabled={!data&&!playing} aria-label={playing?"Pause HudHud narration":narration.phase==="paused"?"Resume HudHud narration":"Play HudHud narration"} onClick={playing?onPause:onPlay} style={{...control,minWidth:56,minHeight:56,fontSize:30,opacity:!data&&!playing?0.45:1}}>{playing?"Ⅱ":"▶"}</button>}
   <div style={{flex:1,textAlign:"right"}}>
    <Link href={"/quran-library?verse="+encodeURIComponent(narration.visibleKey)} onClick={onOpenLibrary} aria-label="Open current verse in full Qur’an Library" style={{...control,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:23,textDecoration:"none"}}>↗</Link>
   </div>
  </div>
 </section>;
}
