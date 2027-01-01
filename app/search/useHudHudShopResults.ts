"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {hudHudShoppingIntent,type HudHudShopProduct} from "../lib/hudhud-shopping-intent";
type State={subject:string;products:HudHudShopProduct[];status:"idle"|"loading"|"ready"|"empty"|"error";error?:string};
const empty:State={subject:"",products:[],status:"idle"};
const cache=new Map<string,{expires:number;products:HudHudShopProduct[]}>();
const inflight=new Map<string,Promise<HudHudShopProduct[]>>();
/** Entry may reuse a recently moderated public listing without issuing a search. */
export function peekHudHudShopPreview(){
 for(const key of ["prayer mats","hijabs","quran"]){const hit=cache.get(key);if(!hit||hit.expires<=Date.now())continue;
  for(const product of hit.products){if(!product.imageUrl||!product.title||!product.merchant)continue;try{const image=new URL(product.imageUrl),page=new URL(product.productUrl);if(image.protocol==="https:"&&page.protocol==="https:"&&!image.username&&!image.password&&!page.username&&!page.password)return product}catch{}}
 }return null;
}
async function productsFor(subject:string):Promise<HudHudShopProduct[]>{
 const key=subject.toLowerCase();
 const hit=cache.get(key);if(hit&&hit.expires>Date.now())return hit.products;
 const pending=inflight.get(key);if(pending)return pending;
 const request=(async()=>{
  const res=await fetch("/api/hudhud/shop?q="+encodeURIComponent("shop for "+subject),{
   credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(24000)
  });
  if(res.status===429)throw new Error("Live search limit reached. Try again later or browse retailer collections.");
  if(res.status===401||res.status===403||res.redirected)throw new Error("Please sign in again to search stores.");
  if(!res.ok)throw new Error("Store search is temporarily unavailable.");
  if(!res.headers.get("content-type")?.includes("application/json"))throw new Error("Store search is temporarily unavailable.");
  const data=await res.json() as {products?:HudHudShopProduct[]};
  const products=Array.isArray(data.products)?data.products.slice(0,9):[];
  if(!products.length)return products;
  if(cache.size>40)cache.clear();
  cache.set(key,{expires:Date.now()+300_000,products});
  return products;
 })().finally(()=>inflight.delete(key));
 inflight.set(key,request);return request;
}
// Eager Home collection loading shares the existing cache, inflight requests
// and server quota. Bound cold category lookups and skip abandoned queue work.
let preloadsActive=0;
const preloadQueue:(()=>void)[]=[];
function drainShopPreloads(){
 while(preloadsActive<3&&preloadQueue.length)preloadQueue.shift()?.();
}
function queuedShopProducts(subject:string,wanted:()=>boolean):Promise<HudHudShopProduct[]>{
 return new Promise((resolve,reject)=>{
  preloadQueue.push(()=>{
   if(!wanted()){resolve([]);return}
   preloadsActive++;
   void productsFor(subject).then(resolve,reject).finally(()=>{preloadsActive--;drainShopPreloads()});
  });
  drainShopPreloads();
 });
}
export function useHudHudShopResults(question:string,enabled:boolean,preload=false){
 const subject=useMemo(()=>enabled?hudHudShoppingIntent(question):null,[question,enabled]);
 const [state,setState]=useState<State>(empty);
 const [attempt,setAttempt]=useState(0);
 const retry=useCallback(()=>{setAttempt(n=>n+1)},[]);
 useEffect(()=>{
  if(!subject){setState(empty);return}
  let disposed=false;
  setState({subject,products:[],status:"loading"});
  const pending=preload?queuedShopProducts(subject,()=>!disposed):productsFor(subject);
  void pending.then(products=>{
   if(!disposed)setState({subject,products,status:products.length?"ready":"empty"});
  },error=>{
   if(!disposed)setState({subject,products:[],status:"error",
    error:error instanceof Error&&error.name!=="TimeoutError"&&error.name!=="AbortError"&&["Live search limit reached. Try again later or browse retailer collections.","Please sign in again to search stores.","Store search is temporarily unavailable."].includes(error.message)?error.message:"Store search is temporarily unavailable."});
  });
  return()=>{disposed=true};
 },[subject,attempt,preload]);
 return {subject,retry,products:subject&&state.subject===subject?state.products:[],
  status:!subject?"idle":state.subject===subject?state.status:"loading",
  error:subject&&state.subject===subject?state.error:undefined};
}
