"use client";
import {useState} from "react";
import OneShopLogo from "../components/OneShopLogo";
import {SHOP_HOME_CATEGORIES,SHOP_HOME_FEATURED,type ShopHomeCategory} from "../lib/hudhud-shop-home";
import {AMAZON_COLLECTIONS,AMAZON_AFFILIATE_DISCLOSURE,amazonCollectionUrl} from "../lib/one-shop-amazon";
import {hudHudShoppingIntent,type HudHudShopProduct} from "../lib/hudhud-shopping-intent";
import type {HudHudShopVoice} from "../lib/hudhud-shop-presentation";
import {DecodedPublicPhoto} from "../components/DecodedPublicPhoto";
import {useHudHudShopResults} from "./useHudHudShopResults";
import HudHudShopHero from "./HudHudShopHero";
import "./hudhud-shopping-home.css";

type Selection={subject:string;productUrl?:string};
const price=(value:string|null)=>value?.replace(/^USD\s+/,"$")||"See store price";
function AmazonCollections({filter,onInteraction}:{filter:string;onInteraction?:()=>void}){
 const [expanded,setExpanded]=useState(false);
 const collections=AMAZON_COLLECTIONS.filter(item=>filter==="All"||item.group===filter);
 const visible=filter==="All"&&!expanded?collections.slice(0,6):collections;
 if(!collections.length)return null;
 return <section className="oneShopAmazon" aria-label="Amazon shopping collections">
  <header className="oneShopAmazonHeader"><div><small>1SHOP · CURATED COLLECTIONS</small><h3>Explore on Amazon</h3></div><span className="oneShopAmazonBadge">External retailer</span></header>
  <p className="oneShopAmazonDisclosure">{AMAZON_AFFILIATE_DISCLOSURE}</p>
  <p className="oneShopAmazonNote">Browse suggested categories on Amazon. These links open external search results, not individually reviewed listings. Check each product, its seller, price and suitability before buying.</p>
  <div className="oneShopAmazonGrid">{visible.map(item=>{
   const href=amazonCollectionUrl(item.id);
   if(!href)return null;
   return <article key={item.id} className="oneShopAmazonCard">
    <small>{item.group}</small><h4>{item.title}</h4><p>{item.tip}</p>
    <a href={href} target="_blank" rel="sponsored noopener" onClick={()=>onInteraction?.()} aria-label={"Browse "+item.title+" on Amazon (paid link, opens in a new tab)"}>Browse on Amazon <span aria-hidden="true">↗</span><small>Paid link</small></a>
   </article>;
  })}</div>
  {filter==="All"&&collections.length>6&&<button className="oneShopAmazonMore" type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?"Show fewer collections":"View all "+collections.length+" collections"}</button>}
 </section>;
}
function FeaturedLane({category,onChoose}:{category:ShopHomeCategory;onChoose:(category:ShopHomeCategory,product?:HudHudShopProduct)=>void}){
 const {products,status}=useHudHudShopResults("shop for "+category.query,true);
 return <section className="hhShopFeaturedLane" aria-label={category.label}>
  <header><strong>{category.label}</strong><button type="button" onClick={()=>onChoose(category)}>View all ↗</button></header>
  {status==="loading"?<div className="hhShopFeaturedCards hhShopFeaturedSkeleton" role="status" aria-label="Loading retailer listings">{[0,1,2].map(index=><div key={index} className="hhShopFeaturedPlaceholder" aria-hidden="true"><i/><i/><i/></div>)}</div>:!products.length?<p>{status==="error"?"Store search temporarily unavailable":"No verified listings right now"}</p>:
   <div className="hhShopFeaturedCards">{products.slice(0,3).map(product=><button key={product.productUrl} type="button" className="hhShopFeaturedProduct" onClick={()=>onChoose(category,product)}>
    <span className="hhShopFeaturedImage">{product.imageUrl?<DecodedPublicPhoto src={product.imageUrl} alt={product.title} loading="lazy"/>:<small>Photo unavailable</small>}</span>
    <strong>{product.title}</strong><b>{price(product.price)}</b><small>{product.merchant}</small>
   </button>)}</div>}
 </section>;
}
export default function HudHudShopHome({onClose,speakerOn,onNarrate,onInteraction,userInputActive,standalone=false}:{onClose:()=>void;speakerOn:boolean;onNarrate?:HudHudShopVoice;onInteraction?:()=>void;userInputActive:boolean;standalone?:boolean}){
 const [selection,setSelection]=useState<Selection|null>(null);
 const [filter,setFilter]=useState("All");
 const [search,setSearch]=useState("");
 const [searchError,setSearchError]=useState("");
 const submitSearch=(event:React.FormEvent)=>{
  event.preventDefault();
  const subject=hudHudShoppingIntent("shop for "+search.trim());
  if(!subject){setSearchError("Choose a supported item, such as a prayer mat, Qur’an, hijab or Islamic book.");return;}
  setSearchError("");onInteraction?.();setSelection({subject});
 };
 const select=(category:ShopHomeCategory,product?:HudHudShopProduct)=>{
  const subject=hudHudShoppingIntent("shop for "+category.query);
  if(!subject)return;
  onInteraction?.();setSelection({subject,productUrl:product?.productUrl});
 };
 if(selection)return <HudHudShopHero key={selection.subject+":"+selection.productUrl} subject={selection.subject} initialProductUrl={selection.productUrl} onClose={()=>setSelection(null)} backToShop
  speakerOn={speakerOn} onNarrate={onNarrate} onInteraction={onInteraction} userInputActive={userInputActive}/>;
 const categories=SHOP_HOME_CATEGORIES.filter(category=>filter==="All"||category.group===filter);
 return <section className="shcShopHero hhShopHome" data-open="true" aria-label={standalone?"1Shop storefront":"1Muslim Shop homepage"} onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}
  onKeyDown={event=>{if(event.key==="Escape"){event.stopPropagation();onClose()}}}>
  <button type="button" className="shcShopClose" onClick={onClose} aria-label="Close shop homepage">×</button>
  <div className="shcShopScroll">
   {standalone?<><header className="oneShopHero"><small>1MUSLIM · MARKETPLACE</small><h1>Islamic essentials<br/>&amp; more.</h1><p>Books · Clothing · Prayer · Lifestyle</p><a href="#one-shop-categories">Shop now <span aria-hidden="true">›</span></a></header>
   <form className="oneShopSearch" onSubmit={submitSearch} role="search"><input aria-label="Search 1Shop products" placeholder="Find prayer mats, books, hijabs…" maxLength={140} value={search} onChange={e=>{setSearch(e.target.value);setSearchError("")}}/><button type="submit">Search</button></form>{searchError&&<p role="status" className="oneShopSearchError">{searchError}</p>}</>:<header className="hhShopHomeHeader"><OneShopLogo size={96}/><small>1MUSLIM · MARKETPLACE</small><h2>Discover your next favorite.</h2><p>Worship essentials, modest style, books and thoughtful gifts.</p></header>}
   <nav id={standalone?"one-shop-categories":undefined} className="hhShopHomeFilters" aria-label="Product departments">{["All","Worship","Style","Learning","Home"].map(group=><button type="button" key={group} aria-pressed={filter===group} onClick={()=>setFilter(group)}>{group}</button>)}</nav>
   <div className="hhShopCategoryGrid" data-filter={filter} aria-label="Browse all supported product categories">{categories.map(category=><button key={category.query} type="button" onClick={()=>select(category)}><span>{category.label}</span><span aria-hidden="true">↗</span></button>)}</div>
   {filter==="All"&&<><h3 className="hhShopHomeHeading">Featured finds</h3>{SHOP_HOME_FEATURED.map(category=><FeaturedLane key={category.query} category={category} onChoose={select}/>)}</>}
   <AmazonCollections filter={filter} onInteraction={onInteraction}/>
   <p className="hhShopHomeFootnote">Verified store listings when available. Colors, sizes, prices and availability vary by retailer.</p>
  </div>
 </section>;
}
