"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import OneShopLogo from "../components/OneShopLogo";
import {SHOP_HOME_CATEGORIES,homeShopProductHref,homeShopUsdPrice,type ShopHomeCategory} from "../lib/hudhud-shop-home";
import type {HudHudShopProduct} from "../lib/hudhud-shopping-intent";
import {DecodedPublicPhoto} from "../components/DecodedPublicPhoto";
import {AMAZON_AFFILIATE_DISCLOSURE} from "../lib/one-shop-amazon";
import {HOME_GALLERY_PHOTOS,safeGalleryUrl} from "./search-home-gallery-data";
import {useHudHudShopResults} from "./useHudHudShopResults";
import {ShopSaveButtons,ShopSavedBoundary,ShopSaveNotice} from "../shop/ShopSavedLists";
import "./home-shop-explore.css";

type Listing=HudHudShopProduct&{href:string;image:string|null};
const newestCategories=[0,1,2,3,4,5].map(i=>SHOP_HOME_CATEGORIES[i]);
const hottestCategories=[9,7,14,6,8,10].map(i=>SHOP_HOME_CATEGORIES[i]);
const lifestyle=HOME_GALLERY_PHOTOS.filter(p=>p.source==="Pexels"&&["Muslim women and community","Muslim women praying together outdoors","Muslim women working together"].includes(p.title)).map(p=>({src:p.imageUrl,alt:p.title}));
type Slide={src:string;alt:string};

/** Read the existing moderated, quota-bounded category endpoint only when
 * the actual card comes into view. No refresh or merchant request per slide. */
function useVisibleCard(){
 const ref=useRef<HTMLDivElement>(null);
 const [visible,setVisible]=useState(false),[seen,setSeen]=useState(false);
 useEffect(()=>{
  const node=ref.current;if(!node)return;
  if(typeof IntersectionObserver==="undefined"){setVisible(true);setSeen(true);return}
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(entry.isIntersecting)setSeen(true)},{threshold:.2});
  observer.observe(node);return()=>observer.disconnect();
 },[]);
 return {ref,visible,seen};
}

function PhotoSlideshow({slides,visible,paused,cover=false}:{slides:Slide[];visible:boolean;paused:boolean;cover?:boolean}){
 const signature=JSON.stringify(slides);
 const [frame,setFrame]=useState<Slide|null>(null);
 const frameRef=useRef<Slide|null>(null);
 useEffect(()=>{
  const choices=JSON.parse(signature) as Slide[];
  if(!choices.length){frameRef.current=null;setFrame(null);return}
  let stopped=false,timer=0,loading:HTMLImageElement|null=null,attempt=0;
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  const clear=()=>{window.clearTimeout(timer);if(loading){loading.onload=null;loading.onerror=null;loading=null}};
  const allowed=()=>visible&&!paused&&!document.hidden&&!motion.matches;
  let index=choices.findIndex(item=>item.src===frameRef.current?.src);
  if(index<0){frameRef.current=null;setFrame(null)}
  const schedule=()=>{if(choices.length>1&&allowed())timer=window.setTimeout(advance,4000)};
  const advance=()=>{
   if(stopped||document.hidden||!visible)return;
   if(frameRef.current&&!allowed())return;
   if(attempt>=choices.length)return;
   index=(index+1)%choices.length;const candidate=choices[index];attempt++;
   const img=new Image();loading=img;img.referrerPolicy="no-referrer";img.decoding="async";
   const finish=(ok:boolean)=>{
    if(stopped||loading!==img)return;clear();
    if(!ok){advance();return}
    frameRef.current=candidate;setFrame(candidate);attempt=0;schedule();
   };
   img.onload=()=>{void (img.decode?img.decode():Promise.resolve()).then(()=>finish(Boolean(img.naturalWidth&&img.naturalHeight)),()=>finish(false))};
   img.onerror=()=>finish(false);timer=window.setTimeout(()=>finish(false),6500);img.src=candidate.src;
  };
  const restart=()=>{clear();attempt=0;if(frameRef.current)schedule();else advance()};
  restart();document.addEventListener("visibilitychange",restart);motion.addEventListener("change",restart);
  return()=>{stopped=true;clear();document.removeEventListener("visibilitychange",restart);motion.removeEventListener("change",restart)};
 },[signature,visible,paused]);
 return <span className="homeShopSlide" data-cover={cover}>{frame&&<img key={frame.src} src={frame.src} alt={frame.alt} referrerPolicy="no-referrer" onError={()=>{frameRef.current=null;setFrame(null)}}/>}</span>;
}

