"use client";
import {useState} from "react";

// Decode the same rendition that passed server moderation. Never swap in
// a separate provider thumbnail when this asset fails.
export function DecodedPublicPhoto({src,alt,loading,onError}:{
 src:string;alt:string;loading:"lazy"|"eager";onError?:()=>void;
}){
 const [visible,setVisible]=useState("");
 const [failed,setFailed]=useState("");
 if(failed===src)return <span role="img" aria-label={alt}>Image unavailable</span>;
 const fail=()=>{setFailed(src);onError?.()};
 return <img key={src} src={src} alt={alt} loading={loading} decoding="async" referrerPolicy="no-referrer"
  style={{opacity:visible===src?1:0}} onError={fail} onLoad={async event=>{
   const img=event.currentTarget;
   try{
    if(img.decode)await img.decode();
    if(!img.isConnected)return;
    if(!img.naturalWidth||!img.naturalHeight){fail();return}
    setVisible(src);
   }catch{if(img.isConnected)fail()}
  }}/>;
}
