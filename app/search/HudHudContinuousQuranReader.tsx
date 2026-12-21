"use client";
import {memo,useCallback,useEffect,useLayoutEffect,useRef,useState} from "react";
import Link from "next/link";
import {QuranLanguageButton,QuranLibraryIcon} from "./HudHudQuranPlayerControls";
import {parseQuranVerseKey,type HomeQuranNarrationState} from "../lib/quran-verse-navigation";
import {HUDHUD_CHAPTER_ATTRIBUTION} from "../lib/hudhud-quran-chapter";
import {homeQuranVisibleKeyAt,isHomeQuranBrowseGesture,homeQuranTouchStep,canHomeQuranBrowse,homeQuranScrollOffset,homeQuranScrollEvent,homeQuranAlignmentOffset,homeQuranRevealOffset,homeQuranSourceHighlight,homeQuranLayoutChanged,parseHomeQuranChapter,type HomeQuranChapter,type HomeQuranSourceBoundary,type HomeQuranLayout} from "../lib/hudhud-home-quran-reader";

type Props={
 /** In the dedicated HudHud stage the parent owns playback and dismissal. */
 embedded?:boolean;
 /** Exact verified text owned by the parent storyboard, separate from chapter playback. */
 sceneVerse?:HomeQuranChapter["verses"][number];
 narration:HomeQuranNarrationState;
 onChapter:(chapter:HomeQuranChapter)=>void;
 canPlay:boolean;
 muted:boolean;
 error:boolean;
 /** Optional, exact source range from a real audio boundary; never inferred from time. */
 sourceBoundary?:HomeQuranSourceBoundary|null;
 onBrowse:(key:string)=>void;
 onPlay:()=>void;
 onPause:()=>void;
 onAcceptOverview:()=>void;
 onClose:()=>void;
 onOpenLibrary:()=>void;
};

type VerseRowProps={
 verse:HomeQuranChapter["verses"][number];
 last:boolean;
 credit?:boolean;
 narration:HomeQuranNarrationState|null;
 sourceBoundary:HomeQuranSourceBoundary|null;
 register:(key:string,node:HTMLElement|null)=>void;
};
// Keep the other 285 rows stable while the active verse receives audio boundaries.
// Stable DOM refs also avoid rebuilding the scroll lookup map on every word.
const QuranVerseRow=memo(function QuranVerseRow({verse,last,credit,narration,sourceBoundary,register}:VerseRowProps){
 const rowRef=useCallback((node:HTMLElement|null)=>{register(verse.key,node)},[register,verse.key]);
 function sourceText(language:"ar"|"en"){
  const range=narration?homeQuranSourceHighlight(narration,verse,language,sourceBoundary):null;
  return range?<>{range[0]}<mark data-hudhud-source-word="true" style={{color:"inherit",background:"color-mix(in srgb, #50b985 25%, transparent)",borderRadius:3}}>{range[1]}</mark>{range[2]}</>:language==="ar"?verse.arabic:verse.english;
 }
 return <article ref={rowRef} aria-current={narration?"true":undefined}
  style={{boxSizing:"border-box",minHeight:last?"100%":undefined,borderBottom:!last?"1px solid color-mix(in srgb, currentColor 18%, transparent)":undefined,paddingBlock:"10px"}}>
  <div style={{fontSize:12,opacity:.72,textAlign:"center"}}>{verse.key}</div>
  <p lang="ar" dir="rtl" style={{textAlign:"center",fontSize:"calc(clamp(24px, 5vw, 34px) * var(--hh-zoom, 1))",overflowWrap:"anywhere",lineHeight:1.85,whiteSpace:"pre-wrap",margin:"2px 0"}}>{sourceText("ar")}</p>
  <p lang="en" dir="ltr" style={{textAlign:"center",fontSize:"calc(16px * var(--hh-zoom, 1))",overflowWrap:"anywhere",lineHeight:1.5,whiteSpace:"pre-wrap",margin:"2px 0"}}>{sourceText("en")}</p>
  {credit&&<small style={{display:"block",textAlign:"center",fontSize:11}}>
   {verse.translation===HUDHUD_CHAPTER_ATTRIBUTION.translator?
    <a href={HUDHUD_CHAPTER_ATTRIBUTION.publisherUrl} style={{color:"inherit"}}>{HUDHUD_CHAPTER_ATTRIBUTION.credit}</a>:
    "Translation by "+verse.translation}{verse.source&&" · "+verse.source}
  </small>}
 </article>;
});

