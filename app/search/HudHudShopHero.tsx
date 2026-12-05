"use client";
import {useState} from "react";
import type {HudHudShopProduct} from "../lib/hudhud-shopping-intent";
export default function HudHudShopHero({subject,product,status,error}:{
 subject:string;product:HudHudShopProduct|null;status:string;error?:string
}){
 const [failedUrl,setFailedUrl]=useState<string|null>(null);
 return <div className="shcShopHero" role="group" aria-label={"HudHud shopping results for "+subject}>
  <div className="shcShopHeroCopy">
   <span className="shcShopBadge">▣ &nbsp; Shop</span>
   <h2>{product?.title||("Shopping for "+subject)}</h2>
   <p>{product?"Product listing · "+product.merchant:
     status==="loading"?"Finding genuine retailer listings…":
     status==="error"?error||"Retailer search unavailable":
     "No verified product listings found. Try a more specific model."}</p>
   {product&&<div className="shcShopPrice">
    <strong>{product.price||"See store price"}</strong>
    <span>{product.merchant} · Final price at retailer</span>
   </div>}
  </div>
  <div className="shcShopImageArea">
   {product?.imageUrl&&failedUrl!==product.imageUrl?<img src={product.imageUrl}
    alt={"Retailer-listed product: "+product.title}
    loading="eager" referrerPolicy="no-referrer"
    onError={()=>setFailedUrl(product.imageUrl)}/>:
    <span className="shcShopImageFallback" aria-hidden="true">▣</span>}
  </div>
  <div className="shcShopPhotoCredit">{product?"Photo: "+product.merchant+" listing":"HudHud Shop"}</div>
 </div>;
}
