"use client";
import {useEffect,useMemo,useState} from "react";
import {hudHudShoppingIntent,type HudHudShopProduct} from "../lib/hudhud-shopping-intent";
type State={subject:string;products:HudHudShopProduct[];status:"idle"|"loading"|"ready"|"empty"|"error";error?:string};
const empty:State={subject:"",products:[],status:"idle"};
const cache=new Map<string,{expires:number;products:HudHudShopProduct[]}>();
const inflight=new Map<string,Promise<HudHudShopProduct[]>>();
async function productsFor(subject:string):Promise<HudHudShopProduct[]>{
 const key=subject.toLowerCase();
 const hit=cache.get(key);if(hit&&hit.expires>Date.now())return hit.products;
 const pending=inflight.get(key);if(pending)return pending;
 const request=(async()=>{
  const res=await fetch("/api/hudhud/shop?q="+encodeURIComponent("shop for "+subject),{
   credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(14000)
  });
  const data=await res.json() as {products?:HudHudShopProduct[];error?:string};
  if(!res.ok)throw new Error(data.error||"Retailer search unavailable");
  const products=Array.isArray(data.products)?data.products.slice(0,9):[];
  if(!products.length)return products;
  if(cache.size>40)cache.clear();
  cache.set(key,{expires:Date.now()+60_000,products});
  return products;
 })().finally(()=>inflight.delete(key));
 inflight.set(key,request);return request;
}
export function useHudHudShopResults(question:string,enabled:boolean){
 const subject=useMemo(()=>enabled?hudHudShoppingIntent(question):null,[question,enabled]);
 const [state,setState]=useState<State>(empty);
 useEffect(()=>{
  if(!subject){setState(empty);return}
  let disposed=false;
  setState({subject,products:[],status:"loading"});
  void productsFor(subject).then(products=>{
   if(!disposed)setState({subject,products,status:products.length?"ready":"empty"});
  },error=>{
   if(!disposed)setState({subject,products:[],status:"error",
    error:"Retailer search is temporarily unavailable."});
  });
  return()=>{disposed=true};
 },[subject]);
 return {subject,products:subject&&state.subject===subject?state.products:[],
  status:!subject?"idle":state.subject===subject?state.status:"loading",
  error:subject&&state.subject===subject?state.error:undefined};
}
