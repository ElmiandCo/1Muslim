"use client";
import {useEffect,useRef,useState} from "react";
import {parseLibrary,type LibrarySnapshot,type LibraryCharacter} from "../lib/stories-library-contract";
import {readCharacters,readLibrary,characterLibraryKey} from "./stories-character-draft";
import {createLibrarySync,type LibrarySyncView} from "./stories-library-sync";

const endpoint="/api/hudhud/stories-library";
const initialView:LibrarySyncView={characters:[],phase:"loading",message:"Opening character library…",canResolve:false,canKeepLocal:false};
function restoreCache(memberId:string,projectKey:string):{local:LibraryCharacter[];base:LibrarySnapshot|null}{
 try{
  const oldKey=characterLibraryKey(memberId);
  const raw=sessionStorage.getItem(oldKey+":sync:v2");
  if(raw){
   const cached=JSON.parse(raw);
   const local=parseLibrary({revision:0,characters:cached.local});
   const base=cached.base===null?null:parseLibrary(cached.base);
   if(local&&(cached.base===null||base))return {local:local.characters,base};
  }
  const old=sessionStorage.getItem(oldKey);
  const legacy=old!==null?readLibrary(old):readCharacters(JSON.parse(sessionStorage.getItem(projectKey)||"{}")?.characters);
  return {local:legacy.filter(c=>/^[a-zA-Z0-9-]{1,80}$/.test(c.id)),base:null};
 }catch{return {local:[],base:null}}
}
export function useStoriesCharacterLibrary(memberId:string,projectKey:string){
 const [view,setView]=useState<LibrarySyncView>(initialView);
 const [ready,setReady]=useState(false);
 const control=useRef<ReturnType<typeof createLibrarySync>|null>(null);
 useEffect(()=>{
  setReady(false);
  setView(initialView);
  if(!memberId)return;
  const cache=restoreCache(memberId,projectKey);
  const key=characterLibraryKey(memberId)+":sync:v2";
  const request=async(signal:AbortSignal,snapshot?:LibrarySnapshot)=>{
   const response=await fetch(endpoint,{method:snapshot?"PUT":"GET",headers:{"Accept":"application/json","x-stories-member":memberId,...(snapshot?{"Content-Type":"application/json"}:{})},credentials:"same-origin",cache:"no-store",redirect:"error",signal,...(snapshot?{body:JSON.stringify(snapshot)}:{})});
   if(!response.ok)throw new Error("Library request failed");
   const value=parseLibrary(await response.json());
   if(!value)throw new Error("Invalid library response");
   return value;
  };
  const sync=createLibrarySync({...cache,transport:{load:signal=>request(signal),save:(snapshot,signal)=>request(signal,snapshot)},persist:(local,base)=>{try{sessionStorage.setItem(key,JSON.stringify({local,base}));return true}catch{return false}},onChange:setView});
  control.current=sync;setReady(true);void sync.start();
  return()=>{sync.dispose();if(control.current===sync)control.current=null};
 },[memberId,projectKey]);
 const replace=(characters:LibraryCharacter[])=>{
  const valid=parseLibrary({revision:0,characters});
  return Boolean(valid&&control.current?.replace(valid.characters,view.characters));
 };
 const backup=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({characters:view.characters},null,2)],{type:"application/json"}));
  const link=document.createElement("a");link.href=url;link.download="stories-character-library.json";
  document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 return {...view,ready,replace,retry:()=>{void control.current?.retry()},resolve:(choice:"local"|"remote")=>control.current?.resolve(choice),backup};
}