function distinctProductSlides(products:HudHudShopProduct[]){
 const urls=new Set<string>(),images=new Set<string>(),merchants=new Set<string>();
 const unique=products.flatMap(p=>{
  const src=safeGalleryUrl(p.imageUrl),page=safeGalleryUrl(p.productUrl);
  if(!src||!page||!p.title||!p.merchant||urls.has(page)||images.has(src))return [];
  urls.add(page);images.add(src);return [{src,alt:p.title+" · "+p.merchant,merchant:p.merchant}];
 });
 const first=unique.filter(p=>{if(merchants.has(p.merchant))return false;merchants.add(p.merchant);return true});
 return [...first,...unique.filter(p=>!first.includes(p))].slice(0,6).map(({src,alt})=>({src,alt}));
}
function CategoryCard({item,onChoose,paused}:{item:ShopHomeCategory;onChoose:(item:ShopHomeCategory)=>void;paused:boolean}){
 const {ref,visible,seen}=useVisibleCard();
 const {products,status}=useHudHudShopResults("shop for "+item.query,seen);
 const slides=useMemo(()=>distinctProductSlides(products),[products]);
 return <div ref={ref} className="homeShopCategoryWrap"><button type="button" className="homeShopTile homeShopCategoryCard" aria-label={"Open "+item.label+" collection"} onClick={()=>onChoose(item)}>
  <span className="homeShopCategoryPhoto"><PhotoSlideshow slides={slides} visible={visible} paused={paused}/>
  {!slides.length&&<span className="homeShopPhotoStatus">{seen&&status!=="loading"?"No verified photo yet":"Checking retailer photos…"}</span>}</span>
  <span className="homeShopCategoryCaption"><strong>{item.label}</strong><span aria-hidden="true">↗</span></span>
 </button></div>;
}
function ProductCard({product}:{product:Listing}){
 const amount=homeShopUsdPrice(product);
 return <article className="homeShopTile homeShopProductCard"><Link className="homeShopProductLink" href={product.href} prefetch={false} aria-label={"View "+product.title+" from "+product.merchant+" in 1Shop"}>
  <span className="homeShopProductPhoto">{product.image?<DecodedPublicPhoto key={product.image} src={product.image} alt={product.title} loading="lazy"/>:<span>Photo unavailable</span>}</span>
  <span className="homeShopTileCopy"><strong>{product.title}</strong><b>{amount===null?"See store price":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(amount)}</b><small>{product.merchant}</small></span>
 </Link><ShopSaveButtons product={product}/></article>;
}
function Carousel({title,description,children}:{title:string;description:string;children:ReactNode}){
 return <section className="homeShopLane" aria-label={title+" on 1Shop"}>
  <header className="homeShopLaneHeading"><div><h3>{title}</h3><p>{description}</p></div></header>
  <div className="homeShopMosaic" role="group" aria-label={title+" items"} tabIndex={0} onKeyDown={event=>{
   if(event.target!==event.currentTarget||!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
   event.preventDefault();const node=event.currentTarget;
   const behavior=window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";
   if(event.key==="Home"||event.key==="End"){node.scrollTo({left:event.key==="Home"?0:node.scrollWidth,behavior});return;}
   const step=(node.firstElementChild?.getBoundingClientRect().width||node.clientWidth)+10;
   node.scrollBy({left:event.key==="ArrowLeft"?-step:step,behavior});
  }}>{children}</div>
 </section>;
}
function FullStore({paused}:{paused:boolean}){
 const {ref,visible}=useVisibleCard();
 return <div ref={ref}><Link className="homeShopFullStore" href="/shop" prefetch={false}>
  <PhotoSlideshow slides={lifestyle} visible={visible} paused={paused} cover/>
  <span className="homeShopStoreCopy"><strong>Open the full store</strong><small>Explore 1Shop</small></span><span className="homeShopStoreArrow" aria-hidden="true">↗</span>
 </Link></div>;
}
export default function HomeShopExplore(){
 const [category,setCategory]=useState<ShopHomeCategory|null>(null),[paused,setPaused]=useState(false);
 const choose=(item:ShopHomeCategory)=>setCategory(item);
 const {products,status}=useHudHudShopResults(category?"shop for "+category.query:"",category!==null);
 const listings:Listing[]=products.flatMap(product=>{
  const href=category&&safeGalleryUrl(product.productUrl)&&homeShopProductHref(category.query,product.productUrl);
  return href&&typeof product.title==="string"&&typeof product.merchant==="string"?[{...product,href,image:safeGalleryUrl(product.imageUrl)}]:[];
 });
 return <section className="homeShopExplore" aria-label="Explore 1Shop">
  <header className="homeShopBrand"><div><OneShopLogo size={82}/><div><h2>Find your next favorite.</h2><p>Worship, modest style, learning &amp; gifts.</p></div></div><Link href="/shop" prefetch={false} aria-label="Open 1Shop storefront">Shop ↗</Link></header>
  <nav className="homeShopCategories" aria-label="1Shop product categories"><button type="button" aria-pressed={!category} onClick={()=>setCategory(null)}>All</button>{SHOP_HOME_CATEGORIES.map(item=><button key={item.query} type="button" aria-pressed={category?.query===item.query} onClick={()=>choose(item)}>{item.label}</button>)}</nav>
  <button className="homeShopPause" type="button" aria-pressed={paused} onClick={()=>setPaused(v=>!v)}>{paused?"Resume slides":"Pause slides"}</button>
  {category?<ShopSavedBoundary><ShopSaveNotice/><Carousel title={category.label} description={status==="loading"?"Finding retailer listings…":listings.length?"Recently checked retailer listings":"No verified listings available. Explore another category."}>
   {listings.map(product=><ProductCard key={product.productUrl} product={product}/>)}
  </Carousel></ShopSavedBoundary>:<Carousel title="Newest" description="Discover retailer collections">
   {newestCategories.map(item=><CategoryCard key={item.query} item={item} onChoose={choose} paused={paused}/>)}
  </Carousel>}
  <FullStore paused={paused}/>
  {!category&&<Carousel title="Hottest" description="Curated collections · not a sales ranking">
   {hottestCategories.map(item=><CategoryCard key={item.query} item={item} onChoose={choose} paused={paused}/>)}
  </Carousel>}
  <section className="homeShopClub" aria-label="Save what you love">
   <div className="homeShopClubMark" aria-hidden="true">♡</div><div className="homeShopClubCopy"><h3>Save what you love</h3><p>Your liked items and to-buy list, all together.</p></div>
   <Link className="homeShopCart" href="/shop/to-buy" prefetch={false}>Open cart</Link>
  </section>
  <small className="homeShopDisclosure">{AMAZON_AFFILIATE_DISCLOSURE} Prices and availability are shown by the retailer. Check each product’s suitability before buying.</small>
 </section>;
}
