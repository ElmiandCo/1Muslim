"use client";
import {useId,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {creditUrl,needsVisibleCredit,recordCredit,type CreditBook,type CreditPhoto} from "../lib/hudhud-slide-entry";
import {UnsplashPhotoCredit} from "../components/UnsplashPhotoCredit";
import "./hudhud-image-credits.css";

function Byline({photo}:{photo:CreditPhoto}){
 const source=creditUrl(photo.pageUrl),license=creditUrl(photo.licenseUrl);
 const artist=photo.attribution;
 const name=photo.source||"Image source";
 const label=license&&photo.license&&name.endsWith(" · "+photo.license)?
  name.slice(0,-photo.license.length-3):name;
 return <>
  {source?<a href={source} target="_blank" rel="noopener noreferrer">{label}</a>:label}
  {artist&&!label.includes(artist)&&<> · {artist}</>}
  {license?<> · <a href={license} target="_blank" rel="noopener noreferrer">{photo.license||"License"}</a></>:
   photo.license&&!label.includes(photo.license)&&<> · {photo.license}</>}
 </>;
}

// Reserve the final text width from the first frame. A single CSS clock
// reveals graphemes without setting React state per letter or breaking links.
function SourceText({photo}:{photo:CreditPhoto}){
 const link=creditUrl(photo.pageUrl);
 const name=photo.source||"Image source";
 const label=photo.attribution&&!name.includes(photo.attribution)?name+" · "+photo.attribution:name;
 const letters=typeof Intl.Segmenter==="function"?
  Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(label),s=>s.segment):Array.from(label);
 const text=<><span className="hhSourceFull">{label}</span>
  <span aria-hidden="true">{letters.map((letter,i)=>
   <span className="hhSourceLetter" key={i} style={{"--at":(i+1)*500/letters.length+"ms"} as CSSProperties}>{letter}</span>)}</span></>;
 return link?<a href={link} target="_blank" rel="noopener noreferrer">{text}</a>:<span>{text}</span>;
}

// The book belongs to the presentation, never to a photo, timer or narration tick.
export default function HudHudImageCredits({book,photos,host,bylineHost,children}:{
 book:CreditBook;photos:CreditPhoto[];labelClassName?:string;host?:HTMLElement|null;bylineHost?:HTMLElement|null;children?:ReactNode;
}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [expanded,setExpanded]=useState(false);
 const info=useId();
 const [history,setHistory]=useState<CreditPhoto[]>([]);
 const current=photos.filter(photo=>photo.source&&(photo.src||photo.imageUrl));

 const signature=JSON.stringify(current.map(p=>[p.src||p.imageUrl,p.source,p.attribution,p.license,p.pageUrl,p.licenseUrl,p.title]));
 useLayoutEffect(()=>{
  for(const photo of current)recordCredit(book,photo);
 },[book,signature]);
 useLayoutEffect(()=>{dialog.current?.close();setHistory([]);setExpanded(false)},[book]);
 if(!current.length&&!book.photos.size)return null;
 const required=current.filter(photo=>!photo.photographerUrl&&needsVisibleCredit(photo));
 const bylines=required.map((photo,i)=><div key={i}><Byline photo={photo}/></div>);
 const tools=<>
  {children}
  <div className="hhSourceTools" onClick={e=>e.stopPropagation()}
   onKeyDown={e=>{e.stopPropagation();if(e.key==="Escape"){setExpanded(false);e.currentTarget.querySelector("button")?.focus()}}}>
   <button type="button" className="hhInfoToggle" aria-label="Image information" aria-expanded={expanded}
    aria-controls={info} onClick={()=>setExpanded(open=>!open)}>
    <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
     <circle cx="10" cy="10" r="8"/><path d="M10 9v6m0-10v2"/></svg></button>
   <div id={info} className="hhSourceDetails" hidden={!expanded}>
    {expanded&&<><div className="hhSourceNotice" key={signature}>
     {current.map((photo,i)=><div key={i}><SourceText photo={photo}/></div>)}
    </div>
    <button type="button" className="hhSourceHistory" aria-label="Image credits" aria-haspopup="dialog" onClick={()=>{
     setHistory(Array.from(book.photos.values()).reverse());
     dialog.current?.showModal();
    }}>All credits</button></>}
   </div>
  </div>
  {required.length>0&&<div className="hhByline" data-in-narration={Boolean(bylineHost)} onClick={e=>e.stopPropagation()}>{bylines}</div>}
  {bylineHost&&required.length>0&&createPortal(<div className="hhNarrationByline" aria-label="Image credits" onClick={e=>e.stopPropagation()}>{bylines}</div>,bylineHost)}
  <dialog ref={dialog} className="hhCreditsDialog" aria-label="Image credits"
   onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}>
   <header><strong>Image credits</strong><button type="button" onClick={()=>dialog.current?.close()} aria-label="Close image credits">×</button></header>
   <ol>{history.map((photo,i)=><li key={i}>
    <strong>{photo.title||"Image"}</strong>
    <Byline photo={photo}/>
    {photo.photographerUrl&&<UnsplashPhotoCredit photo={photo}/>}
   </li>)}</ol>
  </dialog>
 </>;
 return host?createPortal(tools,host):tools;
}
