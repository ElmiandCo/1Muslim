import {hudHudQuickGreeting} from "./hudhud-quick-greeting.ts";

// A native recognition session owns one endpoint detector. No additional
// stream, microphone prompt, caption dependency or persistent speech data.
export function continuousVoiceEnabled(){
 try{return localStorage.getItem("1muslim:hudhud:auto-listen")==="on"}catch{return false}
}
export function shortCompleteTurn(text:string){
 const clean=text.trim().replace(/[.!?]+$/,"");
 const words=clean.split(/\s+/);
 return words.length>=3&&words.length<=14&&
  /^(?:what|when|where|which|who|why|how|is|are|does|do|can you|tell me|explain|show me)\b/i.test(clean)&&
  !/\b(?:actually|instead|i mean|no wait|never mind|scratch that|um|uh)\b|\b(?:if|and|for|about|or|but|because|an?|the|to|in|of|with|so|is|are|that|then|can|would|like|my|your|from|at|on|by|how|when|why|where|what|which|who)$|[,;:]$/i.test(clean);
}
/** Only exact first-party replies qualify. Wake-only words remain interrupts. */
export function shortLocalVoiceTurn(text:string){
 const clean=text.toLowerCase().replace(/[.,!?;:]+/g," ").replace(/\s+/g," ").trim();
 if(/^(?:hey(?: hud ?hud)?|hud ?hud)$/.test(clean))return false;
 return Boolean(hudHudQuickGreeting(text,false));
}
export const HUDHUD_LOCAL_VOICE_SETTLE_MS=180;
export const HUDHUD_LOCAL_VOICE_FALLBACK_MS=1250;
type Timing={end:number;dispatch:number;text?:number;ack?:number;answer?:number;resumed?:boolean};
export function voiceTimings(now=()=>performance.now()){
 const samples:Timing[]=[];
 let current:Timing|undefined;
 let lastCue=-Infinity;
 const stats=()=>{
  const quantiles=(field:"dispatch"|"text"|"ack"|"answer")=>{
   const times=samples.flatMap(t=>t[field]===undefined?[]:[t[field]!]).sort((a,b)=>a-b);
   const at=(p:number)=>times.length?Math.round(times[Math.ceil(times.length*p)-1]):null;
   return {count:times.length,p50:at(.5),p95:at(.95)};
  };
  return {dispatch:quantiles("dispatch"),text:quantiles("text"),ack:quantiles("ack"),answer:quantiles("answer"),
   resumedWithin800ms:samples.filter(s=>s.resumed).length,turns:samples.length};
 };
 function emit(){
  if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent("hudhud:turn-timing",{detail:stats()}));
 }
 return {stats,begin(end:number){
  current={end,dispatch:now()-end};samples.push(current);if(samples.length>100)samples.shift();emit();
 },start(){
  if(current&&now()-current.end<800&&!current.answer){current.resumed=true;emit()}
  current=undefined;
 },clear(){current=undefined},
 textReady(){if(current&&current.text===undefined&&now()-current.end<=30000){current.text=now()-current.end;emit()}},
 cue(subjectCue:string){
  if(!current)return subjectCue;
  if(now()-lastCue<12000||now()-current.end>500)return "";
  lastCue=now();return subjectCue||(samples.length%2?"Let’s see.":"Okay.");
 },
 output(which:"answer"|"ack"){
  const owner=current;
  if(!owner||owner[which]!==undefined)return undefined;
  return ()=>{if(current===owner)this.playing(which)};
 },
 playing(which:"answer"|"ack"){
  if(!current||current[which]!==undefined||now()-current.end>30000)return;
  current[which]=now()-current.end;emit();
  if(which==="answer")current=undefined;
 }};
}
export function acousticTurn(clock:ReturnType<typeof voiceTimings>,now=()=>performance.now()){
 let ended:number|null=null,started=false,timer:ReturnType<typeof setTimeout>|undefined;
 let candidate:(()=>boolean)|undefined;
 let settle=230;
 const cancel=()=>{clearTimeout(timer);candidate=undefined};
 const arm=()=>{
  if(ended===null||!candidate||now()-ended>900)return;
  const end=ended,commit=candidate;
  clearTimeout(timer);
  timer=setTimeout(()=>{
   if(candidate!==commit||ended!==end||document.hidden)return;
   cancel();ended=null;
   clock.begin(end);if(!commit())clock.clear();
  },Math.max(45,settle-(now()-end)));
 };
 return {start(){cancel();clock.start();started=true;ended=null},
  end(){if(started){started=false;ended=now();arm()}},
  update(){cancel()},
  final(text:string,commit:()=>boolean,localReply=false){
   cancel();
   if(localReply?!shortLocalVoiceTurn(text):!shortCompleteTurn(text))return;
   // Only expedite a final, complete, short question after native speech-end.
   // Longer or open-ended requests retain their full correction window.
   settle=localReply?HUDHUD_LOCAL_VOICE_SETTLE_MS:/^(?:what|when|where|which|who|why|how|is|are|does|do)\b/i.test(text.trim())&&
    text.trim().split(/\s+/).length<=8?120:230;
   candidate=commit;arm();
  },
  dispose(){cancel();started=false;ended=null}};
}
