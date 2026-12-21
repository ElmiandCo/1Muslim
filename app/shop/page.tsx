"use client";
import {useRouter} from "next/navigation";
import HudHudShopHome from "../search/HudHudShopHome";
import OneShopLogo from "../components/OneShopLogo";
import "./shop.css";

export default function ShopPage(){
 const router=useRouter();
 const goBack=()=>router.push(new URLSearchParams(window.location.search).get("from")==="home-profile"?"/search?profile=1":"/search");
 return <main className="oneShopPage">
  <header className="oneShopTop"><button type="button" onClick={goBack} aria-label="Back to 1Muslim">‹</button><span className="oneShopBrand"><OneShopLogo size={96}/></span><span className="oneShopTopNote">Marketplace</span></header>
  <HudHudShopHome standalone onClose={goBack} speakerOn={false} userInputActive={false}/>
  <footer className="oneShopFooter">1Shop connects you with verified retailer listings. Purchases and fulfillment are handled by the retailer.</footer>
 </main>;
}
