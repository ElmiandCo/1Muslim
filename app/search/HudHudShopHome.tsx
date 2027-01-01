"use client";
import {useEffect,useRef,useState} from "react";
import OneShopLogo from "../components/OneShopLogo";
import {SHOP_HOME_CATEGORIES,SHOP_HOME_FEATURED,SHOP_STOREFRONT_FEATURED,SHOP_STOREFRONT_LAYOUTS,type ShopHomeCategory} from "../lib/hudhud-shop-home";
import ShopListingMedia from "./ShopListingMedia";
import {ShopSaveButtons,ShopSavedBoundary,ShopSaveNotice} from "../shop/ShopSavedLists";
import {ShopSearchPill} from "../shop/ShopHeader";
import {AMAZON_COLLECTIONS,AMAZON_AFFILIATE_DISCLOSURE,amazonCollectionUrl} from "../lib/one-shop-amazon";
import AmazonBuyNow,{AMAZON_TRADEMARK_NOTICE} from "../components/AmazonBuyNow";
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
  <p className="oneShopAmazonTrademark">{AMAZON_TRADEMARK_NOTICE}</p>
  <p className="oneShopAmazonNote">Browse suggested categories on Amazon. These links open external search results, not individually reviewed listings. Check each product, its seller, price and suitability before buying.</p>
  <div className="oneShopAmazonGrid">{visible.map(item=>{
   const href=amazonCollectionUrl(item.id);
   if(!href)return null;
   return <article key={item.id} className="oneShopAmazonCard">
    <small>{item.group}</small><h4>{item.title}</h4><p>{item.tip}</p>
    <a href={href} target="_blank" rel="sponsored noopener" onClick={()=>onInteraction?.()} aria-label={"Buy now, "+item.title+" (paid link, opens in a new tab)"}><AmazonBuyNow/><small>Paid link</small></a>
   </article>;
  })}</div>
  {filter==="All"&&collections.length>6&&<button className="oneShopAmazonMore" type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?"Show fewer collections":"View all "+collections.length+" collections"}</button>}
 </section>;
}
/** One existing featured category, with native scrolling and no timer or new feed.
 * Product facts and the selected retailer identity stay on the same card. */
