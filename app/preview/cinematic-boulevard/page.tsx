"use client";
import dynamic from "next/dynamic";
const BoulevardGame=dynamic(()=>import("./BoulevardGame"),{ssr:false,loading:()=> <main style={{minHeight:"100dvh",background:"#cbe9fb",display:"grid",placeItems:"center",color:"#1b5346",fontSize:19}}>Opening the boulevard…</main>});
export default function CinematicBoulevardPreview(){return <BoulevardGame/>}
