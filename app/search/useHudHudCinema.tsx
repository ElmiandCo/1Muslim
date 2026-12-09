"use client";
import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type RefObject} from "react";
import {cinemaCommand,cinemaPlayback,cinemaQuery,cinemaSummary,type CinemaQuery,type CinemaTitle} from "../lib/hudhud-cinema";
import HudHudClipPlayer,{type HudHudClipTransport} from "../components/HudHudClipPlayer";
import PlayIcon from "../components/icons/PlayIcon";
import {useCinemaSound} from "./useCinemaSound";
import {playbackAccess,catalogDescription,posterFor,recommendations} from "./deepwatch-recommendations";
import "./hudhud-cinema.css";

type Options={
 host:RefObject<HTMLDivElement|null>;session:string;question:string;enabled:boolean;answered:boolean;
 playing:boolean;paused:boolean;speaking:boolean;speaker:boolean;scene:number;
 pause?:()=>void;stop?:()=>void;replay?:(index:number)=>void;say?:(text:string)=>void;
};
type Selection={item:CinemaTitle;style:CSSProperties;member?:boolean;state:"checking"|"loading"|"playing"|"failed"|"ended"};
const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const limited=()=>!!(navigator as Navigator&{connection?:{saveData:boolean}}).connection?.saveData;
const sameQuery=(a:CinemaQuery|null,b:CinemaQuery)=>a?.kind===b.kind&&a?.terms.join(" ")===b.terms.join(" ");
const emptyMessage="No matching titles in DeepWatch. Try another subject.";
function Poster({item}:{item:CinemaTitle}){
 return <img src={item.poster} alt="" draggable={false} decoding="async" onError={event=>{
  const image=event.currentTarget;
  if(image.src!==posterFor(item.videoId))image.src=posterFor(item.videoId);
  else image.hidden=true;
 }}/>;
}

/** The top pane stays mounted under this layer. Commands never replace the
 * current answer, advance its timeline or manufacture a second chat turn. */
