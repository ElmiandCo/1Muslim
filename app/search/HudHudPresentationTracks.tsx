"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {hudHudNarrationSections,type HudHudTrackEntry} from "../lib/hudhud-independent-presentation-tracks";
import type {HudHudStoryScene} from "../lib/hudhud-storyboard";
import "./hudhud-presentation-tracks.css";
import HudHudNarrationBackdrop,{type NarrationPhoto} from "./HudHudNarrationBackdrop";

export function HudHudVisualTrack({entries,activeId,onSelect,onPlay,onAuto,onError,onGrid,gridOpen=false,onRotate,onTogglePlayback,playing=false,onRestart,onInteraction,onExport,exportBusy=false,exportStatus="",exportHold=false,exportDownload,onDownloadSaved}:{
 entries:readonly HudHudTrackEntry[];activeId:string|null;onSelect:(entry:HudHudTrackEntry)=>void;
 onPlay?:(entry:HudHudTrackEntry)=>void;onAuto?:()=>void;onError?:(src:string)=>void;
 onGrid?:()=>void;gridOpen?:boolean;onRotate?:()=>void;onTogglePlayback?:()=>void;playing?:boolean;
 onRestart?:()=>void;onInteraction?:()=>void;onExport?:()=>void;exportBusy?:boolean;exportStatus?:string;exportHold?:boolean;
 exportDownload?:{url:string;name:string}|null;onDownloadSaved?:()=>void;
}){
 const [expanded,setExpanded]=useState(false);
 const rail=useRef<HTMLDivElement>(null),selected=useRef<HTMLButtonElement>(null);
 const manualUntil=useRef(0);
 const index=entries.findIndex(entry=>entry.id===activeId);
 useEffect(()=>{
  if(!expanded||Date.now()<manualUntil.current)return;
  const row=rail.current,item=selected.current;if(!row||!item)return;
  const a=row.getBoundingClientRect(),b=item.getBoundingClientRect();
  if(b.left<a.left||b.right>a.right)row.scrollTo({left:row.scrollLeft+(b.left+b.width/2)-(a.left+a.width/2),
   behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
 },[activeId,expanded]);
 if(!entries.length)return null;
 const move=(step:number)=>{
  const next=Math.max(0,Math.min(entries.length-1,index<0?(step>0?0:entries.length-1):index+step));
  manualUntil.current=Date.now()+3500;onSelect(entries[next]);
 };
 return <aside className="hhVisualTrack" aria-label="Independent visual segments" data-expanded={expanded?"true":"false"} data-grid-open={gridOpen} data-export-busy={exportBusy||exportHold}
   onPointerDown={event=>{event.stopPropagation();onInteraction?.()}} onTouchStart={event=>event.stopPropagation()}
   onTouchEnd={event=>event.stopPropagation()} onFocusCapture={onInteraction} onKeyDown={event=>{event.stopPropagation();onInteraction?.()}}>
   <div className="hhVisualTrackHead">
    {onGrid&&<button type="button" className="hhVisualGrid" aria-label={gridOpen?"Close presentation grid":"Show presentation grid"} aria-expanded={gridOpen} aria-controls="hudhud-media-grid" onClick={onGrid}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg></button>}
    <button type="button" onClick={()=>setExpanded(value=>!value)} aria-expanded={expanded} aria-label={(expanded?"Hide":"Show")+" visual thumbnails, "+(index>=0?index+1+" of ":"")+entries.length+" visuals"} className="hhVisualTrackCount">
     <span>Visuals</span><strong>{index>=0?index+1+" / "+entries.length:entries.length}</strong><span aria-hidden="true">{expanded?"⌄":"›"}</span>
    </button>
    <span className="hhVisualTrackNav">
     {onRotate&&<button type="button" aria-label="Rotate both panes clockwise 90 degrees" onClick={onRotate}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 5a10 10 0 0 1 15 8m-4-3 4 3 2-4"/><rect x="3" y="9" width="12" height="11" rx="2"/></svg></button>}
     <button type="button" aria-label="Previous visual" disabled={index===0} onClick={()=>move(-1)}>‹</button>
     <button type="button" aria-label="Next visual" disabled={index===entries.length-1} onClick={()=>move(1)}>›</button>
     {onTogglePlayback?<button type="button" aria-label={playing?"Pause presentation":"Play presentation"} onClick={onTogglePlayback}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={playing?"M5 4h5v16H5zM14 4h5v16h-5z":"M6 3v18l15-9z"}/></svg></button>:index>=0&&onPlay&&<button type="button" aria-label="Start explanation at this visual" onClick={()=>onPlay(entries[index])}>▶</button>}
     {onRestart?<button type="button" aria-label="Restart presentation" onClick={()=>{manualUntil.current=0;onRestart()}}>↻</button>:onAuto&&<button type="button" aria-label="Follow HudHud's automatic visuals" onClick={()=>{manualUntil.current=0;onAuto()}}>↻</button>}
     {onExport&&<button type="button" aria-label={exportBusy?"Cancel video export":"Download presentation as video"} onClick={onExport}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{exportBusy?<path d="m6 6 12 12M18 6 6 18"/>:<><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></>}</svg></button>}
    </span>
   </div>
   {exportStatus&&<span className="hhVisualExportStatus" role="status" aria-live="polite">{exportStatus}{exportDownload&&<> <a href={exportDownload.url} download={exportDownload.name} onClick={event=>{event.stopPropagation();onDownloadSaved?.()}}>Save video</a></>}</span>}
   {expanded&&<div className="hhVisualTrackRail" ref={rail} tabIndex={0} aria-label="Scroll through visual segments"
    onWheel={()=>{manualUntil.current=Date.now()+5000;onInteraction?.()}} onTouchMove={()=>{manualUntil.current=Date.now()+5000;onInteraction?.()}}>
    {entries.map((entry,i)=><button key={entry.id} type="button" ref={entry.id===activeId?selected:undefined}
     className="hhVisualTrackTile" aria-pressed={entry.id===activeId}
     aria-label={entry.kind+" "+(i+1)+": "+entry.title+", explanation section "+(entry.sceneIndex+1)}
     onClick={()=>onSelect(entry)}>
     {entry.src?<img src={entry.src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false}
      onError={()=>{if(entry.kind==="photo"&&entry.src)onError?.(entry.src)}}/>:
      <span className="hhVisualTrackGlyph" aria-hidden="true">{entry.kind==="video"?"▶":entry.kind==="app"?"↗":entry.kind==="result"?"◎":<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M5 5h14v14H5zM8 9h8m-8 3h8m-8 3h5"/></svg>}</span>}
     
    </button>)}
   </div>}
  </aside>;
}
const plain=(value:string)=>value.replace(/\*\*|__/g,"");
const REVIEW_QUIET_MS=5000;
// A temporary reading gesture may yield back to live narration only when quiet.
function narrationReviewDelay(reviewedAt:number,now:number,busy:boolean){
 return busy?1000:Math.max(0,REVIEW_QUIET_MS-Math.max(0,now-reviewedAt));
}
export function HudHudNarrationTrack({answer,scenes,sceneIndex,activeChar,onPlay,onReview,onCreditHost,backdropPhotos,following,onFollowingChange,narrating=false}:{
 answer:string;scenes:readonly HudHudStoryScene[];sceneIndex:number;activeChar:number;onPlay?:(index:number)=>void;onReview?:()=>void;
 onCreditHost?:(node:HTMLDivElement|null)=>void;
 backdropPhotos?:readonly NarrationPhoto[];following:boolean;onFollowingChange:(following:boolean)=>void;narrating?:boolean;
}){
 const sections=useMemo(()=>hudHudNarrationSections(answer,scenes),[answer,scenes]);
 const scroller=useRef<HTMLDivElement>(null),marker=useRef<HTMLSpanElement>(null),active=useRef<HTMLDivElement>(null);
 const at=sections.findIndex(section=>section.sceneIndex===sceneIndex&&sceneIndex>=0);
 const animation=useRef<number|null>(null);
 const track=useRef<HTMLElement>(null),heldPointers=useRef(new Set<number>());
 const [reviewedAt,setReviewedAt]=useState<number|null>(null);
 const latestFollow=useRef(onFollowingChange);latestFollow.current=onFollowingChange;
 const previousFollow=useRef(following),previousSection=useRef(-1);
 const cancelMotion=()=>{if(animation.current!==null){cancelAnimationFrame(animation.current);animation.current=null}};
 useEffect(()=>()=>{if(animation.current!==null)cancelAnimationFrame(animation.current)},[]);
 const review=()=>{cancelMotion();onFollowingChange(false);onReview?.();setReviewedAt(Date.now())};
 const playSection=(index:number)=>{if(index<0||!onPlay)return;setReviewedAt(null);cancelMotion();onFollowingChange(true);onReview?.();onPlay(index)};
 // The Follow button remains authoritative. Explicitly turning it off without
 // a reading gesture is not a timed lease. No audio restart or scene seek here.
 useEffect(()=>{if(following){setReviewedAt(null);heldPointers.current.clear()}},[following]);
 useEffect(()=>{
  const release=(event:PointerEvent)=>{if(heldPointers.current.delete(event.pointerId))setReviewedAt(Date.now())};
  const clear=()=>{if(heldPointers.current.size){heldPointers.current.clear();setReviewedAt(Date.now())}};
  window.addEventListener("pointerup",release,true);window.addEventListener("pointercancel",release,true);window.addEventListener("blur",clear);
  return()=>{window.removeEventListener("pointerup",release,true);window.removeEventListener("pointercancel",release,true);window.removeEventListener("blur",clear)};
 },[]);
 useEffect(()=>{
  if(following||!narrating||reviewedAt===null)return;
  let timer=0,live=true;
  const check=()=>{
   clearTimeout(timer);
   if(!live||document.hidden)return;
   const focused=document.activeElement;
   const busy=heldPointers.current.size>0||Boolean(window.getSelection()?.toString())||
    Boolean(focused instanceof Element&&track.current?.contains(focused)&&focused.matches("button,a,input,textarea,select,[contenteditable=true]"));
   const delay=narrationReviewDelay(reviewedAt,Date.now(),busy);
   if(delay>0){timer=window.setTimeout(check,delay);return}
   setReviewedAt(null);latestFollow.current(true);
  };
  timer=window.setTimeout(check,narrationReviewDelay(reviewedAt,Date.now(),false));
  document.addEventListener("visibilitychange",check);
  return()=>{live=false;clearTimeout(timer);document.removeEventListener("visibilitychange",check)};
 },[following,narrating,reviewedAt]);
 useEffect(()=>{
  const rejoining=following&&!previousFollow.current;
  previousFollow.current=following;
  if(!following||at<0){cancelMotion();return}
  const row=scroller.current;
  if(!row)return;
  const offset=()=>{
   const target=marker.current||active.current;if(!target)return row.scrollTop;
   const a=row.getBoundingClientRect(),b=target.getBoundingClientRect();
   return Math.max(0,Math.min(row.scrollHeight-row.clientHeight,row.scrollTop+b.top-a.top-a.height*.34));
  };
  const target=offset(),lineHeight=parseFloat(getComputedStyle(marker.current?.parentElement||row).lineHeight)||24;
  const changed=previousSection.current!==at;previousSection.current=at;
  if(!rejoining&&animation.current!==null)return;
  if(!rejoining&&!changed&&Math.abs(target-row.scrollTop)<lineHeight*2)return;
  cancelMotion();
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){row.scrollTop=target;return}
  const from=row.scrollTop,started=performance.now(),duration=rejoining?2000:1000;
  const tick=(now:number)=>{
   if(!row.isConnected||document.hidden){animation.current=null;return}
   const t=Math.max(0,Math.min(1,(now-started)/duration)),ease=t*t*(3-2*t);
   row.scrollTop=from+(offset()-from)*ease;
   animation.current=t<1?requestAnimationFrame(tick):null;
  };
  animation.current=requestAnimationFrame(tick);
 },[following,at,activeChar]);
 return <section ref={track} className="hhNarrationTrack" data-following={following} aria-label="Continuous written explanation"
  onTouchStart={event=>event.stopPropagation()} onTouchEnd={event=>event.stopPropagation()}
  onPointerDown={event=>{
   event.stopPropagation();
   if(event.target instanceof Element&&event.target.closest("button,a,input,textarea,select,[contenteditable=true]"))return;
   heldPointers.current.add(event.pointerId);review();
  }} onFocusCapture={event=>{if(event.target.matches(":focus-visible"))review()}} onKeyDown={event=>event.stopPropagation()}>
  <HudHudNarrationBackdrop photos={backdropPhotos??[]} sceneIndex={sceneIndex}/>
  <header><div><strong>Explanation</strong><small>{at>=0?(at+1)+" / "+sections.length:sections.length+" "+(sections.length===1?"section":"sections")}</small></div>
  </header>
  <div className="hhNarrationTrackScroll" tabIndex={0} ref={scroller} aria-label="Scroll to read the full explanation"
   onWheel={review} onTouchMove={review}
   onKeyDown={event=>{if(["ArrowUp","ArrowDown","PageUp","PageDown","Home","End"," "].includes(event.key))review()}}>
   {sections.map((section,i)=>{
    const current=i===at;
    const boundary=current?Math.max(section.spokenStart-section.start,Math.min(section.spokenEnd-section.start,section.spokenStart-section.start+Math.max(0,activeChar))):0;
    return <div key={section.start+":"+section.sceneIndex} className="hhNarrationSection" ref={current?active:undefined}
     data-current={current?"true":"false"}>
     {(sections.length>1||section.sceneIndex>=0&&onPlay)&&<div className="hhNarrationSectionLabel"><span>{sections.length>1?i+1:"Read from start"}</span>
      {section.sceneIndex>=0&&onPlay&&<button type="button" aria-label={"Play explanation section "+(i+1)}
       onClick={event=>{event.stopPropagation();playSection(section.sceneIndex)}}>▶</button>}</div>}
     <div className="hhNarrationText" dir="auto">{current?<><mark>{plain(section.text.slice(0,boundary))}</mark><span ref={marker} className="hhNarrationMarker" aria-hidden="true"/>{plain(section.text.slice(boundary))}</>:plain(section.text)}</div>
    </div>;
   })}
  </div>
  {onCreditHost&&<div className="hhNarrationCreditHost" ref={onCreditHost}/>}
 </section>;
}
