"use client";
import {useState} from "react";
import Link from "next/link";
import type {LibraryCharacter} from "../lib/stories-library-contract";
export type StoriesHomeSelection={character:LibraryCharacter;portraitUrl:string|null;mode:"show"|"present"};
export function StoriesHomeCharacterCard({selection,night,onClose,onRead,hasAnswer}:{selection:StoriesHomeSelection;night:boolean;onClose:()=>void;onRead:()=>void;hasAnswer:boolean}){
 const {character,portraitUrl,mode}=selection;
 const [failed,setFailed]=useState<string|null>(null);
 const visible=portraitUrl&&failed!==portraitUrl;
 return <section aria-label={"Private AI character "+character.name} style={{width:"100%",maxWidth:680,margin:"10px auto",padding:14,boxSizing:"border-box",borderRadius:22,border:"1px solid "+(night?"#ffffff30":"#dedbe8"),background:night?"#14131b":"#fff",color:night?"#fff":"#211e2e",display:"grid",gap:10}}>
  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10}}><span style={{fontSize:12,letterSpacing:".07em",opacity:.75}}>STORIES BY HUDHUD · PRIVATE AI CHARACTER</span><button type="button" onClick={onClose} aria-label="Return to HudHud" style={{minWidth:40,minHeight:40,borderRadius:20,border:"1px solid currentColor",background:"transparent",color:"inherit"}}>×</button></div>
  <div style={{display:"flex",flexDirection:mode==="show"?"column":"row",alignItems:"center",gap:14}}>
   {visible?<img src={portraitUrl!} alt={character.name+" — approved fictional character portrait"} onError={()=>setFailed(portraitUrl)} style={{width:mode==="show"?"100%":100,maxHeight:mode==="show"?320:100,aspectRatio:mode==="show"?"16/9":"1",objectFit:"contain",borderRadius:16,background:night?"#201e2b":"#f4f2f9"}}/>:<div aria-label="No approved portrait available" style={{minWidth:100,width:mode==="show"?"100%":100,minHeight:100,display:"grid",placeItems:"center",borderRadius:16,background:night?"#28243b":"#f0ecff",fontSize:36,color:night?"#b9aaff":"#6550bd"}}>{character.name.slice(0,1).toUpperCase()}</div>}
   <div style={{minWidth:0,flex:1}}><h2 style={{fontSize:22,margin:"0 0 6px"}}>{character.name}</h2><p style={{margin:0,overflowWrap:"anywhere",lineHeight:1.5}}>{mode==="show"?character.description:"Static spokesperson preview. HudHud keeps the current verified answer and sources; separate character narration and motion are not connected."}</p>{mode==="show"&&character.personality&&<p style={{margin:"8px 0 0",fontSize:14,overflowWrap:"anywhere"}}>{character.personality}</p>}</div>
  </div>
  {!visible&&<small>No approved portrait loaded. Open Stories to generate and approve a reference.</small>}
  <div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"center"}}><Link href="/stories" style={{color:"inherit"}}>Open character studio</Link>{mode==="present"&&<button type="button" disabled={!hasAnswer} onClick={onRead} style={{minHeight:40,padding:"8px 14px",borderRadius:20,border:"1px solid currentColor",background:"transparent",color:"inherit"}}>Read current answer with HudHud</button>}</div>
 </section>;
}
