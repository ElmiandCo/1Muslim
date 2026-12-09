"use client";
import {useEffect,useId,useRef,useState} from "react";
import {showHudHudProduct} from "../lib/hudhud-in-place-answer";
import {DecodedPublicPhoto} from "../components/DecodedPublicPhoto";
import {shopMerchantHome,shopProductDetails,shopProductOpinion,type HudHudShopVoice} from "../lib/hudhud-shop-presentation";
import {useHudHudShopResults} from "./useHudHudShopResults";
import {useHudHudShopNarration} from "./useHudHudShopNarration";
import "./hudhud-shopping-home.css";

function Icon({kind}:{kind:"close"|"bag"|"arrow"|"similar"|"sound"|"photo"}){
 const paths={close:"m6 6 12 12M6 18 18 6",bag:"M5 8h14l1 12H4L5 8Zm3 0V6a4 4 0 0 1 8 0v2",
  arrow:"M7 17 17 7M7 7h10v10",similar:"M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  sound:"M4 9v6h4l5 4V5L8 9H4Zm12 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12",
  photo:"M3 3h18v18H3zM3 16l6-6 5 5 3-3 4 4M15 7h.01"};
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[kind]}/></svg>;
}

function ProductPhoto({src,title,hero=false}:{src:string|null;title:string;hero?:boolean}){
 return <span className={hero?"shcShopPhoto shcShopPhotoHero":"shcShopPhoto"}>
  <span className="shcShopPhotoBackdrop" aria-hidden="true"><Icon kind="photo"/></span>
  {src?<DecodedPublicPhoto src={src} alt={title} loading={hero?"eager":"lazy"}/>:
   <span className="shcShopPhotoMissing">Photo unavailable</span>}
 </span>;
}

