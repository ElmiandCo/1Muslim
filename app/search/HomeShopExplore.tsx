"use client";
import Link from "next/link";
import {useEffect,useRef,useState,type ReactNode} from "react";
import OneShopLogo from "../components/OneShopLogo";
import {SHOP_HOME_CATEGORIES,SHOP_STOREFRONT_FEATURED,HOME_SHOP_INTERESTS,homeShopDiscoveryLanes,homeShopInterestOrder,homeShopProductHref,homeShopUsdPrice,type ShopHomeCategory,type HomeShopInterest,type HomeShopOrder} from "../lib/hudhud-shop-home";
import type {HudHudShopProduct} from "../lib/hudhud-shopping-intent";
import {DecodedPublicPhoto} from "../components/DecodedPublicPhoto";
import {AMAZON_AFFILIATE_DISCLOSURE} from "../lib/one-shop-amazon";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {useHudHudShopResults} from "./useHudHudShopResults";
import "./home-shop-explore.css";

type Listing=HudHudShopProduct&{href:string;image:string|null};
function CategoryArt({group}:{group:HomeShopInterest}){
 const path={Worship:"M8 4h8v16H8z M8 11l4-4 4 4 M11 17h2",Style:"M8 4l4 3 4-3 5 5-3 4-2-2v9H8v-9l-2 2-3-4z",Learning:"M12 6C9 4 6 4 3 5v15c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1z M12 6v15",Home:"M4 11l8-7 8 7v9H4z M9 20v-7h6v7"}[group];
 return <span className="homeShopArt" data-group={group} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg><i/><i/></span>;
}
function CategoryCard({item,onChoose}:{item:ShopHomeCategory;onChoose:(item:ShopHomeCategory)=>void}){
 return <button type="button" className="homeShopTile homeShopCategoryCard" onClick={()=>onChoose(item)}><CategoryArt group={item.group}/><span className="homeShopTileCopy"><strong>{item.label}</strong><small>Browse collection <span aria-hidden="true">↗</span></small></span></button>;
}
function ProductCard({product}:{product:Listing}){
 const amount=homeShopUsdPrice(product);
 return <Link className="homeShopTile" href={product.href} prefetch={false} aria-label={"View "+product.title+" from "+product.merchant+" in 1Shop"}>
  <span className="homeShopProductPhoto">{product.image?<DecodedPublicPhoto key={product.image} src={product.image} alt={product.title} loading="lazy"/>:<span>Photo unavailable</span>}</span>
  <span className="homeShopTileCopy"><strong>{product.title}</strong><b>{amount===null?"See store price":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(amount)}</b><small>{product.merchant}</small></span>
 </Link>;
}
function Carousel({title,description,children,action}:{title:string;description:string;children:ReactNode;action?:ReactNode}){
 const rail=useRef<HTMLDivElement>(null);
 const [visible,setVisible]=useState(false);
 const [paused,setPaused]=useState(false);
 const lastInteraction=useRef(0);
 const interact=()=>{lastInteraction.current=Date.now()};
 const move=(direction:number)=>{
  const node=rail.current;if(!node)return;
  const step=(node.firstElementChild?.getBoundingClientRect().width||node.clientWidth)+10;
  node.scrollBy({left:direction*step,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});interact();
 };
 useEffect(()=>{
  const node=rail.current;if(!node||typeof IntersectionObserver==="undefined")return;
  const observer=new IntersectionObserver(entries=>setVisible(entries.some(entry=>entry.isIntersecting)),{threshold:.35});observer.observe(node);return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  if(!visible||paused)return;
  const timer=window.setInterval(()=>{
   const node=rail.current;
   if(!node||document.hidden||Date.now()-lastInteraction.current<9000||window.matchMedia("(prefers-reduced-motion: reduce)").matches||
    (navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData||node.closest(".homeShopLane")?.contains(document.activeElement)||node.matches(":hover"))return;
   const end=node.scrollWidth-node.clientWidth;if(end<=4)return;
   const step=(node.firstElementChild?.getBoundingClientRect().width||node.clientWidth)+10;
   node.scrollTo({left:node.scrollLeft>=end-4?0:Math.min(end,node.scrollLeft+step),behavior:"smooth"});
  },5200);
  return()=>clearInterval(timer);
 },[visible,paused]);
 return <section className="homeShopLane" aria-label={title+" on 1Shop"}>
  <header className="homeShopLaneHeading"><div><h3>{title}</h3><p>{description}</p></div><div className="homeShopLaneActions">{action}<button type="button" onClick={()=>setPaused(value=>!value)} aria-label={paused?"Resume automatic "+title+" carousel":"Pause automatic "+title+" carousel"} aria-pressed={paused}>{paused?"▶":"Ⅱ"}</button><button type="button" onClick={()=>move(-1)} aria-label={"Previous "+title+" items"}>‹</button><button type="button" onClick={()=>move(1)} aria-label={"Next "+title+" items"}>›</button></div></header>
  <div className="homeShopMosaic" ref={rail} aria-label={title+" items"} tabIndex={0} onPointerDown={interact} onTouchStart={interact} onTouchMove={interact} onWheel={interact} onFocusCapture={interact} onKeyDown={interact}>{children}</div>
 </section>;
}

/** Existing shared Home mount. No speculative paid lookup, new account
 * storage, signup claims or analytics calls. */
export default function HomeShopExplore(){
 const [category,setCategory]=useState<ShopHomeCategory|null>(null);
 const [order,setOrder]=useState<HomeShopOrder>("newest");
 const [interests,setInterests]=useState<HomeShopInterest[]>([]);
 const [savedInterests,setSavedInterests]=useState<HomeShopInterest[]>([]);
 const [editing,setEditing]=useState(false);
 const choose=(item:ShopHomeCategory)=>setCategory(item);
 const {products,status}=useHudHudShopResults(category?"shop for "+category.query:"",category!==null);
 const listings:Listing[]=products.flatMap(product=>{
  const href=category&&safeGalleryUrl(product.productUrl)&&homeShopProductHref(category.query,product.productUrl);
  return href&&typeof product.title==="string"&&typeof product.merchant==="string"?[{...product,href,image:safeGalleryUrl(product.imageUrl)}]:[];
 });
 const lanes=homeShopDiscoveryLanes(listings,order);
 const newestCategories=homeShopInterestOrder(SHOP_HOME_CATEGORIES,savedInterests).slice(0,6);
 const newestKeys=new Set(newestCategories.map(item=>item.query));
 const featuredCategories=homeShopInterestOrder([...SHOP_STOREFRONT_FEATURED,...SHOP_HOME_CATEGORIES.filter(item=>!SHOP_STOREFRONT_FEATURED.includes(item))],savedInterests);
 const hottestCategories=featuredCategories.filter(item=>!newestKeys.has(item.query)).slice(0,6);
 const saveInterests=()=>{
  if(!interests.length)return;setSavedInterests([...interests]);setEditing(false);
  if(category&&!interests.includes(category.group))setCategory(null);
 };
 const changeInterests=()=>{setInterests([...savedInterests]);setEditing(true)};
 const topDescription=category&&listings.length?(order==="price"?"Current USD prices, low to high; unknown prices last":"Recently checked retailer listings"):
  status==="loading"?"Finding retailer listings…":category?"No verified listings available. Explore another category.":"Explore a collection to view recently checked products.";
 return <section className="homeShopExplore" aria-label="Explore 1Shop">
  <header className="homeShopBrand"><div><OneShopLogo size={82}/><div><h2>Find your next favorite.</h2><p>Worship, modest style, learning &amp; gifts.</p></div></div><Link href="/shop" prefetch={false} aria-label="Open 1Shop storefront">Shop ↗</Link></header>
  <nav className="homeShopCategories" aria-label="1Shop product categories"><button type="button" aria-pressed={!category} onClick={()=>setCategory(null)}>All</button>{SHOP_HOME_CATEGORIES.map(item=><button key={item.query} type="button" aria-pressed={category?.query===item.query} onClick={()=>choose(item)}>{item.label}</button>)}</nav>
  <Carousel title="Newest" description={topDescription} action={<button type="button" className="homeShopPriceSort" aria-pressed={order==="price"} onClick={()=>setOrder(value=>value==="price"?"newest":"price")}>By Price <span aria-hidden="true">{order==="price"?"↑":"↕"}</span></button>}>
   {lanes.newest.length?lanes.newest.map(product=><ProductCard key={product.productUrl} product={product}/>):newestCategories.map(item=><CategoryCard key={item.query} item={item} onChoose={choose}/>)}
  </Carousel>
  <Link className="homeShopFullStore" href="/shop" prefetch={false}><span><strong>Open the full store</strong><small>All collections and verified retailer listings</small></span><span aria-hidden="true">↗</span></Link>
  <Carousel title="Hottest" description={lanes.hottest.length?"Featured retailer picks · not a sales ranking":"Curated collections · explore more"}>
   {lanes.hottest.length?lanes.hottest.map(product=><ProductCard key={product.productUrl} product={product}/>):hottestCategories.map(item=><CategoryCard key={item.query} item={item} onChoose={choose}/>)}
  </Carousel>
  <section className="homeShopClub" aria-label="1Shop Finds and Deals">
   <div className="homeShopClubMark" aria-hidden="true">✦</div><div className="homeShopClubCopy"><h3>1Shop Finds &amp; Deals</h3><p>{savedInterests.length?"Your picks: "+savedInterests.join(" · "):"Make shopping feel more like you. Choose your favorite collections for this visit."}</p></div>
   {!editing?<button type="button" onClick={changeInterests}>{savedInterests.length?"Edit interests":"Choose interests"}</button>:<div className="homeShopClubEdit"><div role="group" aria-label="Favorite shopping departments">{HOME_SHOP_INTERESTS.map(group=><button key={group} type="button" aria-pressed={interests.includes(group)} onClick={()=>setInterests(old=>old.includes(group)?old.filter(value=>value!==group):[...old,group])}>{group}</button>)}</div><button type="button" className="homeShopClubSave" disabled={!interests.length} onClick={saveInterests}>Save my interests</button><button type="button" onClick={()=>{setInterests([]);setSavedInterests([]);setEditing(false)}}>Clear interests</button><button type="button" onClick={()=>setEditing(false)}>Cancel</button><small>Free. Interests stay in this visit; no emails or alerts yet.</small></div>}
  </section>
  <small className="homeShopDisclosure">{AMAZON_AFFILIATE_DISCLOSURE} Prices and availability are shown by the retailer. Check each product’s suitability before buying.</small>
 </section>;
}