export function useHudHudCinema(options:Options){
 const [open,setOpen]=useState(false),[closing,setClosing]=useState(false);
 const [items,setItems]=useState<CinemaTitle[]>([]);
 const [offset,setOffset]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [player,setPlayer]=useState<HudHudClipTransport|null>(null);
 const [selected,setSelected]=useState<Selection|null>(null);
 const [paused,setPaused]=useState(false);
 const [detail,setDetail]=useState<{item:CinemaTitle;text:string}|null>(null);
 const [dockAtPoster,setDockAtPoster]=useState(false);
 const query=useRef<CinemaQuery|null>(null);
 const pending=useRef<AbortController|null>(null);
 const timer=useRef(0);
 const prior=useRef<{scene:number;resume:boolean;interrupted:boolean;focus:HTMLElement|null}|null>(null);
 const latest=useRef(options);latest.current=options;
 const closeButton=useRef<HTMLButtonElement>(null);
 const viewport=useRef<HTMLDivElement>(null);
 const swipe=useRef<{x:number;y:number}|null>(null);
 const sound=useCinemaSound(options.speaker,options.speaking);
 const page=items.slice(offset,offset+4);
 const request=()=>{
  pending.current?.abort();
  const controller=new AbortController();pending.current=controller;
  return controller.signal;
 };
 useLayoutEffect(()=>{
  pending.current?.abort();clearTimeout(timer.current);sound.cancel();
  prior.current=null;query.current=null;
  setOpen(false);setClosing(false);setBusy(false);setSelected(null);setDetail(null);
  setMessage("");setItems([]);setOffset(0);
  return()=>{pending.current?.abort();clearTimeout(timer.current)};
 },[options.session,options.enabled]);

 // For a topical explanation, offer a discreet entry point after an actual
 // match. Never take over a lesson or search on every interim spoken word.
 useEffect(()=>{
  if(!options.enabled||!options.answered||open||limited()||query.current)return;
  const topic=cinemaQuery(options.question);
  if(!topic?.terms.length||!topic.terms.every(t=>
   /^(?:islam|history|prophet|ibrahim|musa|yusuf|yunus|sulayman|isa|nuh|muhammad|salah|hajj|ramadan|mecca|makkah|kaaba|jannah|judgment|day|quran|yaqeen|tawheed|seerah|civilization|ottoman)$/.test(t)))return;
  const controller=new AbortController();
  const wait=window.setTimeout(()=>{
   void recommendations(topic,controller.signal).then(results=>{
    if(controller.signal.aborted||!results.length||query.current)return;
    query.current=topic;setItems(results);
   }).catch(()=>{});
  },450);
  return()=>{clearTimeout(wait);controller.abort()};
 },[options.enabled,options.session,options.question,options.answered,open]);
 useEffect(()=>{
  if(!open||closing||!items.length||limited()||selected)return;
  // One following page at most. No hidden videos and no third-party search.
  const preload=items.slice(offset+4,offset+8).map(item=>{
   const img=new Image();img.decoding="async";img.fetchPriority="low";img.src=item.poster;return img;
  });
  return()=>{preload.forEach(img=>img.removeAttribute("src"))};
 },[items,offset,open,closing,selected]);
 useEffect(()=>{
  if(!open||closing||!page.length||selected||detail||busy)return;
  if(!reduced())page.forEach((_,i)=>sound.play("card",260+i*120,i%2?.42:-.42));
 },[items,offset,open,busy]);
 useEffect(()=>{
  if(!detail)return;
  setDockAtPoster(true);
  const id=window.setTimeout(()=>setDockAtPoster(false),2500);
  return()=>clearTimeout(id);
 },[detail?.item]);
 useEffect(()=>{
  if(!open||closing)return;
  const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.preventDefault();close()}};
  document.addEventListener("keydown",escape);
  return()=>document.removeEventListener("keydown",escape);
 });
 useLayoutEffect(()=>{
  if(open)closeButton.current?.focus({preventScroll:true});
 },[open]);
 function enter(){
  if(open)return;
  const {host,playing,scene,pause,speaking,stop}=options;
  prior.current={scene,resume:playing,interrupted:false,focus:document.activeElement instanceof HTMLElement?document.activeElement:null};
  if(playing)pause?.();else if(speaking)stop?.();
  if(host.current?.dataset.focusPane==="bottom")delete host.current.dataset.focusPane;
  sound.prime();sound.cancel();sound.play("enter",90);
  setOpen(true);setClosing(false);setMessage("");
 }
 function silenceDetails(){
  if(detail){options.stop?.();setDetail(null)}
 }
 function close(continueStory=false){
  if(!open||closing)return;
  pending.current?.abort();sound.cancel();
  if(detail)options.stop?.();
  setClosing(true);setPaused(true);
  sound.play("close");sound.play("outro",390);
  timer.current=window.setTimeout(()=>{
   const saved=prior.current,owner=latest.current;
   prior.current=null;setSelected(null);setDetail(null);setBusy(false);setClosing(false);setOpen(false);
   if(saved?.focus?.isConnected)saved.focus.focus({preventScroll:true});
   if(!saved||!owner.enabled||!owner.answered||(!saved.resume&&!continueStory))return;
   if(owner.paused&&!saved.interrupted)owner.pause?.();
   else if(!owner.playing)owner.replay?.(Math.max(0,saved.scene));
  },reduced()?0:900);
 }
 function returnToPosters(){
  pending.current?.abort();sound.cancel();silenceDetails();setSelected(null);
  setPaused(false);setBusy(false);setMessage("");
  closeButton.current?.focus({preventScroll:true});
 }
 function move(step:number){
  returnToPosters();
  if(items.length<=4){setMessage("These are all the matches for this topic.");return}
  const pages=Math.ceil(items.length/4);
  setOffset(((offset/4+step+pages)%pages)*4);
 }
 async function discover(next:CinemaQuery|null,more=false,like?:CinemaTitle){
  enter();
  if(!next){pending.current?.abort();silenceDetails();setSelected(null);setBusy(false);setItems([]);query.current=null;setMessage("What would you like to watch? Try a topic or a type of film.");return}
  if(more&&sameQuery(query.current,next)&&items.length&&!like){move(1);return}
  const signal=request();
  silenceDetails();setSelected(null);setPaused(false);setBusy(true);setMessage("");
  try{
   const results=await recommendations(next,signal,like);
   if(signal.aborted)return;
   if(results.length||!open||(!more&&!like)){
    query.current=next;setItems(results);setOffset(0);
   }
   if(!results.length)setMessage(like||more?"No other matching titles in DeepWatch.":emptyMessage);
  }catch{if(!signal.aborted)setMessage("DeepWatch couldn’t check the catalog. Please try again.")}
  finally{if(!signal.aborted)setBusy(false)}
 }
 async function describe(item:CinemaTitle){
  returnToPosters();
  const signal=request();
  setDetail({item,text:cinemaSummary(item)});
  if(prior.current)prior.current.interrupted=true;
  const description=await catalogDescription(item.videoId,signal).catch(()=>undefined);
  if(signal.aborted)return;
  const text=cinemaSummary(item,description);setDetail({item,text});
  if(options.speaker)options.say?.(text);
 }
 async function play(item:CinemaTitle){
  if(closing||busy||selected?.item===item&&selected.state!=="failed")return;
  const signal=request();
  silenceDetails();sound.prime();sound.cancel();sound.play("select");
  const target=viewport.current,card=target?.querySelector<HTMLElement>('[data-cinema-id="'+item.videoId+'"]');
  const outer=target?.getBoundingClientRect(),box=card?.getBoundingClientRect();
  const style=outer&&box&&outer.width&&outer.height?{
   "--dx":box.left-outer.left+"px","--dy":box.top-outer.top+"px",
   "--sx":box.width/outer.width,"--sy":box.height/outer.height
  } as CSSProperties:{};
  setMessage("");setPaused(false);setSelected({item,style,state:"checking"});
  const access=await playbackAccess(item,signal).catch(()=>null);
  if(signal.aborted)return;
  if(!access){
   setSelected(null);setItems(old=>old.filter(t=>t.videoId!==item.videoId));setOffset(0);
   setMessage("This title is unavailable. Choose another film.");return;
  }
  window.dispatchEvent(new Event("1muslim:audio-focus"));
  setSelected({item,style,state:"loading",member:access.member});
 }
 function command(words:string){
  if(!options.enabled)return false;
  const action=cinemaCommand(words);
  if(!action)return false;
  if(closing)return true;
  if(action.type==="discover"){
   const follow=action.more||/\b(?:this|that|these|those|related|similar|it)\b/i.test(action.text);
   const context=open&&follow&&items.length?query.current:options.answered?cinemaQuery(options.question):null;
   const next=cinemaQuery(action.text,context||undefined);
   void discover(next,action.more);return true;
  }
  if(!open)return false;
  if(busy&&action.type!=="close")return true;
  switch(action.type){
   case "close":close(/continue explaining/i.test(words));break;
   case "pause":case "resume":
    if(selected)setPaused(action.type==="pause");
    else setMessage("Select a title to start watching.");
    break;
   case "play":case "describe":{
    const item=page[action.index];
    if(!item)setMessage("That number isn’t on this page.");
    else if(action.type==="play")void play(item);else void describe(item);
    break;
   }
   case "more":case "previous":move(action.type==="more"?1:-1);break;
   case "similar":void discover(query.current,true,selected?.item||detail?.item||page[0]);break;
  }
  return true;
 }

 const layer=!options.enabled?null:!open?items.length&&options.answered?
  <button type="button" className="hhCinemaOffer" onClick={enter}>
   <PlayIcon width="18" height="18"/>DeepWatch · {items.length} {items.length===1?"video":"videos"}
  </button>:null:
  <section className="hhCinema" data-no-page-swipe="" aria-label="DeepWatch recommendations" data-closing={closing}
   data-view={selected?"player":detail?"detail":"posters"} inert={closing||undefined}>
   <div className="hhCinemaBar">
    <span className="hhCinemaDock" data-cinema-dock={!closing&&(!detail||!dockAtPoster)}/>
    <strong>Deep<span>Watch</span></strong>
    {(detail||selected)?<button type="button" onClick={returnToPosters}>Posters</button>:
     <a href="/deepwatch">See all <span aria-hidden="true">↗</span></a>}
    <button type="button" aria-pressed={sound.enabled} aria-label="DeepWatch transition sounds" onClick={sound.toggle}>
     <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 9h4l5-4v14l-5-4H3z"/><path d={sound.enabled&&options.speaker?"M16 9q3 3 0 6M19 6q6 6 0 12":"m16 9 6 6m0-6-6 6"}/>
     </svg>
    </button>
    <button type="button" aria-label="Close DeepWatch" ref={closeButton} onClick={()=>close()}>
     <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>
    </button>
   </div>
   <div className="hhCinemaViewport" ref={viewport}>
    {page.length>0&&<div className="hhCinemaGrid" key={page[0].videoId} data-count={page.length}
     inert={!!selected||!!detail||busy||undefined}
     onTouchStart={e=>{const t=e.touches[0];swipe.current=t?{x:t.clientX,y:t.clientY}:null}}
     onTouchEnd={e=>{
      const from=swipe.current,t=e.changedTouches[0];swipe.current=null;
      if(!from||!t||e.currentTarget.scrollWidth>e.currentTarget.clientWidth+1)return;
      const dx=t.clientX-from.x;
      if(Math.abs(dx)<=48||Math.abs(dx)<=1.3*Math.abs(t.clientY-from.y))return;
      if(items.length>4)move(dx<0?1:-1);
      else if(items.length>1)setItems(dx<0?[...items.slice(1),items[0]]:[items[items.length-1],...items.slice(0,-1)]);
     }}>
     {page.map((item,i)=><article key={item.videoId} data-cinema-id={item.videoId} className="hhCinemaCard"
      style={{"--i":i} as CSSProperties}
      onPointerMove={e=>{
       if(e.pointerType!=="mouse"||reduced())return;
       const el=e.currentTarget,b=el.getBoundingClientRect();
       el.style.setProperty("--pan",((e.clientX-b.left)/b.width-.5)*-5+"%");
       el.style.setProperty("--tilt",((e.clientY-b.top)/b.height-.5)*-5+"%");
      }} onPointerLeave={e=>{e.currentTarget.style.removeProperty("--pan");e.currentTarget.style.removeProperty("--tilt")}}>
      <button className="hhCinemaPlay" type="button" title={item.title} aria-label={"Play "+(i+1)+". "+item.title} onClick={()=>void play(item)}>
       <Poster item={item}/><span className="hhCinemaNumber">0{i+1}</span>
       <span className="hhCinemaGlyph"><PlayIcon width="24" height="24"/></span>
       <span className="hhCinemaTitle" dir="auto">{item.title}</span>
      </button>
      <button type="button" className="hhCinemaInfo" aria-label={"About "+item.title} onClick={()=>void describe(item)}>
       <svg width="17" height="17" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.5" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M10 9v5m0-9v2"/></svg>
      </button>
     </article>)}
    </div>}
    {busy&&<div className="hhCinemaNotice" role="status">Checking DeepWatch…</div>}
    {message&&!busy&&!selected&&!detail&&<div className="hhCinemaNotice" role="status">{message}
     {items.length>0&&<button type="button" onClick={()=>setMessage("")}>Show posters</button>}</div>}
    {detail&&<div className="hhCinemaDetail">
     <div><Poster item={detail.item}/><span data-cinema-dock={!closing&&dockAtPoster}/></div>
     <div><p dir="auto" aria-live="polite">{detail.text}</p>
      <button type="button" onClick={()=>void play(detail.item)}><PlayIcon width="20" height="20"/>Play</button></div>
    </div>}
    {selected&&<div key={selected.item.videoId} className="hhCinemaScreen" style={selected.style} data-state={selected.state}>
     {(selected.state==="loading"||selected.state==="playing")&&
      <HudHudClipPlayer onMediaPlayer={setPlayer} active={!paused&&!closing} clip={cinemaPlayback(selected.item,!!selected.member)}
       onComplete={completed=>{
        if(!completed)setSelected({...selected,state:"failed"});
        else if(!selected.member)setSelected({...selected,state:"ended"});
        else returnToPosters();
       }} cinema={{
        toggle:()=>setPaused(value=>!value),onPause:()=>setPaused(true),onPlay:()=>setPaused(false),
        onFrame:()=>{sound.play("player");setSelected({...selected,state:"playing"})},
        onFailed:()=>setSelected({...selected,state:"failed"})
       }}/>}
     <div className="hhCinemaCover"><Poster item={selected.item}/></div>
     {selected.state==="ended"&&<div className="hhCinemaNotice" role="status">
      Preview complete<a href={"/deepwatch?video="+selected.item.videoId}>Sign in to watch the full video ↗</a></div>}
     {selected.state==="failed"&&<div className="hhCinemaNotice" role="alert">
      This video couldn’t start.<button type="button" onClick={returnToPosters}>Choose another title</button></div>}
    </div>}
   </div>
   {!selected&&!detail&&items.length>4&&<div className="hhCinemaPages">
    <button type="button" aria-label="Previous recommendations" onClick={()=>move(-1)}>‹</button>
    <span aria-live="polite">{offset/4+1} / {Math.ceil(items.length/4)}</span>
    <button type="button" aria-label="Next recommendations" onClick={()=>move(1)}>›</button>
   </div>}
  </section>;
 return {open,closing,layer,command,player};
}
