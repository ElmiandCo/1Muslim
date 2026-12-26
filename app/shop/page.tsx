"use client";
import {useRouter} from "next/navigation";
import {useEffect,useState} from "react";
import HudHudShopHero from "../search/HudHudShopHero";
import {readHomeShopProductSelection,type HomeShopProductSelection} from "../lib/hudhud-shop-home";
import {hudHudShoppingIntent} from "../lib/hudhud-shopping-intent";
import HudHudShopHome from "../search/HudHudShopHome";
import {ShopHeader} from "./ShopHeader";
import OneShopLogo from "../components/OneShopLogo";
import {useShopSaved} from "./ShopSavedLists";

export default function ShopPage(){
 const router=useRouter(),saved=useShopSaved();
 const [selection,setSelection]=useState<HomeShopProductSelection|null|undefined>(undefined);
 useEffect(()=>{setSelection(readHomeShopProductSelection(new URLSearchParams(window.location.search)))},[]);
 useEffect(()=>{
  if(selection===undefined)return;
  let saved:string|null=null;try{saved=sessionStorage.getItem("1muslim:shop:scroll")}catch{}
  if(saved===null)return;
  const target=Number(saved);if(!Number.isFinite(target)||target<0)return;
  const timer=window.setTimeout(()=>{window.scrollTo({top:target,behavior:"auto"});try{sessionStorage.removeItem("1muslim:shop:scroll")}catch{}},180);
  return()=>window.clearTimeout(timer);
 },[selection]);
 const selectedSubject=selection?hudHudShoppingIntent("shop for "+selection.category):null;
 const goBack=()=>router.push(new URLSearchParams(window.location.search).get("from")==="home-profile"?"/search?profile=1":"/search");
 return <main className="oneShopPage">
  <ShopHeader onBack={goBack} brand={<OneShopLogo size={160}/>}/>
  {saved?.notice&&<p role="status" className="oneShopListNotice">{saved.notice}</p>}
  {selection===undefined?<p role="status">Opening 1Shop…</p>:selection&&selectedSubject?<HudHudShopHero key={selectedSubject+":"+selection.productUrl} subject={selectedSubject} initialProductUrl={selection.productUrl} onClose={()=>setSelection(null)} backToShop speakerOn={false} userInputActive={false}/>:<HudHudShopHome standalone onClose={goBack} speakerOn={false} userInputActive={false}/>}
  <footer className="oneShopFooter">1Shop connects you with verified retailer listings. Purchases and fulfillment are handled by the retailer.</footer>
 </main>;
}
