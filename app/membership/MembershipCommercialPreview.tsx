"use client";
import {useState} from "react";
import HomeEntryCommercial from "../search/HomeEntryCommercial";
import "./membership-commercial.css";
export default function MembershipCommercialPreview(){
 const [open,setOpen]=useState(false);
 return <section className="membershipCommercial" aria-label="HudHud membership introduction">
  <button type="button" className="membershipCommercialOpen" aria-expanded={open} onClick={()=>setOpen(value=>!value)}>{open?"Close HudHud introduction":"Watch the HudHud introduction"} <span aria-hidden="true">{open?"×":"▷"}</span></button>
  {open&&<div className="membershipCommercialStage"><HomeEntryCommercial exiting={false} autoPlay={false} onFinish={()=>setOpen(false)}/></div>}
 </section>;
}
