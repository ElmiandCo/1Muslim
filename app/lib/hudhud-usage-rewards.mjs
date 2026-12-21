// Numeric, browser-local feedback only. Quota truth remains on the server.
import {verifiedHudHudQuota} from "./hudhud-access-ladder.mjs";
export const FREE_HUDHUD_ANSWERS=100;
export const HUDHUD_USAGE_EVENT="1muslim:hudhud-usage-answer";
export const HUDHUD_USAGE_REQUEST="1muslim:hudhud-usage-request";
export const HUDHUD_USAGE_MILESTONES=Object.freeze([0,5,25,50,75,100]);
export const HUDHUD_RATING_HOLD_MS=200;
export const HUDHUD_RATING_COLLAPSE_MS=200;
const keyPrefix="1muslim:hudhud-usage-rewards:v1:";
let activeScope=null;
let activeMemory=null;
export function usageMonth(now=new Date()){
 return String(now.getFullYear())+"-"+String(now.getMonth()+1).padStart(2,"0");
}
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function normalizeUsageLedger(raw,month=usageMonth()){
 const r=raw&&typeof raw==="object"?raw:{};
 return {month,searches:r.month===month&&integer(r.searches,0,10000000)?r.searches:0,
  group:integer(r.group,0,4)?r.group:0,rating:integer(r.rating,1,5)?r.rating:null,
  lastUsed:integer(r.lastUsed,0,100)?r.lastUsed:null,
  lastAllowance:[10,50,100,150].includes(r.lastAllowance)?r.lastAllowance:100,
  lastMilestone:HUDHUD_USAGE_MILESTONES.includes(r.lastMilestone)?r.lastMilestone:-1};
}
export function readUsageLedger(scope,month=usageMonth()){
 try{return normalizeUsageLedger(JSON.parse(window.localStorage.getItem(keyPrefix+scope)||"null"),month)}
 catch{return normalizeUsageLedger(null,month)}
}
export function writeUsageLedger(scope,ledger){
 if(activeScope?.scope===scope)activeMemory=ledger;
 try{window.localStorage.setItem(keyPrefix+scope,JSON.stringify(ledger))}catch{}
}
export function bindUsageFeedbackScope(scope){
 const token={scope};activeScope=token;activeMemory=readUsageLedger(scope);
 return()=>{if(activeScope===token){activeScope=null;activeMemory=null}};
}
export function activePresentationRating(){
 if(typeof window==="undefined"||!activeScope)return undefined;
 return (activeMemory||readUsageLedger(activeScope.scope)).rating??undefined;
}
export function usageRemaining(payload){
 if(!payload||typeof payload!=="object"||!Object.prototype.hasOwnProperty.call(payload,"remaining"))return undefined;
 if(Object.prototype.hasOwnProperty.call(payload,"accessTier"))return verifiedHudHudQuota(payload)?.remaining;
 return payload.remaining===null?null:integer(payload.remaining,0,FREE_HUDHUD_ANSWERS)?payload.remaining:undefined;
}
export function usageAllowance(payload){
 return verifiedHudHudQuota(payload)?.allowance??FREE_HUDHUD_ANSWERS;
}
export function observeUsage(ledger,remaining,allowance=FREE_HUDHUD_ANSWERS){
 if(![10,50,100,150].includes(allowance)||!integer(remaining,0,allowance))return {ledger,milestone:null};
 const used=Math.floor((allowance-remaining)*100/allowance);
 // A genuine fresh allowance may begin a new notification cycle. A refund
 // from 5 to 4 does not re-notify at 5.
 const reset=ledger.lastAllowance!==allowance||(used===0&&ledger.lastUsed!==null&&ledger.lastUsed>0);
 const previous=reset?null:ledger.lastUsed,shown=reset?-1:ledger.lastMilestone;
 const reached=HUDHUD_USAGE_MILESTONES.filter(m=>m>shown&&m<=used&&
  (previous===null?m===used:m>previous));
 const milestone=reached.at(-1)??null;
 return {milestone,ledger:{...ledger,lastUsed:used,lastAllowance:allowance,lastMilestone:milestone??shown}};
}
export function recordCompletedSearch(ledger,month=usageMonth()){
 const current=normalizeUsageLedger(ledger,month),group=(current.group+1)%5;
 return {ledger:{...current,searches:Math.min(10000000,current.searches+1),group},rate:group===0};
}
export function ratePresentationGroup(ledger,rating){
 return integer(rating,1,5)?{...ledger,rating}:ledger;
}
export function usageCopy(remaining,searches,allowance=FREE_HUDHUD_ANSWERS){
 if(remaining===undefined)return {title:"Usage unavailable",detail:"Try asking HudHud again shortly.",percent:null,spoken:"I couldn't verify your usage right now."};
 if(remaining===null)return {title:"Unlimited HudHud",detail:searches+" completed Home searches on this device this calendar month.",percent:null,
  spoken:"Your HudHud access is unlimited. You've completed "+searches+" Home searches on this device this calendar month."};
 const percent=Math.max(0,Math.min(100,Math.floor((allowance-remaining)*100/allowance)));
 return {title:percent+"% used",detail:remaining+" of "+allowance+" free answers left · No monthly refill currently scheduled.",percent,
  spoken:"You've used "+percent+" percent of your free allowance. You have "+remaining+" answers left. There is no scheduled monthly refill right now."};
}
export function isHudHudUsageIntent(raw){
 const q=String(raw||"").toLowerCase().trim().replace(/[?.!,]+$/,"").replace(/['’]/g,"").replace(/[, ]+/g," ")
  .replace(/^(?:hey )?(?:hud ?hud )?(?:please )?(?:(?:can|could|would|will) you )?(?:please )?/,"")
  .replace(/ (?:please|for me|now)$/,"");
 return /^(?:(?:show|tell|give) me (?:my )?(?:usage(?: (?:update|progress|balance))?|progress|(?:remaining |monthly )?(?:allowance|quota|searches|answers|presentation credits))|(?:what is|whats) my (?:usage|remaining allowance|search balance|quota)|(?:how much|how many) (?:(?:usage )?have i (?:used|done)|(?:have i|do i have) left|(?:searches|answers|presentations|credits) (?:have i used|do i have left|are left|can i use(?: next month)?)|(?:do i get|will i get|can i use) next month)|(?:when does|when will) my (?:usage|allowance|quota) (?:reset|renew|refill)|(?:usage|usage update|my usage))$/.test(q);
}
export function presentationRatingGuidance(rating){
 if(!integer(rating,1,5))return "";
 // A rating is a broad preference signal, not proof of a factual error,
 // and cannot override safety, source verification or explicit user intent.
 if(rating<=2)return "Recent optional presentation feedback was low. Prioritize a useful direct opening, clear scene-to-text alignment, relevant verified visuals, and avoid repetition. Do not infer which specific fact or image was wrong.";
 if(rating===3)return "Recent optional presentation feedback was mixed. Keep the explanation coherent, concise where appropriate, and ensure each visual matches the actual topic.";
 return "Recent optional presentation feedback was positive. Keep the presentation clear, useful, source-grounded and proportionate to the question.";
}
export function publishHudHudUsage(payload,completedSearch){
 if(typeof window==="undefined")return;
 const remaining=usageRemaining(payload);
 if(remaining===undefined&&!completedSearch)return;
 const quota=verifiedHudHudQuota(payload);
 window.dispatchEvent(new CustomEvent(HUDHUD_USAGE_EVENT,{detail:{...quota,remaining,completedSearch:completedSearch===true}}));
}
