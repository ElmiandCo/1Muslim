"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {hudHudNarrationSections,type HudHudTrackEntry} from "../lib/hudhud-independent-presentation-tracks";
import type {HudHudStoryScene} from "../lib/hudhud-storyboard";
import "./hudhud-presentation-tracks.css";

export function HudHudVisualTrack({entries,activeId,onSelect,onPlay,onAuto,onError}:{
 entries:readonly HudHudTrackEntry[];activeId:string|null;onSelect:(entry:HudHudTrackEntry)=>void;
 onPlay?:(entry:HudHudTrackEntry)=>void;onAuto?:()=>void;onError?:(src:string)=>void;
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
 return <aside className="hhVisualTrack" aria-label="Independent visual segments" data-expanded={expanded?"true":"false"}
   onPointerDown={event=>event.stopPropagation()} onTouchStart={event=>event.stopPropagation()}
   onTouchEnd={event=>event.stopPropagation()} onKeyDown={event=>event.stopPropagation()}>
   <div className="hhVisualTrackHead">
    <button type="button" onClick={()=>setExpanded(value=>!value)} aria-expanded={expanded} aria-label={expanded?"Hide visual thumbnails":"Show visual thumbnails"} className="hhVisualTrackCount">
     <span>Visuals</span><strong>{index>=0?index+1+" / "+entries.length:entries.length+" available"}</strong><span aria-hidden="true">{expanded?"⌄":"›"}</span>
    </button>
    <span className="hhVisualTrackNav">
     <button type="button" aria-label="Previous visual" disabled={index===0} onClick={()=>move(-1)}>‹</button>
     <button type="button" aria-label="Next visual" disabled={index===entries.length-1} onClick={()=>move(1)}>›</button>
     {index>=0&&onPlay&&<button type="button" aria-label="Start explanation at this visual" onClick={()=>onPlay(entries[index])}>▶</button>}
     {onAuto&&<button type="button" aria-label="Follow HudHud's automatic visuals" onClick={()=>{manualUntil.current=0;onAuto()}}>↻</button>}
    </span>
   </div>
   {expanded&&<div className="hhVisualTrackRail" ref={rail} tabIndex={0} aria-label="Scroll through visual segments"
    onWheel={()=>{manualUntil.current=Date.now()+5000}} onTouchMove={()=>{manualUntil.current=Date.now()+5000}}>
    {entries.map((entry,i)=><button key={entry.id} type="button" ref={entry.id===activeId?selected:undefined}
     className="hhVisualTrackTile" aria-pressed={entry.id===activeId} title={entry.title}
     aria-label={entry.kind+" "+(i+1)+": "+entry.title+", explanation section "+(entry.sceneIndex+1)}
     onClick={()=>onSelect(entry)}>
     {entry.src?<img src={entry.src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false}
      onError={()=>{if(entry.kind==="photo"&&entry.src)onError?.(entry.src)}}/>:
      <span className="hhVisualTrackGlyph" aria-hidden="true">{entry.kind==="video"?"▶":entry.kind==="app"?"↗":entry.kind==="result"?"◎":"Aa"}</span>}
     <span className="hhVisualTrackTileIndex">{i+1}</span><small>{entry.title}</small>
    </button>)}
   </div>}
  </aside>;
}
const plain=(value:string)=>value.replace(/\*\*|__/g,"");
export function HudHudNarrationTrack({answer,scenes,sceneIndex,activeChar,onPlay,onReview}:{
 answer:string;scenes:readonly HudHudStoryScene[];sceneIndex:number;activeChar:number;onPlay?:(index:number)=>void;onReview?:()=>void;
}){
 const sections=useMemo(()=>hudHudNarrationSections(answer,scenes),[answer,scenes]);
 const [following,setFollowing]=useState(true);
 const scroller=useRef<HTMLDivElement>(null),marker=useRef<HTMLSpanElement>(null),active=useRef<HTMLDivElement>(null);
 const at=sections.findIndex(section=>section.sceneIndex===sceneIndex&&sceneIndex>=0);
 const returnTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const clearReturn=()=>{if(returnTimer.current!==null){clearTimeout(returnTimer.current);returnTimer.current=null}};
 useEffect(()=>()=>{if(returnTimer.current!==null)clearTimeout(returnTimer.current)},[]);
 const scheduleReturn=()=>{clearReturn();returnTimer.current=setTimeout(()=>{returnTimer.current=null;setFollowing(true)},2000)};
 const review=()=>{setFollowing(false);onReview?.();scheduleReturn()};
 const playSection=(index:number)=>{if(index<0||!onPlay)return;clearReturn();setFollowing(true);onReview?.();onPlay(index)};
 useEffect(()=>{
  if(!following||at<0)return;
  const row=scroller.current,target=marker.current||active.current;
  if(!row||!target)return;
  const a=row.getBoundingClientRect(),b=target.getBoundingClientRect();
  if(b.top<a.top+12||b.bottom>a.bottom-16){
   row.scrollTo({top:Math.max(0,row.scrollTop+b.top-a.top-Math.min(45,a.height*.22)),behavior:"auto"});
  }
 },[following,at,activeChar]);
 return <section className="hhNarrationTrack" aria-label="Continuous written explanation"
  onTouchStart={event=>event.stopPropagation()} onTouchEnd={event=>event.stopPropagation()}
  onPointerDown={event=>event.stopPropagation()} onKeyDown={event=>event.stopPropagation()}>
  <header><div><strong>Explanation</strong><small>{at>=0?(at+1)+" / "+sections.length:sections.length+" "+(sections.length===1?"section":"sections")}</small></div>
   <button type="button" aria-pressed={following} onClick={()=>{clearReturn();if(following){setFollowing(false);onReview?.()}else setFollowing(true)}}>{following?"Following HudHud":"Follow HudHud ↗"}</button>
  </header>
  <div className="hhNarrationTrackScroll" tabIndex={0} ref={scroller} aria-label="Scroll to read the full explanation"
   onWheel={review} onTouchMove={review} onTouchEnd={()=>{if(returnTimer.current!==null)scheduleReturn()}} onScroll={()=>{if(returnTimer.current!==null)scheduleReturn()}} onPointerDown={event=>{if(event.target===event.currentTarget)review()}}
   onKeyDown={event=>{if(["ArrowUp","ArrowDown","PageUp","PageDown","Home","End"," "].includes(event.key))review()}}>
   {sections.map((section,i)=>{
    const current=i===at;
    const boundary=current?Math.max(section.spokenStart-section.start,Math.min(section.spokenEnd-section.start,section.spokenStart-section.start+Math.max(0,activeChar))):0;
    return <div key={section.start+":"+section.sceneIndex} className="hhNarrationSection" ref={current?active:undefined}
     data-current={current?"true":"false"} data-seekable={section.sceneIndex>=0&&onPlay?"true":"false"}
     onClick={()=>{if(!window.getSelection()?.toString())playSection(section.sceneIndex)}}>
     {(sections.length>1||section.sceneIndex>=0&&onPlay)&&<div className="hhNarrationSectionLabel"><span>{sections.length>1?i+1:"Read from start"}</span>
      {section.sceneIndex>=0&&onPlay&&<button type="button" aria-label={"Play explanation section "+(i+1)}
       onClick={event=>{event.stopPropagation();playSection(section.sceneIndex)}}>▶</button>}</div>}
     <div className="hhNarrationText" dir="auto">{current?<><mark>{plain(section.text.slice(0,boundary))}</mark><span ref={marker} className="hhNarrationMarker" aria-hidden="true"/>{plain(section.text.slice(boundary))}</>:plain(section.text)}</div>
    </div>;
   })}
  </div>
 </section>;
}