function ProductSlideshow({category,listings,onChoose}:{category:ShopHomeCategory;listings:HudHudShopProduct[];onChoose:(category:ShopHomeCategory,product?:HudHudShopProduct)=>void}){
 const track=useRef<HTMLDivElement|null>(null);
 const [active,setActive]=useState(0);
 const current=Math.min(active,listings.length-1);
 const go=(index:number)=>{
  const node=track.current;if(!node)return;
  const card=node.children[Math.max(0,Math.min(index,listings.length-1))] as HTMLElement|undefined;
  if(!card)return;
  const left=node.scrollLeft+card.getBoundingClientRect().left-node.getBoundingClientRect().left;
  node.scrollTo({left,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
 };
 return <>
  <div ref={track} className="oneShopHeroTrack" tabIndex={0} role="group" aria-label={category.label+" product slides"}
   onScroll={event=>{
    const node=event.currentTarget,start=node.getBoundingClientRect().left;
    let closest=0,distance=Infinity;
    Array.from(node.children).forEach((card,index)=>{const next=Math.abs(card.getBoundingClientRect().left-start);if(next<distance){distance=next;closest=index}});
    setActive(closest);
   }} onKeyDown={event=>{
    if(event.target!==event.currentTarget)return;
    const index=event.key==="ArrowLeft"?current-1:event.key==="ArrowRight"?current+1:event.key==="Home"?0:event.key==="End"?listings.length-1:null;
    if(index===null)return;
    event.preventDefault();go(index);
   }}>
   {listings.map((product,index)=><article className="oneShopProductCard oneShopHeroSlide" key={product.productUrl} role="group" aria-roledescription="slide" aria-label={(index+1)+" of "+listings.length}>
    <ShopListingMedia product={product} onChoose={()=>onChoose(category,product)}/>
    <button type="button" className="oneShopProductDetails oneShopHeroDetails" onClick={()=>onChoose(category,product)} aria-label={"View "+product.title+" from "+product.merchant}>
     <small>{product.merchant}</small><strong>{product.title}</strong><b>{price(product.price)}</b><span className="oneShopHeroView">View product <span aria-hidden="true">↗</span></span>
    </button>
    <ShopSaveButtons product={product}/>
   </article>)}
  </div>
  {listings.length>1&&<div className="oneShopHeroPagination">
   <span aria-live="polite">{current+1} / {listings.length}</span>
   <div className="oneShopHeroDots" role="group" aria-label="Choose product slide">{listings.map((product,index)=><button type="button" key={product.productUrl} aria-label={"Show product "+(index+1)+": "+product.title} aria-current={current===index?"true":undefined} onClick={()=>go(index)}><i aria-hidden="true"/></button>)}</div>
  </div>}
 </>;
}
function FeaturedLane({category,onChoose,standalone=false,layout="rail",eager=false}:{category:ShopHomeCategory;onChoose:(category:ShopHomeCategory,product?:HudHudShopProduct)=>void;standalone?:boolean;layout?:"showcase"|"grid"|"rail"|"hero";eager?:boolean}){
 const shelf=useRef<HTMLElement|null>(null);
 const [near,setNear]=useState(!standalone||eager);
 useEffect(()=>{
  if(!standalone||near)return;
  const node=shelf.current;if(!node)return;
  if(typeof IntersectionObserver==="undefined"){setNear(true);return}
  const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){setNear(true);observer.disconnect()}},{rootMargin:"140px 0px"});
  observer.observe(node);return()=>observer.disconnect();
 },[near,standalone]);
 const {products,status,error,retry}=useHudHudShopResults("shop for "+category.query,near);
 const listings=products.slice(0,standalone?9:3);
 if(standalone&&layout==="hero")return <section ref={shelf} className="oneShopProductHero" aria-label="Featured 1Shop products" aria-roledescription="carousel">
  <header className="oneShopProductHeroHeading"><div><small>1SHOP · FEATURED FINDS</small><h1>{category.label}</h1></div><span>{listings.length>1?"Swipe to explore":"Retailer listings"}</span></header>
  {!near||status==="idle"||status==="loading"?<div className="oneShopHeroState" role="status">Checking retailer listings…</div>:!listings.length?<div className="oneShopHeroState"><p role="status">{status==="error"?error||"Store search is temporarily unavailable.":"No verified listings right now."}</p><button type="button" onClick={retry}>Retry</button><a href="#one-shop-categories">Browse categories</a></div>:<ProductSlideshow category={category} listings={listings} onChoose={onChoose}/>}
 </section>;
 return <section ref={shelf} className={"hhShopFeaturedLane"+(standalone?" oneShopShelf":"")} data-layout={standalone?layout:undefined} aria-label={category.label}>
  <header><div>{standalone&&<small className="oneShopShelfEyebrow">{category.group} · Retailer listings</small>}<strong>{category.label}</strong></div><button type="button" onClick={()=>onChoose(category)}>View all ↗</button></header>
  {!near||status==="idle"||status==="loading"?<div className="hhShopFeaturedCards hhShopFeaturedSkeleton" role="status" aria-label="Loading retailer listings">{[0,1,2,3].slice(0,standalone?4:3).map(index=><div key={index} className="hhShopFeaturedPlaceholder" aria-hidden="true"><i/><i/><i/></div>)}</div>:!listings.length?<div className="oneShopShelfEmpty"><p role="status">{status==="error"?error||"Store search is temporarily unavailable.":"No verified listings right now."}</p><button type="button" onClick={retry}>Retry</button></div>:
   <div className="hhShopFeaturedCards">{listings.map(product=>standalone?<article key={product.productUrl} className="oneShopProductCard">
    <ShopListingMedia product={product} onChoose={()=>onChoose(category,product)}/>
    <button type="button" className="oneShopProductDetails" onClick={()=>onChoose(category,product)} aria-label={"View "+product.title+" from "+product.merchant}>
     <strong>{product.title}</strong><b>{price(product.price)}</b><small>{product.merchant}</small>
    </button>
    <ShopSaveButtons product={product}/>
   </article>:<article key={product.productUrl} className="hhShopFeaturedProductCard"><button type="button" className="hhShopFeaturedProduct" onClick={()=>onChoose(category,product)}>
    <span className="hhShopFeaturedImage">{product.imageUrl?<DecodedPublicPhoto src={product.imageUrl} alt={product.title} loading="lazy"/>:<small>Photo unavailable</small>}</span>
    <strong>{product.title}</strong><b>{price(product.price)}</b><small>{product.merchant}</small>
   </button><ShopSaveButtons product={product}/></article>)}</div>}
 </section>;
}
type ShopHomeProps={onClose:()=>void;speakerOn:boolean;onNarrate?:HudHudShopVoice;onInteraction?:()=>void;userInputActive:boolean;standalone?:boolean};
export default function HudHudShopHome(props:ShopHomeProps){
 return <ShopSavedBoundary><HudHudShopHomeContent {...props}/></ShopSavedBoundary>;
}
function HudHudShopHomeContent({onClose,speakerOn,onNarrate,onInteraction,userInputActive,standalone=false}:ShopHomeProps){
 const [selection,setSelection]=useState<Selection|null>(null);
 const [filter,setFilter]=useState("All");
 const [search,setSearch]=useState("");
 const [searchError,setSearchError]=useState("");
 const submitSearch=()=>{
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
 const storefrontLanes=filter==="All"?SHOP_STOREFRONT_FEATURED:categories.slice(0,6);
 return <section className="shcShopHero hhShopHome" data-open="true" aria-label={standalone?"1Shop storefront":"1Muslim Shop homepage"} onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}
  onKeyDown={event=>{if(event.key==="Escape"){event.stopPropagation();onClose()}}}>
  <button type="button" className="shcShopClose" onClick={onClose} aria-label="Close shop homepage">×</button>
  <div className="shcShopScroll">
   <ShopSaveNotice/>
   {standalone?<><ShopSearchPill value={search} onChange={value=>{setSearch(value);setSearchError("")}} onSubmit={submitSearch} placeholder="Find prayer mats, books, hijabs…" label="Search 1Shop products"/>{searchError&&<p role="status" className="oneShopSearchError">{searchError}</p>}
   {storefrontLanes[0]&&<FeaturedLane key={storefrontLanes[0].query} category={storefrontLanes[0]} onChoose={select} standalone layout="hero" eager/>}</>:<header className="hhShopHomeHeader"><OneShopLogo size={96}/><small>1MUSLIM · MARKETPLACE</small><h2>Discover your next favorite.</h2><p>Worship essentials, modest style, books and thoughtful gifts.</p></header>}
   <nav id={standalone?"one-shop-categories":undefined} className="hhShopHomeFilters" aria-label="Product departments">{["All","Worship","Style","Learning","Home"].map(group=><button type="button" key={group} aria-pressed={filter===group} onClick={()=>setFilter(group)}>{group}</button>)}</nav>
   <div className="hhShopCategoryGrid" data-filter={filter} aria-label="Browse all supported product categories">{categories.map(category=><button key={category.query} type="button" onClick={()=>select(category)}><span>{category.label}</span><span aria-hidden="true">↗</span></button>)}</div>
   {standalone?<><h2 className="oneShopSectionTitle">{filter==="All"?"Discover real products":filter+" essentials"}</h2><div className="oneShopShelves" key={filter}>{storefrontLanes.slice(1).map((category,index)=><FeaturedLane key={category.query} category={category} onChoose={select} standalone layout={SHOP_STOREFRONT_LAYOUTS[(index+1)%SHOP_STOREFRONT_LAYOUTS.length]}/>)}</div></>:filter==="All"&&<><h3 className="hhShopHomeHeading">Featured finds</h3>{SHOP_HOME_FEATURED.map(category=><FeaturedLane key={category.query} category={category} onChoose={select}/>)}</>}
   <AmazonCollections filter={filter} onInteraction={onInteraction}/>
   <p className="hhShopHomeFootnote">Verified store listings when available. Colors, sizes, prices and availability vary by retailer.</p>
  </div>
 </section>;
}
