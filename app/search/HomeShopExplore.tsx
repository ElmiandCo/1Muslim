"use client";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import OneShopLogo from "../components/OneShopLogo";
import {SHOP_HOME_CATEGORIES,homeShopProductHref,homeShopUsdPrice,type ShopHomeCategory} from "../lib/hudhud-shop-home";
import type {HudHudShopProduct} from "../lib/hudhud-shopping-intent";
import {DecodedPublicPhoto} from "../components/DecodedPublicPhoto";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {useHudHudShopResults} from "./useHudHudShopResults";
import {ShopSaveButtons,ShopSavedBoundary,ShopSaveNotice} from "../shop/ShopSavedLists";
import "./home-shop-explore.css";

type Listing=HudHudShopProduct&{href:string;image:string|null};
const newestCategories=[0,1,2,3,4,5].map(i=>SHOP_HOME_CATEGORIES[i]);
const hottestCategories=[9,7,14,6,8,10].map(i=>SHOP_HOME_CATEGORIES[i]);
type Slide={src:string;alt:string};
// Source-backed Pexels photographs, each depicting actual shopping rather than
// generic community photos. Photos are free-to-use with source pages at
// pexels.com/photo/{smiling-woman-in-hijab-holding-shopping-bags-at-boutique-38879791,
// muslim-couple-in-shopping-mall-4046983, a-happy-woman-in-red-hijab-holding-shopping-bags-11792247,
// couple-with-a-shopping-cart-4199255}. Keep merchant product photos separate.
const lifestyle:Slide[]=[
 {src:"https://images.pexels.com/photos/38879791/pexels-photo-38879791.jpeg?auto=compress&cs=tinysrgb&w=1280",alt:"Smiling woman in a hijab shopping at a boutique"},
 {src:"https://images.pexels.com/photos/4046983/pexels-photo-4046983.jpeg?auto=compress&cs=tinysrgb&w=1280",alt:"Happy couple exploring a shopping mall"},
 {src:"https://images.pexels.com/photos/11792247/pexels-photo-11792247.jpeg?auto=compress&cs=tinysrgb&w=1280",alt:"Smiling shopper in a red hijab carrying shopping bags"},
 {src:"https://images.pexels.com/photos/4199255/pexels-photo-4199255.jpeg?auto=compress&cs=tinysrgb&w=1280",alt:"Couple shopping for groceries together"}
];

/** Visibility controls motion only. Fetching and decoding start before scroll. */
function useVisibleCard(){
 const ref=useRef<HTMLDivElement>(null);
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  const node=ref.current;if(!node)return;
  if(typeof IntersectionObserver==="undefined"){setVisible(true);return}
  const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.2});
  observer.observe(node);return()=>observer.disconnect();
 },[]);
 return {ref,visible};
}

/** Native iOS/desktop overflow scrolling owns fling, deceleration and catching.
 * Entrance is independent of scrollLeft and reverses as the section leaves. */
function useShopReveal<T extends HTMLElement>(distance=48,delay=0){
 const ref=useRef<T>(null);
 useEffect(()=>{
  const node=ref.current;if(!node)return;
  let raf=0;
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  const paint=()=>{
   raf=0;
   const viewport=window.innerHeight;
   const raw=(viewport-node.getBoundingClientRect().top-delay)/Math.min(170,viewport*.24);
   const progress=motion.matches?1:Math.max(0,Math.min(1,raw));
   const ease=1-Math.pow(1-progress,3);
   node.style.setProperty("--shop-enter-x",((1-ease)*distance).toFixed(2)+"px");
   node.style.setProperty("--shop-enter-opacity",String(.25+.75*ease));
  };
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(paint)};
  paint();window.addEventListener("scroll",schedule,{capture:true,passive:true});
  window.addEventListener("resize",schedule);motion.addEventListener("change",schedule);
  return()=>{if(raf)cancelAnimationFrame(raf);window.removeEventListener("scroll",schedule,true);window.removeEventListener("resize",schedule);motion.removeEventListener("change",schedule)};
 },[distance,delay]);
 return ref;
}

