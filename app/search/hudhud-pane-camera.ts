import {paneCommand} from "../lib/hudhud-pane-command.ts";
import {animateHudHudPage} from "./hudhud-page-motion.ts";
export type Pane="top"|"bottom";
export const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
/** Logical media share, not a physical top/left coordinate. */
export function paneShareFromPinch(mediaShare:number,ratio:number,pane:Pane){
 return pane==="top"?clamp(mediaShare*ratio,20,80):100-clamp((100-mediaShare)*ratio,20,80);
}
export function nextPaneSplit(current:boolean,pane:Pane){return current?50:pane==="top"?75:25}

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
 function clearUserSplit(){delete root.dataset.userSplit;delete root.dataset.expandedPane;root.style.setProperty("--hh-user-split","50%")}
 function readUserSplit(){
  const existing=parseFloat(root.style.getPropertyValue?.("--hh-user-split")||"");
  if(root.dataset.userSplit&&Number.isFinite(existing))return existing;
  return root.dataset.focusPane==="top"?75:root.dataset.focusPane==="bottom"?25:50;
 }
 function setUserSplit(share:number,kind:"custom"|"expanded"){
  delete root.dataset.focusPane;delete root.dataset.chatFull;
  root.dataset.userSplit=kind;
  root.dataset.expandedPane=share>50?"top":share<50?"bottom":"";
  root.style.setProperty("--hh-user-split",clamp(share,20,80)+"%");
 }
 function toggleUserSplit(pane:Pane){
  const restore=!!root.dataset.userSplit||!!root.dataset.focusPane||!!root.dataset.chatFull;
  if(root.dataset.chatFull)exitChat();
  if(restore){delete root.dataset.focusPane;clearUserSplit();return}
  setUserSplit(nextPaneSplit(false,pane),"expanded");
 }
 function restoreChatSplit(mode:"hidden"|"half"|"full"="half"){
  cancelLowerTap();delete root.dataset.chatFull;delete root.dataset.full;delete root.dataset.focusPane;clearUserSplit();
  root.dispatchEvent(new CustomEvent("hudhud:shelf",{detail:mode}));
 }
 // Preserve the existing focus-toggle/keyboard exit contract. The new explicit
 // restore controls use restoreChatSplit instead, returning to an equal split.
 function exitChat(){delete root.dataset.chatFull;delete root.dataset.full;root.dataset.focusPane="bottom";root.dispatchEvent(new CustomEvent("hudhud:shelf",{detail:"half"}))}
 function restoreChatEvent(event:Event){const mode=(event as CustomEvent).detail;restoreChatSplit(mode==="full"||mode==="hidden"?mode:"half")}
 // The arrow and the double tap use the same logical split and 700ms grid
 // transition. No fullscreen remount, no separate camera, no change to audio.
 function toggleConversationPane(){
  cancelLowerTap();last=null;
  const full=!!root.querySelector('.shcSpeechShelf[data-mode="full"]');
  const expanded=full&&(root.dataset.expandedPane==="bottom"||root.dataset.focusPane==="bottom"||root.dataset.chatFull==="true");
  delete root.dataset.chatFull;delete root.dataset.full;delete root.dataset.focusPane;
  if(expanded)clearUserSplit();
  else setUserSplit(nextPaneSplit(false,"bottom"),"expanded");
  root.dispatchEvent(new CustomEvent("hudhud:shelf",{detail:"full"}));
 }

 function setExplanationExpanded(desired?:boolean){
  cancelLowerTap();last=null;
  const expanded=root.dataset.expandedPane==="bottom"||root.dataset.focusPane==="bottom";
  const next=desired??!expanded;
  if(next===expanded&&(!root.dataset.focusPane||root.dataset.focusPane==="bottom"))return;
  delete root.dataset.chatFull;delete root.dataset.full;delete root.dataset.focusPane;
  if(next)setUserSplit(25,"expanded");else clearUserSplit();
  reveal("bottom");
 }
 function openChat(){if(root.dataset.expandedPane==="bottom"){clearUserSplit();root.dataset.focusPane="bottom"}if(root.dataset.focusPane!=="bottom")return;root.dataset.chatFull="true";delete root.dataset.focusPane;root.dispatchEvent(new CustomEvent("hudhud:shelf",{detail:"full"}))}
 function reset(){clearUserSplit();root.dispatchEvent?.(new Event("hudhud:reset-framing"));setZoom("top",1);setZoom("bottom",1);selected="top";delete root.dataset.focusPane;delete root.dataset.full;delete root.dataset.chatFull}
 function chatToggle(){if(root.dataset.chatFull)exitChat();else openChat()}
 function expand(pane:Pane){
  clearUserSplit();selected=pane;
  if(root.dataset.focusPane===pane){if(!desktop.matches&&pane==="bottom"&&!root.dataset.chatFull){openChat();return}if(root.dataset.chatFull){exitChat();return}delete root.dataset.focusPane;}
  else root.dataset.focusPane=pane;
 }
 function command(words:string,subject:string){
  const intent=paneCommand(words);if(!intent)return false;
  if(intent==="reset"){reset();return true}
  if(intent==="scroll-top"||intent==="scroll-bottom"||intent==="scroll-up"||intent==="scroll-down"){animateHudHudPage(intent);return true}
  if(intent==="top"||intent==="bottom"){clearUserSplit();root.dataset.focusPane=selected=intent;return true}
  if(intent==="verse"){
   if(!root.querySelector(".shcQuranLanding"))return false;
   clearUserSplit();root.dataset.focusPane=selected="top";setZoom("top",1.45);return true;
  }
  if(intent==="door"){
   if(!/\b(?:kaa?ba[h]?|kiswah|mecca|makkah)\b/i.test(subject))return false;
   const point=focusDoor(root);
   clearUserSplit();selected="top";root.dataset.focusPane="top";
   setZoom("top",point?2.6:1.65,point?.[0]??.5,point?.[1]??.55);return true;
  }
  setZoom(selected,zoom[selected]*(intent==="in"?1.55:1/1.55));return true;
 }
 const paneOf=(t:EventTarget|null)=>t instanceof Element?top.contains(t)?"top":bottom.contains(t)?"bottom":null:null;
 const native=(t:EventTarget|null)=>t instanceof Element&&!!t.closest('a,input,textarea,select,iframe,video,[contenteditable=true],[role=slider],.hhVisualTrack,.hhVisualResultCard,.hhNarrationTrack,.shcPausedSlideReview,.shcSpeechHistory,.shcMessengerComposer,button:not(.shcIdleInterestTap,.shcRequestedPhotoTap,.hldPhotoCurrent)');
 let pinch:{distance:number;share:number;pane:Pane;angle:number;mode:"pending"|"size"|"rotate"|"legacy";turn:number;scale:number}|null=null,ignoreUntil=0,finishingPinch=false;
 const normalPanels=()=>!root.dataset.pinned&&!root.dataset.cinema&&!root.dataset.nasa&&!root.dataset.chatFull&&root.dataset.chartFull!=="true"&&!root.querySelector(".shcQuranLanding,.qcnRoot,.shcShopHero,.hhInlineComposer");
 const gestureAngle=(a:Touch,b:Touch)=>Math.atan2(b.clientY-a.clientY,b.clientX-a.clientX)*180/Math.PI;
 function click(e:MouseEvent){
  cancelLowerTap();
  const pane=paneOf(e.target);if(!pane)return;
  // A synthetic click after a long press must not start the microphone.
  if(e.detail&&(root.dataset.exchanging||performance.now()<Number(root.dataset.suppressPaneTap))){
   last=null;e.preventDefault();e.stopPropagation();return;
  }
  const strip=root.dataset.focusPane&&root.dataset.focusPane!==pane;
  if(desktop.matches&&e.target instanceof Element&&e.target.closest(".hhInlineComposer"))return;
  if(!strip&&(native(e.target)||e.detail===0))return;
  if(!normalPanels()&&pane==="top"&&top.dataset.mediaGestures)return;
  e.preventDefault();e.stopPropagation();
  const now=performance.now();if(now<ignoreUntil)return;
  if(strip&&!desktop.matches&&!normalPanels()){if(root.dataset.chatFull)exitChat();delete root.dataset.focusPane;last=null;return}
  selected=pane;
  if(last&&last.pane===pane&&now-last.time<350&&Math.hypot(last.x-e.clientX,last.y-e.clientY)<36){
   if(normalPanels())toggleUserSplit(pane);else expand(pane);last=null;
  }else{
   last={pane,time:now,x:e.clientX,y:e.clientY};reveal(pane);
   // A second tap, pinch or control cancels the pending mic gesture. The
   // explicit microphone button still enters Web Speech synchronously.
   if(pane==="top"&&top.dataset.mediaGestures){
    lowerTap=window.setTimeout(()=>{if(!document.hidden&&root.isConnected)top.dispatchEvent(new Event("hudhud:pane-single-tap"))},350);
   }else if(pane==="bottom"&&onLowerTap&&!(e.target instanceof Element&&
     e.target.closest(".shcSpeechShelf,.shcCommandResizeHandle,.shcSpeechHistory,.hhReaderDock"))){
    lowerTap=window.setTimeout(()=>{
     if(!document.hidden&&root.isConnected&&root.dataset.focusPane!=="top")onLowerTap();
    },350);
   }
  }
 }
 function touch(e:TouchEvent){
  if(root.dataset.threeCards==="true")return;
  const [a,b]=Array.from(e.touches);
  if(finishingPinch){
   if(e.type==="touchstart"&&e.touches.length===1)finishingPinch=false;
   else {if(e.cancelable)e.preventDefault();e.stopPropagation();finishingPinch=e.touches.length>0;return}
  }
  if(!pinch&&a&&b&&e.type==="touchstart"&&e.touches.length===2){
   if(root.dataset.threeCards==="true")return;
   const pane=paneOf(a.target);if(!pane||pane!==paneOf(b.target)||native(a.target)||native(b.target)||root.dataset.exchanging)return;
   const standard=normalPanels();if(!standard&&pane==="top"&&top.dataset.mediaGestures)return;
   cancelLowerTap();selected=pane;last=null;
   pinch={pane,distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),share:readUserSplit(),angle:gestureAngle(a,b),mode:standard?"pending":"legacy",turn:0,scale:zoom[pane]};
   if(standard)root.dispatchEvent(new Event("hudhud:split-pinch-start"));
  }
  if(!pinch)return;
  e.stopPropagation();if(e.cancelable)e.preventDefault();
  if(!a||!b||e.type==="touchcancel"){
   const done=pinch;pinch=null;
   if(e.type!=="touchcancel"&&done.mode==="rotate"&&Math.abs(done.turn)>=45){
    const angle=Math.round(done.turn/90)*90||Math.sign(done.turn)*90;
    root.dispatchEvent(new CustomEvent("hudhud:rotate",{detail:{angle,both:false,pane:done.pane}}));
   }
   finishingPinch=e.touches.length>0;
   delete root.dataset.pinching;ignoreUntil=performance.now()+450;
   root.dataset.suppressPaneTap=String(ignoreUntil);return;
  }
  const ratio=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/pinch.distance;
  if(pinch.mode==="legacy"){
   root.dataset.pinching="true";
   const rect=(pinch.pane==="top"?top:bottom).getBoundingClientRect();
   setZoom(pinch.pane,pinch.scale*ratio,((a.clientX+b.clientX)/2-rect.left)/rect.width,((a.clientY+b.clientY)/2-rect.top)/rect.height);return;
  }
  pinch.turn=((gestureAngle(a,b)-pinch.angle+540)%360)-180;
  if(pinch.mode==="pending"){
   if(Math.abs(pinch.turn)>16&&Math.abs(ratio-1)<.14)pinch.mode="rotate";
   else if(Math.abs(ratio-1)>.04)pinch.mode="size";
  }
  if(pinch.mode==="size"){
   root.dataset.pinching="true";
   setUserSplit(paneShareFromPinch(pinch.share,ratio,pinch.pane),"custom");
  }
 }
 function measure(){
  const horizontal=root.dataset.desktopLayout&&!root.dataset.cinema&&!root.dataset.nasa&&!root.dataset.pinned&&root.dataset.chartFull!=="true"&&!root.dataset.chatFull?root.dataset.desktopLayout==="side":wide.matches;
  const axis=horizontal?"offsetLeft":"offsetTop",size=horizontal?"offsetWidth":"offsetHeight";
  const [first,last]=top[axis]<=bottom[axis]?[top,bottom]:[bottom,top];
  root.style.setProperty("--hh-edge",first[axis]+first[size]+"px");
  root.style.setProperty("--hh-start",last[axis]+"px");
 }
 wide.addEventListener?.("change",measure);root.addEventListener("hudhud:desktop-layout",measure);
 const observer=new ResizeObserver(measure);observer.observe(top);observer.observe(bottom);measure();
 function key(e:KeyboardEvent){if(e.key==="Escape"){if(root.dataset.chatFull)exitChat();else reset()}}
 const events=["touchstart","touchmove","touchend","touchcancel"] as const;
 for(const name of events)root.addEventListener(name,touch,{capture:true,passive:false});
 root.addEventListener("click",click,true);root.addEventListener("hudhud:reset-split",clearUserSplit);root.addEventListener("hudhud:restore-chat-split",restoreChatEvent);root.addEventListener("hudhud:toggle-conversation-pane",toggleConversationPane);window.addEventListener("keydown",key);
 return {command,reset,expand,expandMedia:toggleUserSplit,setExplanationExpanded,setZoom,chatToggle,cancelLowerTap,dispose(){
  cancelLowerTap();
  wide.removeEventListener?.("change",measure);root.removeEventListener("hudhud:desktop-layout",measure);observer.disconnect();window.removeEventListener("keydown",key);root.removeEventListener("click",click,true);root.removeEventListener("hudhud:reset-split",clearUserSplit);root.removeEventListener("hudhud:restore-chat-split",restoreChatEvent);root.removeEventListener("hudhud:toggle-conversation-pane",toggleConversationPane);
  for(const name of events)root.removeEventListener(name,touch,true);
 }};
}
