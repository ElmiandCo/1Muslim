"use client";
import {useState} from "react";
import {DecodedPublicPhoto} from "../components/DecodedPublicPhoto";
import {useHudHudShopResults} from "./useHudHudShopResults";
import "./hudhud-shopping-home.css";

export default function HudHudShopHero({subject,onClose}:{subject:string;onClose:()=>void}){
 const {products,status}=useHudHudShopResults("shop for "+subject,true);
 const [selected,setSelected]=useState(0);
 const [view,setView]=useState<"product"|"compare"|"similar">("product");
 const product=products[selected];
 const related=products.filter(p=>p!==product&&(view==="similar"||
  (product?.comparison&&product.comparison===p.comparison)));
 return <section className="shcShopHero" aria-label={"HudHud shopping results for "+subject}
  onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
  <header><span>HudHud Shop</span><span>{subject}</span>
   <button type="button" onClick={onClose} aria-label="Close shopping">×</button>
  </header>
  {!product?<p className="shcShopMessage" role="status">{status==="loading"?"Checking store listings…":
   status==="error"?"Store search is unavailable. Please try again later.":
    "No verified listings found. Try another item or color."}</p>:
   <div className="shcShopBody">
    <div className="shcShopImageArea">
     {product.imageUrl?<a href={product.productUrl} target="_blank" rel="noopener noreferrer" aria-label={"View "+product.title+" at "+product.merchant}>
      <DecodedPublicPhoto src={product.imageUrl} loading="eager" alt={product.title}/>
     </a>:<span>See store for photo</span>}
     <small>{product.merchant}</small>
    </div>
    <div className="shcShopHeroCopy">
     <h2 aria-live="polite">{product.title}</h2>
     <div className="shcShopPrice"><strong>{product.price||"See store price"}</strong>
      {product.availability&&<span>{product.availability}</span>}</div>
     <small>{product.merchant} · Checked <time dateTime={product.checkedAt}>{new Date(product.checkedAt).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</time></small>
     <div className="shcShopActions">
      <a href={product.productUrl} target="_blank" rel="noopener noreferrer">Visit store ↗</a>
      {(["compare","similar"] as const).map(mode=><button key={mode} type="button" aria-pressed={view===mode}
       onClick={()=>setView(view===mode?"product":mode)}>{mode==="compare"?"Compare":"Similar"}</button>)}
     </div>
     {view!=="product"&&<div className="shcShopOthers" aria-live="polite">
      {related.length?related.map(p=><button key={p.productUrl} type="button" onClick={()=>{
       setSelected(products.indexOf(p));setView("product");
      }}><b>{p.title}</b><span>{p.merchant} · {p.price||"See store price"}{p.availability?" · "+p.availability:""}</span></button>):
       <small>{view==="compare"?"No equivalent listing verified.":"No other verified listings."}</small>}
     </div>}
    </div>
   </div>}
 </section>;
}
