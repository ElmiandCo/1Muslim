"use client";
import {ACCOUNT_RECENTS_ACTION,ACCOUNT_RECENTS_CHANGED,appendAccountRecent,decodeRecentTarget,readAccountRecents,recentStorageKey,validRecentId,type RecentTarget} from "./account-recents.mjs";
export const RECENTS_PAUSE_SUFFIX=":paused";
// Separate, versioned device-activity choice. Missing/legacy values are off.
export const RECENTS_CONSENT_SUFFIX=":consent:2026-12-22";
export const RECENTS_CONSENT_VALUE="accepted";
export function hasDeviceRecentConsent(key:string){return localStorage.getItem(key+RECENTS_CONSENT_SUFFIX)===RECENTS_CONSENT_VALUE}
export function mayWriteDeviceRecent(key:string){return hasDeviceRecentConsent(key)&&localStorage.getItem(key+RECENTS_PAUSE_SUFFIX)==="0"}
export function announceRecentAction(ownerId:string,target:RecentTarget){
 if(typeof window==="undefined"||!validRecentId(ownerId)||!decodeRecentTarget(target))return;
 // Producer supplies only its authenticated action owner's ID and typed metadata.
 window.dispatchEvent(new CustomEvent(ACCOUNT_RECENTS_ACTION,{detail:{ownerId,target}}));
}
export function writeDeviceRecent(ownerId:string,target:RecentTarget){
 const key=recentStorageKey(ownerId);if(!key)return false;
 try{
  if(!mayWriteDeviceRecent(key))return false;
  const now=Date.now(),rows=readAccountRecents(localStorage.getItem(key),now),next=appendAccountRecent(rows,target,crypto.randomUUID(),now);
  if(!mayWriteDeviceRecent(key))return false;
  localStorage.setItem(key,JSON.stringify(next));window.dispatchEvent(new CustomEvent(ACCOUNT_RECENTS_CHANGED,{detail:{ownerId}}));return true;
 }catch{return false}
}