export default function HudHudShopHero({subject,onClose,speakerOn=true,onNarrate,onInteraction,userInputActive=false}:{
 subject:string;onClose:()=>void;speakerOn?:boolean;onNarrate?:HudHudShopVoice;onInteraction?:()=>void;userInputActive?:boolean;
}){
 const {products,status}=useHudHudShopResults("shop for "+subject,true);
 const [selected,setSelected]=useState("");
 const [showSimilar,setShowSimilar]=useState(false);
 const similarId=useId();
 const scroll=useRef<HTMLDivElement|null>(null);
 const product=products.find(p=>p.productUrl===selected)||products[0];
 const voice=useHudHudShopNarration(product,speakerOn,onNarrate,userInputActive);
 const contextOwner=useRef({});
 useEffect(()=>{
  const owner=contextOwner.current;showHudHudProduct(owner,product||null,voice.cancel);
  return()=>showHudHudProduct(owner,null);
 },[product,voice.cancel]);
 const hear=(gesture=false)=>{onInteraction?.();voice.hear(gesture)};
 const details=product?shopProductDetails(product):[];
 const toggleSimilar=()=>{
  setShowSimilar(value=>!value);
  if(!showSimilar)window.requestAnimationFrame(()=>{
   // Only scroll this panel, never the surrounding Home page.
   const panel=scroll.current,rail=document.getElementById(similarId);
   if(panel&&rail)panel.scrollTop=Math.max(0,rail.offsetTop+rail.offsetHeight-panel.clientHeight+10);
  });
 };
 return <section className="shcShopHero" aria-label={"HudHud shopping results for "+subject}
  data-voice={voice.state} onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}>
  <button className="shcShopClose" type="button" onClick={onClose} aria-label="Close shopping"><Icon kind="close"/></button>
  <div className="shcShopScroll" ref={scroll}>
   {!product?status==="loading"?<div className="shcShopLoading" role="status" aria-label="Checking store listings">
    <div className="shcShopSkeletonHero" aria-hidden="true"><i/><div><i/><i/><i/></div></div>
    <div className="shcShopSkeletonActions" aria-hidden="true"><i/><i/><i/></div>
    <p>Finding your next favorite…</p><small>Checking store listings</small>
   </div>:<div className="shcShopMessage" role="status"><Icon kind="bag"/><p>{status==="error"?
    "Store search is unavailable. Please try again later.":"No verified listings found. Try another item or color."}</p></div>:
    <>
     <div className="shcShopBody" key={product.productUrl}>
      <button className="shcShopImageArea" type="button" onClick={()=>hear()}
       aria-label={"Hear HudHud about "+product.title}>
       <ProductPhoto src={product.imageUrl} title={product.title} hero/>
       <span className="shcShopImageHint"><Icon kind="sound"/>HudHud’s take</span>
      </button>
      <div className="shcShopHeroCopy" aria-live="polite" aria-atomic="true">
       <span className="shcShopMerchant">{product.merchant}</span>
       <h2>{product.title}</h2>
       <strong className="shcShopPrice">{product.price||"See store price"}</strong>
       {product.availability&&<span className="shcShopStock" data-available={product.availability==="In stock"}>{product.availability}</span>}
       {!!details.length&&<div className="shcShopDetails">{details.map(detail=><span key={detail}>{detail}</span>)}</div>}
      </div>
     </div>
     <div className="shcShopActions">
      {product.availability==="Out of stock"?<button type="button" className="shcShopBuy" disabled><Icon kind="bag"/>Sold out</button>:
       <a className="shcShopBuy" href={product.productUrl} target="_blank" rel="noopener noreferrer"
        title={"Buy at "+product.merchant+" (opens in a new tab)"}><Icon kind="bag"/>{product.availability==="Preorder"?"Preorder":"Buy Now"}</a>}
      <a href={shopMerchantHome(product)} target="_blank" rel="noopener noreferrer"
       title={"Visit "+product.merchant+" (opens in a new tab)"}>Visit Store<Icon kind="arrow"/></a>
      <button type="button" onClick={toggleSimilar} aria-expanded={showSimilar} aria-controls={similarId}
       disabled={products.length<2}><Icon kind="similar"/>Similar<span className="shcShopCount">{Math.max(0,products.length-1)}</span></button>
     </div>
     {showSimilar&&<div className="shcShopSimilar" id={similarId}>
      <div className="shcShopSimilarHeading"><span>Explore similar</span><small>Tap a photo</small></div>
      <div className="shcShopOthers" role="group" aria-label="Similar products">
       {products.map(item=><button className="shcShopOther" key={item.productUrl} type="button"
        aria-label={"Select "+item.title+" from "+item.merchant} aria-pressed={item.productUrl===product.productUrl}
        onClick={event=>{
         if(item.productUrl===product.productUrl){hear();return}
         onInteraction?.();voice.cancel();
         setSelected(item.productUrl);
         if(event.detail>0)scroll.current?.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
        }}>
        <ProductPhoto src={item.imageUrl} title={item.title}/>
        <span className="shcShopOtherCopy"><b>{item.title}</b><strong>{item.price||"See store price"}</strong>
         <small>{item.merchant}</small>{item.availability&&<small className="shcShopOtherStock">{item.availability}</small>}</span>
       </button>)}
      </div>
     </div>}
     <div className="shcShopOpinion" aria-live="polite">
      <span className="shcShopOpinionOrb" aria-hidden="true"/>
      <div><span className="shcShopOpinionLabel">HudHud’s take</span><p>{shopProductOpinion(product)}</p></div>
     </div>
     <div className="shcShopFooter">
      <small title={new Date(product.checkedAt).toLocaleString()}>From the store’s listing</small>
      <button type="button" className="shcShopHear" onClick={()=>hear(true)} aria-label="Tap here to hear HudHud">
       <Icon kind="sound"/>{voice.state==="preparing"?"Preparing HudHud…":voice.state==="speaking"?"HudHud is speaking…":voice.state==="played"?"Hear again":"Tap here to hear HudHud"}
      </button>
     </div>
    </>}
  </div>
 </section>;
}
