"use client";
import {ACCOUNT_RECENTS_ACTION,ACCOUNT_RECENTS_CHANGED,appendAccountRecent,decodeRecentTarget,readAccountRecents,recentStorageKey,validRecentId,type RecentTarget} from "./account-recents.mjs";
export const RECENTS_PAUSE_SUFFIX=":paused";
export function announceRecentAction(ownerId:string,target:RecentTarget){
 if(typeof window==="undefined"||!validRecentId(ownerId)||!decodeRecentTarget(target))return;
 // Producer supplies only its authenticated action owner's ID and typed metadata.
 window.dispatchEvent(new CustomEvent(ACCOUNT_RECENTS_ACTION,{detail:{ownerId,target}}));
}
export function writeDeviceRecent(ownerId:string,target:RecentTarget){
 const key=recentStorageKey(ownerId);if(!key)return false;
 try{
  if(localStorage.getItem(key+RECENTS_PAUSE_SUFFIX)==="1")return false;
  const now=Date.now(),rows=readAccountRecents(localStorage.getItem(key),now),next=appendAccountRecent(rows,target,crypto.randomUUID(),now);
  localStorage.setItem(key,JSON.stringify(next));window.dispatchEvent(new CustomEvent(ACCOUNT_RECENTS_CHANGED,{detail:{ownerId}}));return true;
 }catch{return false}
}
