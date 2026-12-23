"use client";
import dynamic from "next/dynamic";
import {Suspense,useEffect,useRef,useState} from "react";
import {usePathname} from "next/navigation";
import styles from "./pulse.module.css";
const PulseExperience=dynamic(()=>import("./PulseExperience"),{ssr:false,loading:()=> <p style={{padding:24}}>Opening PuLsE composer…</p>});
export default function PulseHomeOverlay(){
 const [open,setOpen]=useState(false),dialog=useRef<HTMLDialogElement>(null),path=usePathname(),previous=useRef(path);
 useEffect(()=>{const handler=(e:Event)=>{e.preventDefault();setOpen(true)};window.addEventListener("1muslim:pulse-compose",handler);return()=>window.removeEventListener("1muslim:pulse-compose",handler)},[]);
 const close=()=>{setOpen(false);window.dispatchEvent(new Event("1muslim:pulse-closed"))};
 useEffect(()=>{if(previous.current!==path){previous.current=path;if(open)close()}},[path,open]);
 useEffect(()=>{if(!open)return;const node=dialog.current;if(!node)return;const old=document.body.style.overflow;document.body.style.overflow="hidden";try{node.showModal()}catch{node.setAttribute("open","")}return()=>{if(node.open)node.close();document.body.style.overflow=old}},[open]);
 return open?<dialog ref={dialog} aria-label="Create a PuLsE post" className={styles.overlay} onCancel={e=>{e.preventDefault();close()}}><Suspense fallback={<p style={{padding:24}}>Opening PuLsE…</p>}><PulseExperience embedded onClose={close}/></Suspense></dialog>:null
}
