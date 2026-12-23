"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {DecodedPublicPhoto} from "../../components/DecodedPublicPhoto";
import {ShopHeader,ShopSearchPill} from "../ShopHeader";
import {useShopSaved} from "../ShopSavedLists";
import {matchingSaved,savedImage,type SavedEntry,type SavedKind} from "../saved-list.mjs";
function soundAllowed(){try{return localStorage.getItem("1muslim:hudhud:voice-read-aloud")!=="off"}catch{return false}}
function playPop(enabled:boolean,exit=false){
 if(!enabled||!soundAllowed())return;
 try{
  const context=new AudioContext(),osc=context.createOscillator(),gain=context.createGain(),now=context.currentTime;
  osc.type="sine";osc.frequency.setValueAtTime(exit?420:620,now);osc.frequency.exponentialRampToValueAtTime(exit?95:310,now+(exit ? .23 : .09));
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.045,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+(exit ? .28 : .12));
  osc.connect(gain);gain.connect(context.destination);osc.onended=()=>{void context.close().catch(()=>{})};
  osc.start(now);osc.stop(now+(exit ? .3 : .14));void context.resume().catch(()=>{void context.close().catch(()=>{})});
 }catch{}
}
function SavedCard({row,kind,departing,sound,onLeave}:{row:SavedEntry;kind:SavedKind;departing:boolean;sound:boolean;onLeave:()=>boolean}){
 const [pending,setPending]=useState<"remove"|"purchased"|null>(null);
 const image=savedImage(row);
 const ask=(reason:"remove"|"purchased")=>{playPop(sound);setPending(reason)};
 return <article className="oneShopSavedCard" data-pending={!!pending&&!departing} data-departing={departing} aria-hidden={departing||undefined} inert={departing||undefined}>
  <div className="oneShopSavedPhoto">{image?<DecodedPublicPhoto src={image} alt={row.title} loading="lazy"/>:<span>Saved product<br/>Photo not current</span>}</div>
  <div className="oneShopSavedCopy"><small>{row.merchant}</small><h3>{row.title}</h3>
   <a href={row.productUrl} target="_blank" rel="noopener noreferrer">Shop at retailer ↗</a>
   {!pending?<div className="oneShopSavedControls">
    {kind==="toBuy"&&<button type="button" onClick={()=>ask("purchased")}>I Bought It</button>}
    <button type="button" onClick={()=>ask("remove")}>{kind==="liked"?"Unlike":"Remove"}</button>
   </div>:<div className="oneShopRemoveConfirm" role="group" aria-label="Confirm removal">
    <p>{pending==="purchased"?"Mark as purchased and remove from To-Buy?":"Remove this item from this list?"}</p>
    <button type="button" onClick={()=>{setPending(null);playPop(sound)}}>Put Back</button>
    <button type="button" onClick={()=>{if(onLeave())playPop(sound,true)}}>Leave</button>
   </div>}
  </div>
 </article>
}
function SavedSection({rows,kind,sound,onRemove}:{rows:SavedEntry[];kind:SavedKind;sound:boolean;onRemove:(row:SavedEntry,kind:SavedKind)=>boolean}){
 const [departures,setDepartures]=useState<{row:SavedEntry;index:number}[]>([]);
 const timers=useRef<Set<number>>(new Set());
 useEffect(()=>()=>{timers.current.forEach(timer=>window.clearTimeout(timer));timers.current.clear()},[]);
 const list=rows.map(row=>({row,departing:false}));
 for(const item of departures){if(!rows.some(row=>row.productUrl===item.row.productUrl))list.splice(Math.min(item.index,list.length),0,{row:item.row,departing:true})}
 const remove=(row:SavedEntry,index:number)=>{
  if(!onRemove(row,kind))return false;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return true;
  setDepartures(old=>[...old.filter(item=>item.row.productUrl!==row.productUrl),{row,index}]);
  const timer=window.setTimeout(()=>{setDepartures(old=>old.filter(item=>item.row.productUrl!==row.productUrl));timers.current.delete(timer)},1000);timers.current.add(timer);
  return true;
 };
 return <section className="oneShopSavedSection" aria-label={kind==="toBuy"?"To-Buy items":"Liked items"}>
  <header><h2>{kind==="toBuy"?"To-Buy":"Liked"}</h2><span aria-live="polite">{rows.length}</span></header>
  {!list.length?<div className="oneShopSavedEmpty"><span aria-hidden="true">{kind==="toBuy"?"◫":"♡"}</span><p>{kind==="toBuy"?"No matching To-Buy items.":"No matching liked products."}</p><Link href="/shop">Explore 1Shop ↗</Link></div>:
   <div className={"oneShopSavedDeck "+(kind==="liked"?"oneShopLikedRail":"oneShopToBuyGrid")}>{list.map(({row,departing},index)=><SavedCard key={row.productUrl} row={row} kind={kind} departing={departing} sound={sound} onLeave={()=>remove(row,index)}/>)}</div>}
 </section>
}
export default function ToBuyPage(){
 const router=useRouter(),saved=useShopSaved();
 const [query,setQuery]=useState(""),[sound,setSound]=useState(false);
 const snapshot=saved?.snapshot;
 return <main className="oneShopPage oneShopSavedPage">
  <ShopHeader onBack={()=>router.push("/shop")} listPage/>
  <div className="oneShopSavedInner">
   <header className="oneShopSavedHeading"><div><small>1SHOP · YOUR COLLECTION</small><h1>To-Buy List</h1><p>Everything you want, in one place.</p></div><button type="button" aria-pressed={sound} onClick={()=>{if(!sound)playPop(true);setSound(value=>!value)}}>{sound?"Sound on":"Sound off"}</button></header>
   <ShopSearchPill value={query} onChange={setQuery} onSubmit={()=>{}} placeholder="Find saved or liked products…" label="Search your saved products"/>
   <p className="oneShopSavedNote">{snapshot?.scope.member?"Saved for your account in this browser.":"Guest list is saved in this browser tab."} Purchase at the retailer. Mark items bought yourself; 1Shop does not receive individual order receipts.</p>
   {saved?.notice&&<p role="status" className="oneShopListNotice">{saved.notice}</p>}
   {!snapshot?<p role="status">Opening your list…</p>:<div key={snapshot.scope.key}>
    <SavedSection rows={matchingSaved(snapshot.rows,"toBuy",query)} kind="toBuy" sound={sound} onRemove={(row,kind)=>saved?.setSaved(row,kind,false)??false}/>
    <SavedSection rows={matchingSaved(snapshot.rows,"liked",query)} kind="liked" sound={sound} onRemove={(row,kind)=>saved?.setSaved(row,kind,false)??false}/>
   </div>}
   <p className="oneShopSavedNote">Removing an item from To-Buy does not remove its Like. Prices and availability are checked at the retailer.</p>
  </div>
 </main>
}
