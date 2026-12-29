"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useLayoutEffect,useRef,type FormEvent,type ReactNode} from "react";
import OneShopLogo from "../components/OneShopLogo";
import {homeSearchComposerHeight,homeSearchEnterSubmits} from "../search/home-search-composer";
import {useShopSaved} from "./ShopSavedLists";
export function ShopHeader({onBack,listPage=false,brand}:{onBack:()=>void;listPage?:boolean;brand?:ReactNode}){
 const saved=useShopSaved();const count=saved?.snapshot?.rows.filter(row=>row.toBuy).length??0;
 return <header className="oneShopTop">
  <button type="button" onClick={onBack} aria-label={listPage?"Back to 1Shop":"Back to 1Muslim"}>‹</button>
  <Link href="/shop" className="oneShopBrand" aria-label="1Shop home">{brand??<OneShopLogo size={160}/> }</Link>
  <Link href="/shop/to-buy" className="oneShopCart" aria-current={listPage?"page":undefined} aria-label={"To-Buy List, "+count+" items"}>
   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h2l2.5 11h11l2.5-8H6"/><circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/></svg>
   {!!count&&<span className="oneShopCartCount">{count}</span>}<small>To-Buy List</small>
  </Link>
 </header>
}
export function ShopSearchPill({value,onChange,onSubmit,placeholder,label}:{value:string;onChange:(value:string)=>void;onSubmit:()=>void;placeholder:string;label:string}){
 const router=useRouter(),saved=useShopSaved(),avatar=saved?.avatar;
 const input=useRef<HTMLTextAreaElement|null>(null);
 useLayoutEffect(()=>{const node=input.current;if(!node)return;node.style.height="40px";node.style.height=homeSearchComposerHeight(node.scrollHeight)+"px"},[value]);
 const launch=(q="")=>{
  try{sessionStorage.setItem("1muslim:shop:scroll",String(window.scrollY))}catch{}
  router.push("/lookup?from=shop"+(q?"&q="+encodeURIComponent(q):""));
 };
 // Opening the search field enters one focused sitewide discovery surface,
 // not a second inline store-only form. No search or media provider fires on focus.
 const submit=(event:FormEvent)=>{event.preventDefault();const q=value.trim().slice(0,90);if(q)launch(q);else onSubmit()};
 return <form className="oneShopSearchPill" role="search" aria-label={label} onSubmit={submit}>
  {saved?.snapshot?.scope.member?<Link href="/profile" className="oneShopSearchAvatar" aria-label="Your profile">{avatar?.src?<img src={avatar.src} alt="" referrerPolicy="no-referrer"/>:<span>{avatar?.initials||"M"}</span>}</Link>:<span className="oneShopSearchAvatar" aria-hidden="true">1</span>}
  <textarea ref={input} rows={1} value={value} onChange={event=>onChange(event.target.value)} onFocus={()=>launch()} placeholder={placeholder} aria-label="Search 1Muslim products, posts, pages and recents" autoComplete="off" maxLength={140} onKeyDown={event=>{
   if(homeSearchEnterSubmits(event.key,event.shiftKey,event.nativeEvent.isComposing,true)){event.preventDefault();event.currentTarget.form?.requestSubmit()}
  }}/>
  {value&&<button className="oneShopSearchClear" type="button" aria-label="Clear search" onClick={()=>{onChange("");input.current?.focus()}}>×</button>}
  <button className="oneShopSearchSend" type="submit" aria-label="Search across 1Muslim">↗</button>
 </form>
}
