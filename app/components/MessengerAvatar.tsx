"use client";
import {useState} from "react";
import {messengerInitials} from "../lib/messenger-avatar";
export default function MessengerAvatar({name,src,className=""}:{name:string;src?:string|null;className?:string}){
 const [failed,setFailed]=useState<string|null>(null);
 return <span className={className+" omMessengerAvatarFrame"} aria-hidden="true">
  <span className="omMessengerAvatarInitials">{messengerInitials(name)}</span>
  {src&&failed!==src&&<img className="omMessengerAvatarImage" src={src} alt="" decoding="async" draggable={false} onError={()=>setFailed(src)}/>}
 </span>;
}
