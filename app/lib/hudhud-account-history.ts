export const HUDHUD_HISTORY_NOTICE_VERSION="2026-12-22";
export const HUDHUD_HISTORY_NOTICE="HudHud saves your submitted voice and typed conversations, searches and supported presentation cards privately to your account so you can revisit them. You can keep history off, pause saving or delete saved chats in Settings. Raw microphone audio and unsubmitted speech are not saved in chat history.";
export const HUDHUD_HISTORY_CHANGED="1muslim:hudhud:history-changed";
import type {HudHudLine} from "../hudhud/HudHudFocusStage";
export type AccountChatLine=HudHudLine;
export type AccountChat={id:string;title:string;lines:AccountChatLine[]};
export function decodeAccountChat(value:unknown):AccountChat|null{
 if(!value||typeof value!=="object")return null;
 const row=value as Partial<AccountChat>;
 if(typeof row.id!=="string"||!/^[a-zA-Z0-9-]{1,64}$/.test(row.id)||typeof row.title!=="string"||!Array.isArray(row.lines))return null;
 const lines=row.lines.filter(line=>line&&(line.role==="assistant"||line.role==="user")&&typeof line.content==="string");
 return {...row,id:row.id,title:row.title,lines};
}
export async function recordOnboardingHistory(ownerId:string,enabled:boolean){
 const response=await fetch("/api/hudhud/memory",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","x-hudhud-owner":ownerId},body:JSON.stringify({action:"onboarding-history",noticeVersion:HUDHUD_HISTORY_NOTICE_VERSION,termsAccepted:true,enabled})});
 if(!response.ok)throw Error("Could not save your account history choice. Please try again.");
}
export async function readAccountHistory(signal?:AbortSignal,ownerId?:string){
 const headers=ownerId?{"x-hudhud-owner":ownerId}:undefined;
 const sessions:AccountChat[]=[];const seen=new Set<string>();
 let offset=0;let owner=ownerId||"";let enabled=false,signedIn=false,preferenceSet=false;
 for(;;){
  const response=await fetch("/api/hudhud/memory?offset="+offset,{credentials:"same-origin",cache:"no-store",headers:owner?{"x-hudhud-owner":owner}:headers,signal});
  if(!response.ok)throw Error("Account history unavailable");
  const data=await response.json();
  if(data.signedIn!==true){if(offset||ownerId)throw Error("Account changed");return {signedIn:false,enabled:false,preferenceSet:false,sessions:[]}}
  if(typeof data.ownerId!=="string"||(owner&&data.ownerId!==owner))throw Error("Account changed");
  owner=data.ownerId;signedIn=true;enabled=data.enabled===true;preferenceSet=data.preferenceSet===true;
  for(const value of Array.isArray(data.sessions)?data.sessions:[]){const row=decodeAccountChat(value);if(row&&!seen.has(row.id)){seen.add(row.id);sessions.push(row)}}
  if(!Number.isInteger(data.nextOffset)||data.nextOffset<=offset)break;
  offset=data.nextOffset;
 }
 return {signedIn,ownerId:owner,enabled,preferenceSet,sessions};
}
