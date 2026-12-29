export const HOME_ENTRY_EXIT_MS=1250;
export const HOME_ENTRY_WELCOME="As-salamu alaykum. Welcome to One Muslim. I'm HudHud. Ask me a question, explore a picture, or learn something new. Tap Enter whenever you're ready. I'll stay with you.";
export const HOME_ENTRY_REVEALED="hudhud:entry-revealed";
export const HOME_ENTRY_NARRATE="hudhud:entry-narrate";
const HOME_ENTRY_NARRATOR_READY="hudhud:entry-narrator-ready";

export function requestHomeEntryNarration(gesture:boolean){
 window.dispatchEvent(new CustomEvent(HOME_ENTRY_NARRATE,{detail:{gesture}}));
}
/** The mounted Home is the only narrator. Dynamic children can become ready
 * after the overlay, and Strict Mode must cancel a discarded setup first. */
export function offerHomeEntryNarration(){
 let active=true;
 const offer=()=>requestHomeEntryNarration(false);
 window.addEventListener(HOME_ENTRY_NARRATOR_READY,offer);
 queueMicrotask(()=>{if(active)offer()});
 return()=>{active=false;window.removeEventListener(HOME_ENTRY_NARRATOR_READY,offer)};
}
export function listenForHomeEntryNarration(narrate:(gesture:boolean)=>void){
 let active=true,offered=false;
 const start=(event:Event)=>{
  const gesture=Boolean((event as CustomEvent).detail?.gesture);
  if(!gesture&&offered)return;
  offered=true;narrate(gesture);
 };
 window.addEventListener(HOME_ENTRY_NARRATE,start);
 queueMicrotask(()=>{if(active)window.dispatchEvent(new Event(HOME_ENTRY_NARRATOR_READY))});
 return()=>{active=false;window.removeEventListener(HOME_ENTRY_NARRATE,start)};
}
export const HOME_ENTRY_VERSES=["94:5","94:6","94:7","94:8"] as const;
/** Hydrated/cached images may have loaded before React attaches handlers. Only
 * the current mounted image may publish decode or error results. */
export function watchHomeEntryPhoto(img:HTMLImageElement,setReady:(ready:boolean)=>void){
 let active=true;
 const current=()=>active&&img.isConnected;
 const failed=()=>{if(current())setReady(false)};
 const loaded=async()=>{
  try{
   if(typeof img.decode==="function")await img.decode();
   if(current())setReady(img.naturalWidth>0&&img.naturalHeight>0);
  }catch{failed()}
 };
 setReady(false);
 img.addEventListener("load",loaded);img.addEventListener("error",failed);
 if(img.complete){if(img.naturalWidth>0)void loaded();else failed()}
 return()=>{active=false;img.removeEventListener("load",loaded);img.removeEventListener("error",failed)};
}
/** Keep the intro available through ?intro=1, but normally open the complete Search Home. */
export function homeEntryAllowed(search:string,_navigationType="navigate"){
 const params=new URLSearchParams(search);
 return params.get("intro")==="1"&&!["q","auth","next","code","error","member","history"].some(key=>params.has(key));
}
export function nextEntryIndex(previous:number,count:number,random=Math.random()){
 if(count<=1)return 0;
 const draw=Math.max(0,Math.min(.999999,Number.isFinite(random)?random:0));
 if(!Number.isInteger(previous)||previous<0||previous>=count)return Math.floor(draw*count);
 const offset=1+Math.floor(draw*(count-1));
 return (previous+offset)%count;
}
