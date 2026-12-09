"use client";
import {useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {creditUrl,imageProvider,needsVisibleCredit,recordCredit,type CreditBook,type CreditPhoto} from "../lib/hudhud-slide-entry";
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

// The book belongs to the presentation, never to a photo, timer or narration tick.
export default function HudHudImageCredits({book,photos,labelClassName="",host,children}:{
 book:CreditBook;photos:CreditPhoto[];labelClassName?:string;host?:HTMLElement|null;children?:ReactNode;
}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [notice,setNotice]=useState<{book:CreditBook;label:string}|null>(null);
 const [history,setHistory]=useState<CreditPhoto[]>([]);
 const current=photos.filter(photo=>photo.source&&(photo.src||photo.imageUrl));
 const provider=imageProvider(current[0]||{});
 const signature=JSON.stringify(current.map(p=>[p.src||p.imageUrl,p.source,p.attribution,p.license,p.pageUrl,p.licenseUrl,p.title]));
 useLayoutEffect(()=>{
  let label="";
  for(const photo of current){
   const first=recordCredit(book,photo);
   if(first&&!label)label=first;
  }
  if(label)setNotice({book,label});
  else setNotice(old=>old?.book===book&&old.label===provider?old:null);
 },[book,signature]);
 useLayoutEffect(()=>{dialog.current?.close();setHistory([])},[book]);
 const caption=notice?.book===book&&notice.label===provider?provider:"";
 if(!current.length&&!book.photos.size)return null;
 const tools=<>
  {children}
  <div className="hhSourceTools" onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
   {caption&&<span key={caption} className={"hhSourceNotice "+labelClassName} aria-hidden="true"
    style={{"--letters":Array.from(caption).length} as CSSProperties}
    onAnimationEnd={()=>setNotice(null)}>{caption}</span>}
   <button type="button" aria-label="Image credits" aria-haspopup="dialog" onClick={()=>{
    setHistory(Array.from(book.photos.values()).reverse());
    dialog.current?.showModal();
   }}><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <circle cx="10" cy="10" r="8"/><path d="M10 9v6m0-10v2"/></svg></button>
  </div>
  {current.some(photo=>!photo.photographerUrl&&needsVisibleCredit(photo))&&<div className="hhByline" onClick={e=>e.stopPropagation()}>
   {current.filter(photo=>!photo.photographerUrl&&needsVisibleCredit(photo)).map((photo,i)=>
    <div key={i}><Byline photo={photo}/></div>)}
  </div>}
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
