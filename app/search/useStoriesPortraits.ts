"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {isPortraitVersion,readPortraitVersions} from "../lib/stories-portrait-contract.mjs";
const endpoint="/api/hudhud/stories-portraits";
async function preparePortrait(src:string):Promise<string>{
 if(!src.startsWith("data:image/png;base64,"))throw Error("Only artwork returned by the current image studio can be saved here.");
 const image=new Image();
 await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(Error("Artwork could not be opened."));image.src=src});
 const scale=Math.min(1,768/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
 const context=canvas.getContext("2d");if(!context)throw Error("Portrait processing is unavailable.");
 context.fillStyle="#ffffff";context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
 const value=canvas.toDataURL("image/jpeg",.82);
 if(value.length>850000)throw Error("Portrait is too large. Download the original instead.");
 return value;
}
export function useStoriesPortraits(memberId:string){
 const [versions,setVersions]=useState<Record<string,string>>({});
 const [phase,setPhase]=useState<"loading"|"ready"|"unavailable">("loading");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const active=useRef<AbortController|null>(null);
 const refresh=useCallback(async()=>{
  active.current?.abort();const ctrl=new AbortController();active.current=ctrl;setPhase("loading");setBusy(false);
  try{
   const response=await fetch(endpoint,{headers:{"x-stories-member":memberId},cache:"no-store",credentials:"same-origin",signal:ctrl.signal});
   const body=await response.json();if(!response.ok||!Array.isArray(body.portraits))throw Error(body.error||"Portrait storage unavailable.");
   if(!ctrl.signal.aborted){setVersions(readPortraitVersions(body.portraits));setPhase("ready");setMessage("")}
  }catch{if(!ctrl.signal.aborted){setPhase("unavailable");setMessage("Saved portraits could not be loaded. Retry when ready.")}}
  finally{if(active.current===ctrl)active.current=null}
 },[memberId]);
 useEffect(()=>{setVersions({});void refresh();return()=>{active.current?.abort();active.current=null}},[refresh]);
 const save=async(character:string,src:string)=>{
  if(phase!=="ready"||active.current||busy)return false;
  const ctrl=new AbortController();active.current=ctrl;setBusy(true);
  try{
   const image=await preparePortrait(src);
   if(ctrl.signal.aborted)return false;
   const expectedVersion=Object.hasOwn(versions,character)?versions[character]:null;
   const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","x-stories-member":memberId},credentials:"same-origin",cache:"no-store",signal:ctrl.signal,body:JSON.stringify({character,expectedVersion,image,approved:true})});
   const body=await response.json();
   if(!response.ok||body.character!==character||!isPortraitVersion(body.version)){if(response.status===409)setPhase("unavailable");throw Error(body.error||"Portrait could not be saved.")}
   if(ctrl.signal.aborted)return false;
   setVersions(old=>({...old,[character]:body.version}));setMessage("Approved portrait saved to your private account.");return true;
  }catch(e){if(!ctrl.signal.aborted)setMessage(e instanceof Error?e.message:"Portrait could not be saved.");return false}
  finally{if(active.current===ctrl){active.current=null;setBusy(false)}}
 };
 const remove=async(character:string)=>{
  if(phase!=="ready"||active.current||busy||!Object.hasOwn(versions,character))return false;
  const ctrl=new AbortController();active.current=ctrl;setBusy(true);
  try{
   const query=new URLSearchParams({character,version:versions[character]});
   const response=await fetch(endpoint+"?"+query,{method:"DELETE",headers:{"x-stories-member":memberId},credentials:"same-origin",cache:"no-store",signal:ctrl.signal});
   const body=await response.json();if(!response.ok||body.ok!==true){if(response.status===409)setPhase("unavailable");throw Error(body.error||"Portrait could not be deleted.")}
   if(ctrl.signal.aborted)return false;
   setVersions(old=>{const next={...old};delete next[character];return next});setMessage("Saved portrait removed.");return true;
  }catch(e){if(!ctrl.signal.aborted)setMessage(e instanceof Error?e.message:"Portrait could not be deleted.");return false}
  finally{if(active.current===ctrl){active.current=null;setBusy(false)}}
 };
 const url=(character:string)=>Object.hasOwn(versions,character)?endpoint+"?"+new URLSearchParams({character,version:versions[character]}):null;
 return {versions,phase,busy,message,refresh,save,remove,url};
}