/** Presentation only. Lab owns the parent narration/audio lifecycle. The
 * parent cancels audio on explicit pause, close and navigation only. Browsing
 * is independent of the audio bookmark. Both the parent and the transport
 * use the reducer's token to reject callbacks from a previous playback.
 * This component never plays, recites, starts a mic, or fabricates highlights.
 */
export default function HudHudContinuousQuranReader(props:Props){
 const {narration,sourceBoundary,onBrowse,onPlay,onPause,onAcceptOverview,onClose,onOpenLibrary}=props;
 const chapter=parseQuranVerseKey(narration.visibleKey)?.chapter??0;
 const [result,setResult]=useState<{chapter:number;data:HomeQuranChapter|null;failed:boolean}|null>(null);
 const [retry,setRetry]=useState(0);
 const viewport=useRef<HTMLDivElement>(null);
 const nodes=useRef(new Map<string,HTMLElement>());
 const register=useCallback((key:string,node:HTMLElement|null)=>{if(node)nodes.current.set(key,node);else nodes.current.delete(key)},[]);
 const reported=useRef<string|null>(null);
 const positionedData=useRef<HomeQuranChapter|null>(null);
 const expectedScroll=useRef<number|null>(null);
 const lastScroll=useRef<number|null>(null);
 const layout=useRef<HomeQuranLayout|null>(null);
 const manualScroll=useRef(false);
 useLayoutEffect(()=>{manualScroll.current=!!narration.browsing},[narration.browsing,narration.token]);
 const touchOrigin=useRef<{x:number;y:number}|null>(null);
 const data=result?.chapter===chapter?result.data:null;
 const failed=result?.chapter===chapter&&result.failed;
 // Narration uses the supplied verse verbatim. Keep the verified chapter untouched
 // for navigation and Home playback. Credit the surrounding edition on its own rows.
 const pinned=props.embedded&&props.sceneVerse&&parseQuranVerseKey(props.sceneVerse.key)?.chapter===chapter
  ?props.sceneVerse:undefined;
 const {onChapter}=props;
 useLayoutEffect(()=>{if(data)onChapter(data)},[data,onChapter]);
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

 const measureLayout=(box:HTMLDivElement):HomeQuranLayout=>({width:box.clientWidth,height:box.clientHeight,contentHeight:box.scrollHeight});
 const alignVisibleVerse=useCallback(()=>{
  const box=viewport.current,row=nodes.current.get(narration.visibleKey);
  if(!data||!box||!row)return;
  const rect=row.getBoundingClientRect();
  const target=homeQuranAlignmentOffset(box.scrollTop,box.scrollHeight,box.clientWidth,box.clientHeight,
   box.getBoundingClientRect().top+box.clientTop,rect.top,rect.bottom);
  if(target===null){reported.current=null;return;}
  if(Math.abs(box.scrollTop-target)>=1){
   box.scrollTop=target;
   // The browser may round the assigned offset; use the real value.
   expectedScroll.current=homeQuranScrollOffset(box.scrollTop,box.scrollHeight,box.clientHeight);
  }else expectedScroll.current=null;
  lastScroll.current=homeQuranScrollOffset(box.scrollTop,box.scrollHeight,box.clientHeight);
  layout.current=measureLayout(box);
  reported.current=narration.visibleKey;
 },[data,narration.visibleKey]);

 useLayoutEffect(()=>{
  const box=viewport.current;
  if(positionedData.current!==data){
   positionedData.current=data;
   reported.current=null;
   expectedScroll.current=null;
   lastScroll.current=box?homeQuranScrollOffset(box.scrollTop,box.scrollHeight,box.clientHeight):null;
   layout.current=box?measureLayout(box):null;
  }
  if(!data||!box||reported.current===narration.visibleKey)return;
  alignVisibleVerse();
 },[data,narration.visibleKey,alignVisibleVerse]);

 // Zoom and pane/viewport resizing may change scroll geometry without a
 // user browsing. Keep the narrated ayah at the reading line, but never
 // compete with a manual pause or snap a paused reader back to the bookmark.
 useLayoutEffect(()=>{
  const box=viewport.current;
  if(!data||!box||typeof ResizeObserver==="undefined")return;
  const observer=new ResizeObserver(()=>{
   const next=measureLayout(box),changed=homeQuranLayoutChanged(layout.current,next);
   layout.current=next;
   // A first/requested verse jump may have been deferred while Home was hidden.
   // Finish that jump once measurable, even if narration has not begun.
   if(reported.current===null){alignVisibleVerse();return;}
   if(changed&&(narration.phase==="playing"||narration.phase==="starting")&&
      !manualScroll.current)alignVisibleVerse();
  });
  observer.observe(box);
  const first=nodes.current.get(data.verses[0].key),active=nodes.current.get(narration.visibleKey);
  if(first)observer.observe(first);
  if(active&&active!==first)observer.observe(active);
  return ()=>observer.disconnect();
 },[data,narration.visibleKey,narration.phase,narration.token,alignVisibleVerse]);

 // A real, verified word boundary can occur below the fold in a long ayah.
 // Follow the rendered mark only during narration, not a recap or manual
 // pause. Record the actual programmatic offset so its scroll event cannot
 // be mistaken for the user browsing. No audio clock or guessed word index.
 useLayoutEffect(()=>{
  const box=viewport.current,row=nodes.current.get(narration.visibleKey);
  if(!data||!box||!row||!sourceBoundary||narration.phase!=="playing"||
     narration.recap||manualScroll.current)return;
  const mark=row.querySelector<HTMLElement>("[data-hudhud-source-word]");
  if(!mark)return;
  const rect=mark.getBoundingClientRect();
  const top=box.getBoundingClientRect().top+box.clientTop;
  const target=homeQuranRevealOffset(box.scrollTop,box.scrollHeight,box.clientHeight,top,rect.top,rect.bottom);
  if(target===null)return;
  box.scrollTop=target;
  expectedScroll.current=homeQuranScrollOffset(box.scrollTop,box.scrollHeight,box.clientHeight);
  lastScroll.current=expectedScroll.current;
  layout.current=measureLayout(box);
 },[data,narration.visibleKey,narration.phase,narration.token,narration.sentence,narration.word,narration.recap,sourceBoundary]);

 // A manual gesture cancels suppression before the browser moves the viewport.
 // Keyboard/assistive/scrollbar scrolling is also handled by onScroll.
 function canBrowse(delta:number){
  const box=viewport.current;
  return !!box&&canHomeQuranBrowse(box.scrollTop,box.scrollHeight,box.clientHeight,delta);
 }
 function beginBrowse(){
  if(reported.current===null)return;
  expectedScroll.current=null;
  manualScroll.current=true;
  if(!narration.browsing&&(narration.phase==="starting"||narration.phase==="playing"))onBrowse(reported.current);
 }
 function scrolled(){
  const box=viewport.current;
  if(!box||!data)return;
  if(reported.current===null){alignVisibleVerse();return;}
  const nextLayout=measureLayout(box),reflow=homeQuranLayoutChanged(layout.current,nextLayout);
  layout.current=nextLayout;
  if(reflow&&(narration.phase==="playing"||narration.phase==="starting")&&!manualScroll.current){
   alignVisibleVerse();
   return;
  }
  const actual=homeQuranScrollOffset(box.scrollTop,box.scrollHeight,box.clientHeight);
  if(actual===null)return;
  const event=homeQuranScrollEvent(lastScroll.current,expectedScroll.current,actual);
  lastScroll.current=actual;
  expectedScroll.current=null;
  if(event!=="browse")return;
  manualScroll.current=true;
  const line=box.getBoundingClientRect().top+box.clientTop+1;
  const key=homeQuranVisibleKeyAt(data.verses.length,index=>{
   const row=data.verses[index];
   const rect=nodes.current.get(row.key)?.getBoundingClientRect();
   return rect?{key:row.key,bottom:rect.bottom}:null;
  },line);
  if(key&&(key!==reported.current||!narration.browsing)){
   reported.current=key;
   onBrowse(key);
  }
 }
 if(!chapter)return null;
 const playing=narration.phase==="playing"||narration.phase==="starting";
 const control={background:"transparent",border:0,color:"inherit",cursor:"pointer",minWidth:44,minHeight:44} as const;
 return <section className="hhChapter" aria-label="Qur’an continuous reader" onClick={event=>event.stopPropagation()} style={{display:"flex",flexDirection:"column",gap:2,minWidth:0,minHeight:0,height:"100%",maxHeight:"100%",boxSizing:"border-box"}}>
  <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,flexShrink:0}}>
   <span style={{fontSize:13}}>Surah {chapter} · Ayah {parseQuranVerseKey(narration.visibleKey)?.verse}</span>
   {!props.embedded&&<button type="button" aria-label="Close entire presentation" title="Close entire presentation" className="hhClosePresentation" onClick={onClose} style={control}>
    <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
   </button>}
  </header>
  {!data&&pinned&&<div style={{overflowY:"auto",minHeight:0,flex:1}}>
   <QuranVerseRow verse={pinned} last credit narration={narration} sourceBoundary={null} register={register}/>
  </div>}
  {data?<div ref={viewport} role="region" aria-label="Scroll verses within current surah" tabIndex={0}
   onScroll={scrolled}
   onWheel={event=>{if(!event.ctrlKey&&!event.metaKey&&isHomeQuranBrowseGesture(event.deltaX,event.deltaY)&&canBrowse(event.deltaY))beginBrowse()}}
   onTouchStart={event=>{const t=event.touches.length===1?event.touches[0]:null;touchOrigin.current=t?{x:t.clientX,y:t.clientY}:null}}
   onTouchMove={event=>{if(event.touches.length!==1){touchOrigin.current=null;return}const t=event.touches[0],origin=touchOrigin.current;if(!t||!origin)return;const step=homeQuranTouchStep(origin,{x:t.clientX,y:t.clientY});if(!step)return;touchOrigin.current=step.anchor;if(step.delta!==0&&canBrowse(step.delta))beginBrowse()}}
   onTouchEnd={()=>{touchOrigin.current=null}} onTouchCancel={()=>{touchOrigin.current=null}}
   onKeyDown={event=>{if(["ArrowDown","ArrowUp","PageDown","PageUp","Home","End"," "].includes(event.key)){const up=["ArrowUp","PageUp","Home"].includes(event.key)||(event.key===" "&&event.shiftKey);if(canBrowse(up?-1:1))beginBrowse()}}}
   style={{touchAction:"pan-y",height:"clamp(180px, 42dvh, 400px)",flex:"1 1 auto",minHeight:0,overflowY:"auto",overscrollBehaviorY:"contain",overflowAnchor:"none",scrollBehavior:"auto",paddingInline:8}}>
   {data.verses.map((verse,i)=>{
    const active=narration.visibleKey===verse.key;
    return <QuranVerseRow key={verse.key} verse={pinned?.key===verse.key?pinned:verse} credit={!!pinned} last={i===data.verses.length-1}
     narration={active?narration:null} sourceBoundary={active?(sourceBoundary??null):null} register={register}/>;
   })}
  </div>:failed?<div role="alert">Verified chapter text is unavailable. <button type="button" onClick={()=>setRetry(v=>v+1)}>Retry</button></div>:<div role="status">Loading verified chapter…</div>}
  {data&&!pinned&&<small style={{fontSize:11,textAlign:"center",flexShrink:0}}><a href={data.translation.publisherUrl} style={{color:"inherit"}}>{data.translation.credit}</a> · Arabic source: AlQuran Cloud</small>}
  <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto minmax(0,1fr)",alignItems:"center",gap:8,flexShrink:0}}>
   <span style={{minWidth:0,fontSize:12,overflowWrap:"anywhere"}} aria-live="polite">{props.error?"Audio unavailable. Try again.":props.muted?"Enable sound to listen.":playing&&narration.browsing?"Playing "+narration.bookmarkKey:narration.phase==="paused"?"Paused at "+narration.bookmarkKey:narration.phase==="completed"?"Narration completed.":narration.phase==="overview-offer"?"Would you like a fresh overview?":""}</span>
   {props.embedded?<span/>:narration.phase==="overview-offer"?<button type="button" disabled={!data} onClick={onAcceptOverview} style={control}>Fresh overview</button>:
    <QuranLanguageButton language="English" playing={playing} paused={narration.phase==="paused"}
     disabled={(!data||!props.canPlay)&&!playing} onClick={playing?onPause:onPlay}/>}
   <div style={{minWidth:0,textAlign:"right"}}>
    <Link href={"/quran-library?verse="+encodeURIComponent(narration.visibleKey)} onClick={onOpenLibrary} aria-label="Open current verse in full Qur’an Library" style={{...control,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:23,textDecoration:"none"}}><QuranLibraryIcon/></Link>
   </div>
  </div>
 </section>;
}