// Image decoding has its own small queue, separate from the existing fixed
// retailer query budget. No scroll-triggered requests and no fake stock photos.
let warming=0;
const warmQueue:(()=>void)[]=[];
function drainWarmQueue(){while(warming<4&&warmQueue.length)warmQueue.shift()?.()}
function warmShopPhoto(src:string,wanted:()=>boolean):Promise<boolean>{
 return new Promise(resolve=>{
  warmQueue.push(()=>{
   if(!wanted()){resolve(false);return}
   warming++;
   const img=new Image();img.referrerPolicy="no-referrer";img.decoding="async";
   let done=false;
   const finish=(ok:boolean)=>{
    if(done)return;done=true;clearTimeout(timer);img.onload=null;img.onerror=null;
    warming--;resolve(ok);drainWarmQueue();
   };
   const timer=window.setTimeout(()=>finish(false),6500);
   img.onload=()=>{void (img.decode?img.decode():Promise.resolve()).then(()=>finish(Boolean(img.naturalWidth&&img.naturalHeight)),()=>finish(false))};
   img.onerror=()=>finish(false);img.src=src;
  });
  drainWarmQueue();
 });
}
type PhotoDeck={signature:string;slides:Slide[];done:boolean};
type PhotoView={signature:string;front:Slide|null;pending:Slide|null;outgoing:Slide|null;failed:string[]};
const emptyPhotoView=(signature:string):PhotoView=>({signature,front:null,pending:null,outgoing:null,failed:[]});
function PhotoSlideshow({slides,visible,paused,request,onSettled}:{slides:Slide[];visible:boolean;paused:boolean;request?:{tick:number;direction:1|-1};onSettled?:(settled:boolean,hasPhoto:boolean)=>void}){
 const signature=JSON.stringify(slides);
 const [deck,setDeck]=useState<PhotoDeck>({signature:"",slides:[],done:false});
 const [view,setView]=useState<PhotoView>(()=>emptyPhotoView(signature));
 const current=view.signature===signature?view:emptyPhotoView(signature);
 const lastRequest=useRef(request?.tick??0);
 useEffect(()=>{
  let alive=true;const choices=JSON.parse(signature) as Slide[];
  const good:Slide[]=[];
  setDeck({signature,slides:[],done:false});
  // First eligible photo of every card is queued before its later slides.
  // Later frames are prewarmed too, never requested because a user flicked.
  void (async()=>{
   for(const candidate of choices){
    if(!alive)return;
    if(await warmShopPhoto(candidate.src,()=>alive)){
     if(!alive)return;good.push(candidate);setDeck({signature,slides:[...good],done:false});
    }
   }
   if(alive)setDeck({signature,slides:[...good],done:true});
  })();
  return()=>{alive=false};
 },[signature]);
 const usable=useMemo(()=>deck.signature===signature?deck.slides.filter(photo=>!current.failed.includes(photo.src)):[],[deck,signature,view]);
 useEffect(()=>{
  if(view.signature!==signature){setView(emptyPhotoView(signature));return}
  if(!view.front&&!view.pending&&usable.length)setView(old=>old.signature===signature&&!old.front&&!old.pending?{...old,pending:usable[0]}:old);
 },[signature,view,usable]);
 // Actual mounted pixels, not just an HTTP load or detached preloader, own
 // promotion. The old frame stays opaque underneath until the new one decodes.
 const finish=(candidate:Slide,ok:boolean)=>{
  setView(old=>{
   if(old.signature!==signature||old.pending!==candidate)return old;
   return ok?{...old,outgoing:old.front,front:candidate,pending:null}:{...old,pending:null,failed:[...old.failed,candidate.src]};
  });
 };
 const settle=async(img:HTMLImageElement,candidate:Slide)=>{
  try{
   if(img.decode)await img.decode();
   if(!img.isConnected)return;
   finish(candidate,Boolean(img.naturalWidth&&img.naturalHeight));
  }catch{if(img.isConnected)finish(candidate,false)}
 };
 useEffect(()=>{
  if(!current.outgoing)return;
  const old=current.outgoing;
  const timer=window.setTimeout(()=>setView(v=>v.signature===signature&&v.outgoing===old?{...v,outgoing:null}:v),450);
  return()=>clearTimeout(timer);
 },[signature,current.outgoing]);
 // If a real mounted rendition stalls, retain the last front and try another.
 useEffect(()=>{
  const candidate=current.pending;if(!candidate)return;
  const timer=window.setTimeout(()=>{
   setView(old=>old.signature===signature&&old.pending===candidate?{...old,pending:null,failed:[...old.failed,candidate.src]}:old);
  },10000);
  return()=>clearTimeout(timer);
 },[signature,current.pending]);
 const hasPhoto=Boolean(current.front);
 const settled=hasPhoto||(deck.signature===signature&&deck.done&&!usable.length&&!current.pending);
 useEffect(()=>{onSettled?.(settled,hasPhoto)},[settled,hasPhoto,onSettled]);
 useEffect(()=>{
  if(!current.front||current.pending||current.outgoing||usable.length<2)return;
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let timer=0;
  const allowed=()=>visible&&!paused&&!document.hidden&&!motion.matches;
  const advance=(direction:1|-1=1,manual=false)=>{
   if(!manual&&!allowed())return;
   const index=usable.findIndex(item=>item.src===current.front?.src);
   const candidate=usable[(index+direction+usable.length)%usable.length];
   setView(old=>old.signature===signature&&!old.pending&&!old.outgoing&&old.front?.src!==candidate.src?{...old,pending:candidate}:old);
  };
  const restart=()=>{clearTimeout(timer);if(deck.done&&allowed())timer=window.setTimeout(()=>advance(),4000)};
  const manual=Boolean(request&&request.tick!==lastRequest.current);
  if(manual){lastRequest.current=request!.tick;advance(request!.direction,true)}else restart();
  document.addEventListener("visibilitychange",restart);motion.addEventListener("change",restart);
  return()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",restart);motion.removeEventListener("change",restart)};
 },[signature,deck.done,usable,current.front,current.pending,current.outgoing,visible,paused,request?.tick,request?.direction]);
 const frames=[current.outgoing,current.front,current.pending].filter((photo):photo is Slide=>Boolean(photo));
 return <span className="homeShopSlide">{frames.map(photo=><img key={photo.src} src={photo.src}
  alt={photo===current.front?photo.alt:""} aria-hidden={photo!==current.front}
  data-frame={photo===current.pending?"pending":photo===current.outgoing?"outgoing":"front"}
  data-blend={photo===current.front&&Boolean(current.outgoing)?"true":undefined}
  loading="eager" referrerPolicy="no-referrer"
  onLoad={event=>{if(photo===current.pending)void settle(event.currentTarget,photo)}}
  onError={()=>{if(photo===current.pending)finish(photo,false)}}/>)}</span>;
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
function CategoryCard({item,onChoose,paused,onReady}:{item:ShopHomeCategory;onChoose:(item:ShopHomeCategory)=>void;paused:boolean;onReady:(query:string,ready:boolean)=>void}){
 const {ref,visible}=useVisibleCard();
 const {products,status}=useHudHudShopResults("shop for "+item.query,true,true);
 const slides=useMemo(()=>distinctProductSlides(products),[products]);
 const [hasPhoto,setHasPhoto]=useState(false);
 const prepared=useCallback((settled:boolean,photo:boolean)=>{
  setHasPhoto(photo);onReady(item.query,status!=="loading"&&status!=="idle"&&settled);
 },[item.query,status,onReady]);
 return <div ref={ref} className="homeShopCategoryWrap"><button type="button" className="homeShopTile homeShopCategoryCard" data-no-photo={!hasPhoto} aria-label={"Open "+item.label+" collection"} onClick={()=>onChoose(item)}>
  <span className="homeShopCategoryPhoto"><PhotoSlideshow slides={slides} visible={visible} paused={paused} onSettled={prepared}/></span>
  <span className="homeShopCategoryCaption"><strong>{item.label}</strong><span aria-hidden="true">↗</span></span>
 </button></div>;
}
function ProductCard({product}:{product:Listing}){
 const amount=homeShopUsdPrice(product);
 return <article className="homeShopTile homeShopProductCard"><Link className="homeShopProductLink" href={product.href} prefetch={false} aria-label={"View "+product.title+" from "+product.merchant+" in 1Shop"}>
  <span className="homeShopProductPhoto">{product.image?<DecodedPublicPhoto key={product.image} src={product.image} alt={product.title} loading="eager"/>:<span>Photo unavailable</span>}</span>
  <span className="homeShopTileCopy"><strong>{product.title}</strong><b>{amount===null?"See store price":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(amount)}</b><small>{product.merchant}</small></span>
 </Link><ShopSaveButtons product={product}/></article>;
}
function Carousel({title,description,children,ready=true}:{title:string;description:string;children:ReactNode;ready?:boolean}){
 const reveal=useShopReveal<HTMLElement>();
 return <section ref={reveal} className="homeShopLane" aria-label={title+" on 1Shop"} aria-busy={!ready}>
  <header className="homeShopLaneHeading"><div><h3>{title}</h3><p>{description}</p></div></header>
  <div className="homeShopRevealRail">
  {!ready&&<p className="homeShopPreparing" role="status">Preparing collections…</p>}
  <div className="homeShopMosaic" data-prepared={ready} aria-hidden={!ready} role="group" aria-label={title+" items"} tabIndex={0} onKeyDown={event=>{
   if(event.target!==event.currentTarget||!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
   event.preventDefault();const node=event.currentTarget;
   const behavior=window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";
   if(event.key==="Home"||event.key==="End"){node.scrollTo({left:event.key==="Home"?0:node.scrollWidth,behavior});return;}
   const step=(node.firstElementChild?.getBoundingClientRect().width||node.clientWidth)+10;
   node.scrollBy({left:event.key==="ArrowLeft"?-step:step,behavior});
  }}>{children}</div></div>
 </section>;
}
function FullStore({paused}:{paused:boolean}){
 const {ref,visible}=useVisibleCard();
 const reveal=useShopReveal<HTMLDivElement>(20,30);
 const [zoom,setZoom]=useState(1);
 const [bannerPhoto,setBannerPhoto]=useState({settled:false,hasPhoto:false});
 const bannerSettled=useCallback((settled:boolean,hasPhoto:boolean)=>setBannerPhoto(old=>old.settled===settled&&old.hasPhoto===hasPhoto?old:{settled,hasPhoto}),[]);
 const zoomRef=useRef(1);
 const pinchRef=useRef<{distance:number;startZoom:number}|null>(null);
 const swipeX=useRef<number|null>(null);
 const suppressLinkUntil=useRef(0);
 const [request,setRequest]=useState<{tick:number;direction:1|-1}>({tick:0,direction:1});
 const distance=(first:{clientX:number;clientY:number},second:{clientX:number;clientY:number})=>Math.hypot(first.clientX-second.clientX,first.clientY-second.clientY);
 const updateZoom=(value:number)=>{const bounded=Math.max(.5,Math.min(1,value));zoomRef.current=bounded;setZoom(bounded)};
 // Height is the only layout dimension that changes: the Newest section above
 // stays anchored while Hottest, cart and disclosures below naturally reflow.
 const height="clamp("+Math.round(240*zoom)+"px, "+(68*zoom).toFixed(2)+"vw, "+Math.round(440*zoom)+"px)";
 return <div ref={reveal} className="homeShopStoreWrap"><div ref={ref} className="homeShopStoreReveal">
  <Link className="homeShopFullStore" href="/shop" prefetch={false}
   aria-label="Open the full 1Shop store. Swipe sideways for photos. Pinch to resize the banner."
   onTouchStart={event=>{
    if(event.touches.length>=2){
     const gap=distance(event.touches[0],event.touches[1]);pinchRef.current=gap>0?{distance:gap,startZoom:zoomRef.current}:null;
     swipeX.current=null;suppressLinkUntil.current=Date.now()+800;
    }else if(event.touches.length===1&&!pinchRef.current)swipeX.current=event.touches[0].clientX;
   }}
   onTouchMove={event=>{
    if(!pinchRef.current||event.touches.length<2)return;
    updateZoom(pinchRef.current.startZoom*distance(event.touches[0],event.touches[1])/pinchRef.current.distance);
    suppressLinkUntil.current=Date.now()+800;
    if(event.cancelable)event.preventDefault();
   }}
   onTouchEnd={event=>{
    if(pinchRef.current){
     if(event.touches.length<2)pinchRef.current=null;
     swipeX.current=null;suppressLinkUntil.current=Date.now()+800;return;
    }
    if(event.touches.length!==0||swipeX.current===null)return;
    const endingX=event.changedTouches[0]?.clientX??swipeX.current;
    const delta=endingX-swipeX.current;swipeX.current=null;
    if(Math.abs(delta)>=45){
     setRequest(old=>({tick:old.tick+1,direction:delta<0?1:-1}));
     suppressLinkUntil.current=Date.now()+800;
    }
   }}
   onTouchCancel={()=>{pinchRef.current=null;swipeX.current=null;suppressLinkUntil.current=Date.now()+800}}
   onClick={event=>{if(Date.now()<suppressLinkUntil.current){event.preventDefault();event.stopPropagation()}}}
   onKeyDown={event=>{
    if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
     event.preventDefault();setRequest(old=>({tick:old.tick+1,direction:event.key==="ArrowRight"?1:-1}));
    }else if(event.key==="ArrowUp"||event.key==="ArrowDown"){
     event.preventDefault();updateZoom(zoomRef.current+(event.key==="ArrowUp"?.1:-.1));
    }
   }}>
   <span className="homeShopStoreMedia" data-prepared={bannerPhoto.settled} data-has-photo={bannerPhoto.hasPhoto} style={{height}}><PhotoSlideshow slides={lifestyle} visible={visible} paused={paused} request={request} onSettled={bannerSettled}/></span>
   <span className="homeShopStoreSign"><span className="homeShopStoreCopy"><small>1Muslim</small><strong>Open the full store</strong><small>Discover 1Shop</small></span>
    <span className="homeShopStoreArrow" aria-hidden="true">↗</span></span>
  </Link></div>
 </div>;
}
export default function HomeShopExplore(){
 const [category,setCategory]=useState<ShopHomeCategory|null>(null),[paused,setPaused]=useState(false);
 const choose=(item:ShopHomeCategory)=>setCategory(item);
 const [prepared,setPrepared]=useState<Record<string,boolean>>({});
 const markReady=useCallback((query:string,ready:boolean)=>setPrepared(old=>old[query]===ready?old:{...old,[query]:ready}),[]);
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
  </Carousel></ShopSavedBoundary>:null}
  <div hidden={Boolean(category)}><Carousel title="Newest" description="Discover retailer collections" ready={newestCategories.every(item=>prepared[item.query])}>
   {newestCategories.map(item=><CategoryCard key={item.query} item={item} onChoose={choose} paused={paused} onReady={markReady}/>)}
  </Carousel></div>
  <FullStore paused={paused}/>
  <div hidden={Boolean(category)}><Carousel title="Hottest" description="Curated collections" ready={hottestCategories.every(item=>prepared[item.query])}>
   {hottestCategories.map(item=><CategoryCard key={item.query} item={item} onChoose={choose} paused={paused} onReady={markReady}/>)}
  </Carousel></div>
  <section className="homeShopClub" aria-label="Save what you love">
   <div className="homeShopClubMark" aria-hidden="true">♡</div><div className="homeShopClubCopy"><h3>Save what you love</h3><p>Your liked items and to-buy list, all together.</p></div>
   <Link className="homeShopCart" href="/shop/to-buy" prefetch={false}>Open cart</Link>
  </section>
  <small className="homeShopDisclosure">Prices and availability are shown by the retailer. Check each product’s suitability before buying.</small>
 </section>;
}
