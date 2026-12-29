"use client";
import {useEffect,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import type {createHomeConversation} from "../lib/hudhud-home-conversation";
import type {HudHudLine} from "../hudhud/HudHudFocusStage";
import {decodeAccountChat,HUDHUD_HISTORY_CHANGED,type AccountChat} from "../lib/hudhud-account-history";
import {announceRecentAction} from "../lib/account-recents-client";

type Conversation=ReturnType<typeof createHomeConversation>;
function makeId(){return crypto.randomUUID()}
function fitLines(lines:HudHudLine[]){
 // The existing database retains a bounded payload per saved item. Start a new
 // item instead of deleting earlier completed turns when the item is full.
 return lines.length<=40&&JSON.stringify(lines).length<=43000;
}
function assistantLines(answer:string,evidence?:unknown):HudHudLine[]{
 const chunks=Array.from({length:Math.ceil(answer.length/3000)},(_,i)=>answer.slice(i*3000,i*3000+3000));
 const line=evidence&&typeof evidence==="object"?evidence as Partial<HudHudLine>:null;
 const presentation=line?.presentation;
 // Retain the same actual photos HudHud presented; the reviewed memory API sanitizes each source.
 const images=Array.isArray(line?.images)?line.images.slice(0,6):undefined;
 const verses=Array.isArray(line?.verses)?line.verses.slice(0,1):undefined;
 return chunks.map((content,i)=>({role:"assistant",content,...(i===0&&presentation?{presentation,images,verses}:{})}));
}
export function useHomeAccountHistory(ownerId:string|undefined,conversation:Conversation){
 const owner=useRef(ownerId);owner.current=ownerId;
 const active=useRef<AccountChat|null>(null);
 const generation=useRef(0);
 const loadController=useRef<AbortController|null>(null);
 const enabled=useRef<boolean|null>(null);
 const queue=useRef<Promise<void>>(Promise.resolve());
 const pending=useRef<AccountChat[]>([]);
 const [notice,setNotice]=useState("");
 const [titles,setTitles]=useState<Array<{id:string;title:string}>>([]);
 const [selectedId,setSelectedId]=useState("");
 useEffect(()=>{
  const epoch=++generation.current;active.current=null;pending.current=[];enabled.current=null;setNotice("");setTitles([]);setSelectedId("");
  if(!ownerId)return;
  const scope=ownerId;
  const valid=()=>generation.current===epoch&&owner.current===scope;
  const write=(chat:AccountChat)=>{
   if(!valid()||enabled.current!==true)return;
   queue.current=queue.current.catch(()=>{}).then(async()=>{
    if(!valid()||enabled.current!==true)return;
    const response=await fetch("/api/hudhud/memory",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","x-hudhud-owner":scope},body:JSON.stringify({action:"save",...chat})});
    if(!valid())return;
    if(response.status===403){enabled.current=false;pending.current=[];return}
    if(!response.ok){setNotice("Could not save this conversation. Your current chat is still available.");return}
    setNotice("");setTitles(old=>[{id:chat.id,title:chat.title},...old.filter(row=>row.id!==chat.id)]);window.dispatchEvent(new Event(HUDHUD_HISTORY_CHANGED));announceRecentAction(scope,{kind:"conversation",targetId:chat.id});
   }).catch(()=>{if(valid())setNotice("Could not save this conversation. Your current chat is still available.")});
  };
  let preference:AbortController|null=null;
  const refresh=()=>{
   preference?.abort();const controller=new AbortController();preference=controller;
   void fetch("/api/hudhud/memory?view=titles",{cache:"no-store",credentials:"same-origin",headers:{"x-hudhud-owner":scope},signal:controller.signal})
    .then(async response=>{if(!response.ok)throw Error("History unavailable");return response.json()})
    .then(data=>{
     if(!valid()||controller.signal.aborted||data.ownerId!==scope)return;
     enabled.current=data.enabled===true;
     setTitles(Array.isArray(data.sessions)?data.sessions.filter((row:unknown):row is {id:string;title:string}=>!!row&&typeof row==="object"&&typeof (row as {id?:unknown}).id==="string"&&typeof (row as {title?:unknown}).title==="string"):[]);
     const buffered=pending.current;pending.current=[];
     if(enabled.current)buffered.forEach(write);
    }).catch(()=>{if(valid()&&!controller.signal.aborted){enabled.current=null;pending.current=[]}});
  };
  const dispose=conversation.listenHistory((turn,answer,evidence)=>{
   if(!valid()||enabled.current===false)return;
   const previous=active.current;
   const title=(turn.subject||turn.message).slice(0,100);
   const pair:HudHudLine[]=[{role:"user",content:turn.message},...assistantLines(answer,evidence)];
   // Retain an explicitly reopened topic for follow-ups. A genuinely new topic
   // becomes a new history item; its previous conversation remains intact.
   const append=previous&&turn.history.length>0;
   let next:AccountChat=append?{...previous,lines:[...previous.lines,...pair]}:{id:makeId(),title,lines:pair};
   if(!fitLines(next.lines))next={id:makeId(),title,lines:pair.map(({role,content})=>({role,content}))};
   if(!fitLines(next.lines))return;
   active.current=next;setSelectedId(next.id);
   if(enabled.current===true)write(next);
   else {const index=pending.current.findIndex(x=>x.id===next.id);if(index>=0)pending.current[index]=next;else pending.current.push(next)}
  });
  const db=createClient();
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(!valid())return;
   if(event==="SIGNED_OUT"||session?.user?.id!==scope||session.user.is_anonymous){
    enabled.current=false;pending.current=[];active.current=null;setTitles([]);setSelectedId("");conversation.reset();loadController.current?.abort();
   }else refresh();
  });
  const onFocus=()=>refresh();
  window.addEventListener("focus",onFocus);
  const onPreference=()=>refresh();
  window.addEventListener("1muslim:hudhud:history-preference",onPreference);
  refresh();
  return()=>{generation.current++;dispose();preference?.abort();loadController.current?.abort();subscription.unsubscribe();window.removeEventListener("focus",onFocus);window.removeEventListener("1muslim:hudhud:history-preference",onPreference);active.current=null;pending.current=[]};
 },[ownerId,conversation]);
 const select=async(id:string)=>{
  if(!ownerId)return null;
  const scope=ownerId,epoch=generation.current;
  loadController.current?.abort();const controller=new AbortController();loadController.current=controller;
  try{
   const response=await fetch("/api/hudhud/memory?session="+encodeURIComponent(id),{cache:"no-store",credentials:"same-origin",headers:{"x-hudhud-owner":scope},signal:controller.signal});
   if(!response.ok)throw Error("Could not open this conversation");
   const data=await response.json();
   if(controller.signal.aborted||generation.current!==epoch||owner.current!==scope||data.ownerId!==scope)return null;
   const session=decodeAccountChat(data.session);if(!session)throw Error("Invalid conversation");
   enabled.current=data.enabled===true;active.current=session;setSelectedId(session.id);setNotice("");return session;
  }catch{if(!controller.signal.aborted&&generation.current===epoch)setNotice("Could not open this conversation. Please try again.");return null}
 };
 const position=titles.findIndex(row=>row.id===selectedId);
 return {select,notice,older:position>=0?titles[position+1]?.id:undefined,newer:position>0?titles[position-1]?.id:undefined};
}
