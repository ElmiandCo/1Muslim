"use client";
import Link from "next/link";
import {useState} from "react";
import {SHOP_HOME_FEATURED,homeShopProductHref} from "../lib/hudhud-shop-home";
import {DecodedPublicPhoto} from "../components/DecodedPublicPhoto";
import {AMAZON_AFFILIATE_DISCLOSURE} from "../lib/one-shop-amazon";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {useHudHudShopResults} from "./useHudHudShopResults";
import "./home-shop-explore.css";

/** One scroll surface, two staggered rows. No speculative paid retailer search on Home mount. */
export default function HomeShopExplore(){
 const [category,setCategory]=useState(0);
 const [requested,setRequested]=useState(false);
 const [failed,setFailed]=useState<Set<string>>(()=>new Set());
 const current=SHOP_HOME_FEATURED[category];
 const {products,status}=useHudHudShopResults("shop for "+current.query,requested);
 const images=products.flatMap(product=>{
  const image=safeGalleryUrl(product.imageUrl);
  const href=safeGalleryUrl(product.productUrl)&&homeShopProductHref(current.query,product.productUrl);
  return image&&href&&!failed.has(image)?[{product,image,href}]:[];
 }).slice(0,8);
 return <section className="homeShopExplore" aria-label="Explore 1Shop">
  <header><h2>1Shop</h2><Link href="/shop" prefetch={false}>Explore shop ↗</Link></header>
  <nav aria-label="1Shop product categories">{SHOP_HOME_FEATURED.map((item,index)=><button key={item.query} type="button" aria-pressed={category===index&&requested} onClick={()=>{setCategory(index);setRequested(true)}}>{item.label}</button>)}</nav>
  {images.length>0?<div className="homeShopMosaic" aria-label="Retailer product photos" tabIndex={0}>
   <div className="homeShopMosaicTrack">{[0,1].map(row=><div className="homeShopMosaicRow" key={row}>{images.filter((_,index)=>index%2===row).map(({product,image,href})=><Link key={product.productUrl} href={href} prefetch={false} aria-label={"View "+product.title+" from "+product.merchant+" in 1Shop"} title={product.title}>
    <DecodedPublicPhoto key={image} src={image} alt={product.title} loading="lazy" onError={()=>setFailed(old=>new Set([...old,image].slice(-32)))}/>
   </Link>)}</div>)}</div>
  </div>:<p role="status">{!requested?"Choose a category to see actual retailer product photos.":status==="loading"?"Finding retailer products…":"No verified product photos are available right now. Browse 1Shop."}</p>}
  <small>{AMAZON_AFFILIATE_DISCLOSURE} Prices and availability are shown by the retailer.</small>
 </section>;
}
