import {paneCommand} from "../lib/hudhud-pane-command.ts";
export type Pane="top"|"bottom";
export const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));

// Locate the upright gold panel against the dark kiswah, ignoring horizontal
// bands. Only run for a Kaaba scene and an explicit door request, on device.
export function doorCenter(data:Uint8ClampedArray,w:number,h:number){
 const seen=new Uint8Array(w*h);
 let best=0,point:null|number[]=null;
 for(let i=0;i<seen.length;i++){
  const r=data[i*4],g=data[i*4+1],b=data[i*4+2];
  seen[i]=+(r>115&&r>g*1.04&&g>75&&g>b*1.32&&r>b*1.6);
 }
 for(let i=0;i<seen.length;i++){
  if(!seen[i])continue;
  const q=[i];seen[i]=0;
  let l=w,r=0,t=h,b=0;
  for(let j=0;j<q.length;j++){
   const p=q[j],x=p%w,y=Math.floor(p/w);
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
   for(const n of [x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(seen[n]){seen[n]=0;q.push(n)}
  }
  const width=r-l+1,height=b-t+1;
  if(width<3||height<width*1.15||height>width*3.6||q.length<width*height*.28)continue;
  if(q.length>best){best=q.length;point=[(l+r+1)/2/w,(t+b+1)/2/h]}
 }
 return point;
}
function focusDoor(root:HTMLElement){
 const photo=Array.from(root.querySelectorAll<HTMLImageElement>(".hldPhotoCurrent,.shcPresentCurrent,.shcPhotoFloat>img"))
  .find(img=>img.naturalWidth&&img.clientWidth&&img.dataset.ready!=="false");
 if(!photo)return null;
 try{
  const canvas=document.createElement("canvas");
  const w=canvas.width=180,h=canvas.height=clamp(Math.round(180*photo.clientHeight/photo.clientWidth),48,320);
  const ctx=canvas.getContext("2d");if(!ctx)return null;
  const scale=Math.max(w/photo.naturalWidth,h/photo.naturalHeight);
  const iw=photo.naturalWidth*scale,ih=photo.naturalHeight*scale;
  ctx.drawImage(photo,(w-iw)/2,(h-ih)/2,iw,ih);
  return doorCenter(ctx.getImageData(0,0,w,h).data,w,h);
 }catch{return null} // A cross-origin image may only permit display.
}
export function mountPaneCamera(root:HTMLElement,reveal:(pane:Pane)=>void,onLowerTap?:()=>void){
 let lowerTap=0;
 const cancelLowerTap=()=>{clearTimeout(lowerTap);lowerTap=0};
 const top=root.querySelector<HTMLElement>(".shcStableRoot")!;
 const bottom=root.querySelector<HTMLElement>(".shcRestoredCommandDock")!;
 const wide=matchMedia("(orientation: landscape)");
 const desktop=matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)");
 let selected:Pane="top",last:{time:number;pane:Pane;x:number;y:number}|null=null;
 const zoom={top:1,bottom:1};
 const setZoom=(pane:Pane,value:number,x=.5,y=.5)=>{
  const el=pane==="top"?top:bottom;
  zoom[pane]=clamp(value,1,4);
  el.style.setProperty("--hh-zoom",String(zoom[pane]));
  el.style.setProperty("--hh-origin",clamp(x,0,1)*100+"% "+clamp(y,0,1)*100+"%");
  el.dataset.magnified=String(zoom[pane]>1);
 };
 function exitChat(){delete root.dataset.chatFull;delete root.dataset.full;root.dispatchEvent(new CustomEvent("hudhud:shelf",{detail:"half"}))}
 function openChat(){if(root.dataset.focusPane!=="bottom")return;root.dataset.chatFull="true";root.dispatchEvent(new CustomEvent("hudhud:shelf",{detail:"full"}))}
 function reset(){root.dispatchEvent?.(new Event("hudhud:reset-framing"));setZoom("top",1);setZoom("bottom",1);selected="top";delete root.dataset.focusPane;delete root.dataset.full;delete root.dataset.chatFull}
 function chatToggle(){if(root.dataset.chatFull)exitChat();else openChat()}
 function expand(pane:Pane){
  selected=pane;
  if(root.dataset.focusPane===pane){if(!desktop.matches&&pane==="bottom"&&!root.dataset.chatFull){openChat();return}if(root.dataset.chatFull){exitChat();return}delete root.dataset.focusPane;}
  else root.dataset.focusPane=pane;
 }
 function command(words:string,subject:string){
  const intent=paneCommand(words);if(!intent)return false;
  if(intent==="reset"){reset();return true}
  if(intent==="top"||intent==="bottom"){root.dataset.focusPane=selected=intent;return true}
  if(intent==="verse"){
   if(!root.querySelector(".shcQuranLanding"))return false;
   root.dataset.focusPane=selected="top";setZoom("top",1.45);return true;
  }
  if(intent==="door"){
   if(!/\b(?:kaa?ba[h]?|kiswah|mecca|makkah)\b/i.test(subject))return false;
   const point=focusDoor(root);
   selected="top";root.dataset.focusPane="top";
   setZoom("top",point?2.6:1.65,point?.[0]??.5,point?.[1]??.55);return true;
  }
  setZoom(selected,zoom[selected]*(intent==="in"?1.55:1/1.55));return true;
 }
 const paneOf=(t:EventTarget|null)=>t instanceof Element?top.contains(t)?"top":bottom.contains(t)?"bottom":null:null;
 const native=(t:EventTarget|null)=>t instanceof Element&&!!t.closest('a,input,textarea,select,iframe,video,[contenteditable=true],[role=slider],.shcPausedSlideReview,.shcSpeechHistory,.shcMessengerComposer,button:not(.shcIdleInterestTap,.shcRequestedPhotoTap,.hldPhotoCurrent)');
 let pinch:{distance:number;scale:number;pane:Pane}|null=null,ignoreUntil=0;
 function click(e:MouseEvent){
  cancelLowerTap();
  const pane=paneOf(e.target);if(!pane)return;
  // A synthetic click after a long press must not start the microphone.
  if(e.detail&&(root.dataset.exchanging||performance.now()<Number(root.dataset.suppressPaneTap))){
   last=null;e.preventDefault();e.stopPropagation();return;
  }
  const strip=root.dataset.focusPane&&root.dataset.focusPane!==pane;
  if(desktop.matches&&e.target instanceof Element&&e.target.closest(".hhInlineComposer"))return;
  if(!strip&&(native(e.target)||e.detail===0||pane==="top"&&top.dataset.mediaGestures))return;
  e.preventDefault();e.stopPropagation();
  const now=performance.now();if(now<ignoreUntil)return;
  if(strip&&!desktop.matches){if(root.dataset.chatFull)exitChat();delete root.dataset.focusPane;last=null;return}
  selected=pane;
  if(last&&last.pane===pane&&now-last.time<350&&Math.hypot(last.x-e.clientX,last.y-e.clientY)<36){
   expand(pane);last=null;
  }else{
   last={pane,time:now,x:e.clientX,y:e.clientY};reveal(pane);
   // A second tap, pinch or control cancels the pending mic gesture. The
   // explicit microphone button still enters Web Speech synchronously.
   if(pane==="bottom"&&onLowerTap&&!(e.target instanceof Element&&
     e.target.closest(".shcSpeechShelf,.shcCommandResizeHandle,.shcSpeechHistory,.hhReaderDock"))){
    lowerTap=window.setTimeout(()=>{
     if(!document.hidden&&root.isConnected&&root.dataset.focusPane!=="top")onLowerTap();
    },350);
   }
  }
 }
 function touch(e:TouchEvent){
  const [a,b]=Array.from(e.touches);
  if(!pinch&&a&&b&&e.type==="touchstart"){
   const pane=paneOf(a.target);if(!pane||pane!==paneOf(b.target))return;
   cancelLowerTap();selected=pane;last=null;
   if(pane==="top"&&top.dataset.mediaGestures)return;
   pinch={pane,distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),scale:zoom[pane]};
  }
  if(!pinch)return;
  e.stopPropagation();if(e.cancelable)e.preventDefault();
  if(!a||!b){if(!a||e.type==="touchcancel"){pinch=null;delete root.dataset.pinching;ignoreUntil=performance.now()+380}return}
  root.dataset.pinching="true";
  const rect=(pinch.pane==="top"?top:bottom).getBoundingClientRect();
  setZoom(pinch.pane,pinch.scale*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/pinch.distance,
   ((a.clientX+b.clientX)/2-rect.left)/rect.width,((a.clientY+b.clientY)/2-rect.top)/rect.height);
 }
 function measure(){
  const axis=wide.matches?"offsetLeft":"offsetTop",size=wide.matches?"offsetWidth":"offsetHeight";
  const [first,last]=top[axis]<=bottom[axis]?[top,bottom]:[bottom,top];
  root.style.setProperty("--hh-edge",first[axis]+first[size]+"px");
  root.style.setProperty("--hh-start",last[axis]+"px");
 }
 wide.addEventListener?.("change",measure);
 const observer=new ResizeObserver(measure);observer.observe(top);observer.observe(bottom);measure();
 function key(e:KeyboardEvent){if(e.key==="Escape"){if(root.dataset.chatFull)exitChat();else reset()}}
 const events=["touchstart","touchmove","touchend","touchcancel"] as const;
 for(const name of events)root.addEventListener(name,touch,{capture:true,passive:false});
 root.addEventListener("click",click,true);window.addEventListener("keydown",key);
 return {command,reset,expand,setZoom,chatToggle,cancelLowerTap,dispose(){
  cancelLowerTap();
  wide.removeEventListener?.("change",measure);observer.disconnect();window.removeEventListener("keydown",key);root.removeEventListener("click",click,true);
  for(const name of events)root.removeEventListener(name,touch,true);
 }};
}
