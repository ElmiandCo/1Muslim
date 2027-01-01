"use client";
import {useEffect,useId,useLayoutEffect,useRef,useState} from "react";
import {showHudHudProduct} from "../lib/hudhud-in-place-answer";
import {DecodedPublicPhoto} from "../components/DecodedPublicPhoto";
import {ShopSaveButtons,ShopSavedBoundary,ShopSaveNotice} from "../shop/ShopSavedLists";
import {shopMerchantHome,shopProductDetails,shopProductOpinion,type HudHudShopVoice} from "../lib/hudhud-shop-presentation";
import type {HudHudShopProduct} from "../lib/hudhud-shopping-intent";
import {amazonProductAffiliateUrl,AMAZON_AFFILIATE_DISCLOSURE} from "../lib/one-shop-amazon";
import AmazonBuyNow,{AMAZON_TRADEMARK_NOTICE} from "../components/AmazonBuyNow";
import {useHudHudShopResults} from "./useHudHudShopResults";
import {useHudHudShopNarration} from "./useHudHudShopNarration";
import "./hudhud-shopping-home.css";

function Icon({kind}:{kind:"close"|"bag"|"arrow"|"similar"|"sound"|"photo"|"expand"|"shrink"}){
 const paths={close:"m6 6 12 12M6 18 18 6",bag:"M5 8h14l1 12H4L5 8Zm3 0V6a4 4 0 0 1 8 0v2",
  arrow:"M7 17 17 7M7 7h10v10",similar:"M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  sound:"M4 9v6h4l5 4V5L8 9H4Zm12 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12",
  photo:"M3 3h18v18H3zM3 16l6-6 5 5 3-3 4 4M15 7h.01",
  expand:"M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7",
  shrink:"M20 10h-6V4M14 10l7-7M4 14h6v6M10 14l-7 7"};
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[kind]}/></svg>;
}

function ProductPhoto({src,title,hero=false,onReady}:{src:string|null;title:string;hero?:boolean;onReady?:(ready:boolean)=>void}){
 const [ready,setReady]=useState("");
 const [failed,setFailed]=useState("");
 const notify=useRef(onReady);notify.current=onReady;
 useEffect(()=>{if(hero&&!src)notify.current?.(false)},[src,hero]);
 return <span className={hero?"shcShopPhoto shcShopPhotoHero":"shcShopPhoto"}>
  <span className="shcShopPhotoBackdrop" aria-hidden="true"><Icon kind="photo"/></span>
  {src&&failed!==src?hero?<img key={src} src={src} alt={title} loading="eager" decoding="async" referrerPolicy="no-referrer"
   style={{opacity:ready===src?1:0}} onError={()=>{setFailed(src);notify.current?.(false)}} onLoad={async event=>{
    const image=event.currentTarget;
    try{
     if(image.decode)await image.decode();
     if(!image.isConnected)return;
     if(!image.naturalWidth||!image.naturalHeight)throw new Error("Empty product image");
     setReady(src);notify.current?.(true);
    }catch{if(image.isConnected){setFailed(src);notify.current?.(false)}}
   }}/>:<DecodedPublicPhoto src={src} alt={title} loading="lazy"/>:
   <span className="shcShopPhotoMissing">Photo unavailable</span>}
 </span>;
}

// Warm only the image the user selected, using exactly the moderated URL.
// Product facts and narration change together after decode, so a slow image
// never leaves one product's photo beside another product's price.
async function decodeProductPhoto(src:string){
 return new Promise<boolean>(resolve=>{
  const image=new Image();let finished=false;
  const finish=(ready:boolean)=>{
   if(finished)return;finished=true;window.clearTimeout(timer);
   image.onload=image.onerror=null;resolve(ready);
  };
  const timer=window.setTimeout(()=>finish(false),6500);
  image.referrerPolicy="no-referrer";image.decoding="async";
  image.onerror=()=>finish(false);
  image.onload=()=>{
   const decoded=image.decode?image.decode():Promise.resolve();
   void decoded.then(()=>finish(Boolean(image.naturalWidth&&image.naturalHeight)),()=>finish(false));
  };
  image.src=src;
 });
}

const reducedMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const compactPrice=(price:string|null)=>price?.replace(/^USD\s+/,"$")||"See store price";
type PriorPhoto={src:string;title:string};

type ShopHeroProps={
 subject:string;onClose:()=>void;speakerOn?:boolean;onNarrate?:HudHudShopVoice;onInteraction?:()=>void;userInputActive?:boolean;initialProductUrl?:string;backToShop?:boolean;
};
export default function HudHudShopHero(props:ShopHeroProps){
 return <ShopSavedBoundary><HudHudShopHeroContent {...props}/></ShopSavedBoundary>;
}
function HudHudShopHeroContent({subject,onClose,speakerOn=true,onNarrate,onInteraction,userInputActive=false,initialProductUrl,backToShop=false}:ShopHeroProps){
 const {products,status,error,retry}=useHudHudShopResults("shop for "+subject,true);
 const [selected,setSelected]=useState(initialProductUrl||"");
 const [showSimilar,setShowSimilar]=useState(true);
 const [opened,setOpened]=useState(false);
 const [closing,setClosing]=useState(false);
 const [expanded,setExpanded]=useState(false);
 const [pending,setPending]=useState("");
 const [failedPhotos,setFailedPhotos]=useState<Set<string>>(()=>new Set());
 const [priorPhoto,setPriorPhoto]=useState<PriorPhoto|null>(null);
 const [priorFading,setPriorFading]=useState(false);
 const similarId=useId();
 const scroll=useRef<HTMLDivElement|null>(null);
 const sequence=useRef(0);
 const closeTimer=useRef<number|null>(null);
 const fadeTimer=useRef<number|null>(null);
 const lastDecodedPhoto=useRef<PriorPhoto|null>(null);
 const closeCallback=useRef(onClose);closeCallback.current=onClose;
 // An explicit listing must never silently select a different product.
 const product=selected?products.find(p=>p.productUrl===selected):products[0];
 const amazonHref=product?amazonProductAffiliateUrl(product.productUrl,product.merchant):null;
 const current=useRef(product);current.current=product;
 const voice=useHudHudShopNarration(product,speakerOn,onNarrate,userInputActive||closing);
 const contextOwner=useRef({});
 useLayoutEffect(()=>{
  const owner=contextOwner.current;
  if(closing){showHudHudProduct(owner,null);return}
  // Register only the committed card. A pending image decode keeps the old
  // product's facts active until the new title, price and photograph commit.
  showHudHudProduct(owner,product||null,voice.cancel);
  return()=>showHudHudProduct(owner,null);
 },[product,closing,voice.cancel]);
 const hear=(gesture=false)=>{onInteraction?.();voice.hear(gesture)};
 const details=product?shopProductDetails(product):[];
 const imageUrl=product?.imageUrl&&!failedPhotos.has(product.imageUrl)?product.imageUrl:null;
 useEffect(()=>{
  const frame=window.requestAnimationFrame(()=>setOpened(true));
  return()=>{
   sequence.current++;window.cancelAnimationFrame(frame);
   if(closeTimer.current!==null)window.clearTimeout(closeTimer.current);
   if(fadeTimer.current!==null)window.clearTimeout(fadeTimer.current);
  };
 },[]);
 const close=()=>{
  if(closeTimer.current!==null)return;
  onInteraction?.();voice.cancel();showHudHudProduct(contextOwner.current,null);
  sequence.current++;setPending("");setClosing(true);setOpened(false);setExpanded(false);
  closeTimer.current=window.setTimeout(()=>closeCallback.current(),reducedMotion()?0:800);
 };
 const finishPhoto=(ready:boolean)=>{
  if(ready&&imageUrl)lastDecodedPhoto.current={src:imageUrl,title:product?.title||""};
  else{
   lastDecodedPhoto.current=null;
   if(imageUrl)setFailedPhotos(previous=>previous.has(imageUrl)?previous:new Set([...previous,imageUrl]));
  }
  if(!priorPhoto)return;
  if(fadeTimer.current!==null)window.clearTimeout(fadeTimer.current);
  setPriorFading(true);
  fadeTimer.current=window.setTimeout(()=>{setPriorPhoto(null);fadeTimer.current=null},reducedMotion()?0:360);
 };
 const selectProduct=async(item:HudHudShopProduct)=>{
  if(closing)return;
  if(item.productUrl===current.current?.productUrl){sequence.current++;setPending("");hear();return}
  onInteraction?.();voice.cancel();
  const run=++sequence.current;setPending(item.productUrl);
  const ready=!item.imageUrl||failedPhotos.has(item.imageUrl)?false:await decodeProductPhoto(item.imageUrl);
  if(run!==sequence.current)return;
  // A question may have arrived while this photo decoded. Clear the old
  // item's reply before publishing the new selection, including when muted.
  onInteraction?.();voice.cancel();
  if(item.imageUrl&&!ready)setFailedPhotos(previous=>new Set([...previous,item.imageUrl!]));
  if(fadeTimer.current!==null){window.clearTimeout(fadeTimer.current);fadeTimer.current=null}
  // Only a successfully decoded frame may become the outgoing layer. Two
  // listings sharing one asset need no crossfade or second load event.
  const previous=lastDecodedPhoto.current;
  setPriorPhoto(previous&&previous.src!==item.imageUrl?previous:null);setPriorFading(false);
  if(previous?.src===item.imageUrl)lastDecodedPhoto.current={...previous,title:item.title};
  else lastDecodedPhoto.current=null;
  setSelected(item.productUrl);setPending("");
  scroll.current?.scrollTo({top:0,behavior:reducedMotion()?"auto":"smooth"});
 };
 return <section className="shcShopHero" aria-label={"HudHud shopping results for "+subject}
  data-open={opened&&!closing} data-closing={closing} data-photo-expanded={expanded} data-voice={voice.state}
  inert={closing||undefined} onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}
  onKeyDown={event=>{
   if(event.key!=="Escape")return;
   event.stopPropagation();if(expanded){onInteraction?.();setExpanded(false)}else close();
  }}>
  <button className="shcShopClose" type="button" onClick={close} aria-label={backToShop?"Back to Shop":"Close shopping"}><Icon kind="close"/></button>
  <div className="shcShopScroll" ref={scroll}>
   {!product?status==="loading"?<div className="shcShopLoading" role="status" aria-label="Checking store listings">
    <div className="shcShopSkeletonHero" aria-hidden="true"><i/><div><i/><i/><i/></div></div>
    <div className="shcShopSkeletonActions" aria-hidden="true"><i/><i/><i/></div>
    <p>Finding your next favorite…</p><small>Checking store listings</small>
   </div>:<div className="shcShopMessage"><Icon kind="bag"/><p role="status">{status==="error"?error||"Store search is temporarily unavailable.":selected?"This selected listing is no longer available. Return to 1Shop or retry.":"No verified listings found. Try another item or color."}</p><button type="button" onClick={retry}>Retry</button></div>:
    <>
     <div className="shcShopBody">
      <div className="shcShopImageArea" aria-busy={Boolean(pending)}>
       <button className="shcShopPhotoTap" type="button" onClick={()=>hear()} aria-label={"Hear HudHud about "+product.title}>
        <ProductPhoto src={imageUrl} title={product.title} hero onReady={finishPhoto}/>
        {priorPhoto&&<span className="shcShopPriorPhoto" data-fading={priorFading} aria-hidden="true">
         <img src={priorPhoto.src} alt="" referrerPolicy="no-referrer"/>
        </span>}
       </button>
       <button className="shcShopImageHint" type="button" onClick={()=>hear(true)}><Icon kind="sound"/>HudHud’s take</button>
       {products.length>1&&<span className="shcShopPhotoPosition" aria-label={"Product "+(products.indexOf(product)+1)+" of "+products.length}>{products.indexOf(product)+1} / {products.length}</span>}
       <button className="shcShopExpand" type="button" onClick={()=>{onInteraction?.();setExpanded(value=>!value)}} aria-pressed={expanded}
        aria-label={expanded?"Restore product photo size":"Expand product photo"}><Icon kind={expanded?"shrink":"expand"}/></button>
       {pending&&<span className="shcShopPhotoPending" role="status">Loading selected photo…</span>}
      </div>
      <div className="shcShopHeroCopy" aria-live="polite" aria-atomic="true">
       <span className="shcShopMerchant">{product.merchant}</span>
       <h2 title={product.title}>{product.title}</h2>
       <strong className="shcShopPrice" aria-label={product.price||"See store price"}>{compactPrice(product.price)}</strong>
       <div className="shcShopFacts">
        {product.availability&&<span className="shcShopStock" data-available={product.availability==="In stock"}>{product.availability}</span>}
        {!!details.length&&<span className="shcShopDetails">{details.map(detail=><span key={detail}>{detail}</span>)}</span>}
       </div>
      </div>
     </div>
     <div className="shcShopActions">
      {product.availability==="Out of stock"?<button type="button" className="shcShopBuy" disabled><Icon kind="bag"/>Sold out</button>:
       <a className="shcShopBuy" data-amazon={Boolean(amazonHref)} href={amazonHref||product.productUrl} target="_blank" rel={amazonHref?"sponsored noopener noreferrer":"noopener noreferrer"}
        title={"Shop at "+product.merchant+" (opens in a new tab)"}>{amazonHref?<span><AmazonBuyNow/><small>Paid link</small></span>:<><Icon kind="bag"/><span>{product.availability==="Preorder"?"Preorder at ":"Shop at "}{product.merchant}</span></>}</a>}
      <a href={shopMerchantHome(product)} target="_blank" rel="noopener noreferrer"
       title={"Visit "+product.merchant+" (opens in a new tab)"}>Visit Store<Icon kind="arrow"/></a>
      <button type="button" onClick={()=>{onInteraction?.();setShowSimilar(value=>!value)}} aria-expanded={showSimilar} aria-controls={similarId}
       disabled={products.length<2}><Icon kind="similar"/>Similar<span className="shcShopCount">{Math.max(0,products.length-1)}</span></button>
     </div>
     <ShopSaveButtons product={product}/><ShopSaveNotice/>
     {amazonHref&&product.availability!=="Out of stock"&&<><p className="shcShopAffiliateDisclosure">{AMAZON_AFFILIATE_DISCLOSURE}</p><p className="shcShopAmazonTrademark">{AMAZON_TRADEMARK_NOTICE}</p></>}
     {showSimilar&&products.length>1&&<div className="shcShopSimilar" id={similarId}>
      <div className="shcShopSimilarHeading"><span>Explore similar</span><small>{products.length>3?"Swipe for more":"Tap a photo"}</small></div>
      <div className="shcShopOthers" role="group" aria-label="Similar products">
       {products.map(item=><article className="shcShopOtherCard" key={item.productUrl}><button className="shcShopOther" type="button"
        aria-label={"Select "+item.title+" from "+item.merchant+(item.price?", "+item.price:"")} aria-pressed={item.productUrl===product.productUrl}
        aria-busy={pending===item.productUrl} title={item.title+(item.price?" · "+item.price:"")}
        onClick={()=>void selectProduct(item)}>
        <ProductPhoto src={item.imageUrl&&!failedPhotos.has(item.imageUrl)?item.imageUrl:null} title={item.title}/>
        <span className="shcShopOtherCopy"><b>{item.title}</b><strong>{item.price||"See store price"}</strong>
         <small>{item.merchant}</small>{item.availability&&<small>{item.availability}</small>}</span>
       </button><ShopSaveButtons product={item}/></article>)}
      </div>
     </div>}
     <div className="shcShopFooter">
      <details className="shcShopOpinion"><summary>HudHud’s take</summary><p>{shopProductOpinion(product)}</p></details>
      <button type="button" className="shcShopHear" onClick={()=>hear(true)} aria-label="Tap here to hear HudHud">
       <Icon kind="sound"/>{voice.state==="preparing"?"Preparing HudHud…":voice.state==="speaking"?"HudHud is speaking…":voice.state==="played"?"Hear again":"Tap here to hear HudHud"}
      </button>
     </div>
     <small className="shcShopAttribution" title={new Date(product.checkedAt).toLocaleString()}>From the store’s listing</small>
    </>}
  </div>
 </section>;
}
