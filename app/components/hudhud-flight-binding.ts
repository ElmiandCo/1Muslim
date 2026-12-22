import {avatarDock} from "./hudhud-avatar-dock";
import {topicImpactFrame,TOPIC_REVEAL_MS,TOPIC_RECOVERY_MS,type ImpactPoint} from "../lib/hudhud-topic-impact";
import {HudHudFlight,type Box,type Point,type Space} from "../lib/hudhud-flight";
import {emptyMediaCenter,advanceEmptyMediaFlight,emptyMediaExitTarget,emptyMediaStageMatches,findEmptyMediaStagePane,getEmptyMediaStageImage,refreshEmptyMediaExit,selectEmptyMediaAwareDock,emptyMediaGeometryKey,scopedPhotoCenterMask,type EmptyMediaFlightLeg,type EmptyMediaExit} from "../lib/hudhud-empty-media-policy.mjs";

import type {HudHudMovement} from "../lib/hudhud-orb-movement";

const key="1muslim:hudhud:placement:1";
const activeFlights=new WeakMap<HTMLElement,(mode:HudHudMovement)=>void>();
const pendingMovement=new WeakMap<HTMLElement,HudHudMovement>();
type TopicImpactRequest={id:string;impact:(point:ImpactPoint)=>void};
const topicImpacts=new WeakMap<HTMLElement,TopicImpactRequest>();
export function requestHudHudTopicImpact(root:HTMLElement,id:string,impact:(point:ImpactPoint)=>void){
 const request={id,impact};topicImpacts.set(root,request);
 return ()=>{if(topicImpacts.get(root)===request){topicImpacts.delete(root);delete root.dataset.topicFlight}};
}
/** Scope a command to the current Home root, including a temporary orb remount. */
export function requestHudHudFlightMovement(root:HTMLElement|null,mode:HudHudMovement){
 if(!root||!root.isConnected)return false;
 if(mode!=="fixed"&&mode!=="nearby"&&!mode.startsWith("nudge-")){try{sessionStorage.removeItem(key)}catch{}}
 const apply=activeFlights.get(root);
 if(apply)apply(mode);else pendingMovement.set(root,mode);
 return true;
}
function placement():Point|null{
 try{
  const p=JSON.parse(sessionStorage.getItem(key)||"null");
  if(p&&[p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))return p;
 }catch{/* Private storage may be unavailable. */}
 return null;
}

/** Only the circular hit target captures a pointer. All other touches continue
 * to reach the existing scroll, pane, mic, shopping and reader handlers. */
export function bindHudHudFlight(layer:HTMLElement){
 const plane=layer.parentElement!,root=plane.parentElement!;
 const handle=root.querySelector<HTMLButtonElement>(".hhOrbHandle")!;
 const upper=root.querySelector<HTMLElement>(".shcStableRoot")!;
 const lower=root.querySelector<HTMLElement>(".shcRestoredCommandDock")!;
 if(!handle||!upper||!lower)return;
 const avatar=avatarDock(root,handle);
 const reduce=matchMedia("(prefers-reduced-motion: reduce)");
 // Keep the existing orb, waveform and autonomous flight running. Blend its
 // rendered position to the reserved header or poster space, then back.
 let dock:Point|null=null;
 let lastDock:Point|null=null;
 let dockMix=0;
 let transportDock=false,transportPress:{x:number;y:number;moved:boolean}|null=null;
 let lastFallbackDockPriority=false;
 let lastMeasuredMediaGeometry="";
 let dirty=true,nextRead=0,pointer:number|null=null;
 let centerLeg:EmptyMediaFlightLeg|null=null;
 let centeredPane:HTMLElement|null=null;
 let centeredScope:string|null=null;
 let exit:EmptyMediaExit|null=null;
 let topicRequest:TopicImpactRequest|null=null;
 let topicLeg:{from:Point;ms:number;radius:number}|null=null;
 let topicInterrupted=false,topicRecovery=0,topicImpactUntil=0;
 let topicSpin=0,topicScale=1;
 let fallbackBlocked:Box[]=[];
 let fallbackVisible:Box={left:0,right:0,top:0,bottom:0};
 // The stage must publish the resolved current scoped mode on exactly one
 // actual pane, and the matching opaque scope on this root. An orb-only
 // presentation or an absent image by itself is NOT a fallback signal.
 function emptyPane(){
  const scope=root.dataset.hudhudMediaScope;
  if(!scope)return null;
  const matches=[upper,lower].filter(node=>emptyMediaStageMatches(root,node,scope,"center"));
  return matches.length===1?matches[0]:null;
 }
 const mark=()=>{dirty=true};
 const observer=new ResizeObserver(mark);
 for(const node of [plane,upper,lower])observer.observe(node);
 window.addEventListener("scroll",mark,true);
 window.visualViewport?.addEventListener("resize",mark);
 window.visualViewport?.addEventListener("scroll",mark);
 function measure():Space{
  const b=plane.getBoundingClientRect(),w=Math.max(1,b.width),h=Math.max(1,b.height);
  const rect=(node:Element):Box=>{
   const a=node.getBoundingClientRect();
   return {left:a.left-b.left,right:a.right-b.left,top:a.top-b.top,bottom:a.bottom-b.top};
  };
  // Background research must never steal the one living orb from the
  // authoritative empty media pane or its verified-image departure.
  lastMeasuredMediaGeometry=emptyMediaGeometryKey(root,upper,lower);
  lastFallbackDockPriority=Boolean(emptyPane()||centerLeg||exit);
  const marker=selectEmptyMediaAwareDock(root,lastFallbackDockPriority);
  const transportMarker=root.querySelector('[data-hudhud-transport-dock="true"]');
  transportDock=Boolean(transportMarker);
  const activeMarker=transportMarker??marker;
  if(activeMarker){
   const box=rect(activeMarker);
   dock={x:(box.left+box.right)/2,y:(box.top+box.bottom)/2};
  }else dock=null;
  const top=rect(upper),bottom=rect(lower),photo=layer.dataset.orbOnly!=="true";
  const blocked:Box[]=[];
  const avoid=avatar.obstacle(w,h);
  if(avoid)blocked.push(avoid);
  const selector="button:not(.hhOrbHandle),input,textarea,a,.shcEditorialLine,.hhCaptionSky .shcSpokenLine,.shcTapHereToTalk,.shcVisualConfirmation,.shcNumberedBeatWords,.shcMessengerComposer,.shcSpeechShelf,.shcFreeLimitUpgrade,.shcTierChooser";
  for(const el of root.querySelectorAll(selector)){
   if(el.closest('[aria-hidden=true]:not(.hhCaptionSky),.hhTransport[data-visible=false]')&&!el.closest(".hhCaptionSky"))continue;
   const a=rect(el);
   if(a.right<=a.left||a.bottom<=a.top||a.right<=0||a.bottom<=0||a.left>=w||a.top>=h)continue;
   if((a.right-a.left)*(a.bottom-a.top)>.34*w*h)continue;
   if(getComputedStyle(el).visibility!=="hidden")blocked.push(a);
  }
  const words=root.querySelectorAll(".hhCaptionSky .shcSpokenLineWord[data-spoken=true],.shcIntentEditorial .shcEditorialWord,.hhLivingQuery .hhWordChange>span");
  let focus:Box|undefined;
  for(let i=words.length-1;i>=0;i--){
   const word=words[i],line=word.parentElement;
   if(!line||Number(getComputedStyle(line).opacity)<.2)continue;
   const box=rect(word);
   if(box.right<=box.left||box.top<bottom.top||box.bottom>bottom.bottom)continue;
   focus=box;blocked.push(box);break;
  }
  // Exclude only the synthetic photo-center mask from fallback clearance.
  // Actual buttons, captions, avatar and focus obstacles remain binding.
  fallbackBlocked=blocked.slice();
  const photoMask=scopedPhotoCenterMask(root,upper,lower,top,bottom,photo);
  if(photoMask)blocked.push(photoMask);
  // The gap is traversable but must never be a resting place.
  const [first,last]=root.dataset.mediaPane==="bottom"?[bottom,top]:[top,bottom];
  const wide=last.left>=first.right-1;
  blocked.push(wide?{left:first.right,right:last.left,top:0,bottom:h}:
   {top:first.bottom,bottom:last.top,left:0,right:w});
  const vp=window.visualViewport;
  const x=(vp?.offsetLeft??0)-b.left,y=(vp?.offsetTop??0)-b.top;
  let visible={left:Math.max(0,x),right:Math.min(w,x+(vp?.width??innerWidth)),
   top:Math.max(0,y),bottom:Math.min(h,y+(vp?.height??innerHeight))};
  fallbackVisible={...visible};
  if(visible.bottom-visible.top<60||visible.right-visible.left<60)visible={left:0,right:w,top:0,bottom:h};
  return {w,h,visible,upper:top,lower:bottom,blocked,focus,photo,active:false,listening:false,energy:0,reduce:reduce.matches};
 }
 let space=measure();
 const flight=new HudHudFlight(space,placement());
 const applyMovement=(mode:HudHudMovement)=>{
  if(flight.held){pendingMovement.set(root,mode);return}
  if(mode!=="roam"){centerLeg=null;centeredPane=null;centeredScope=null;exit=null;delete root.dataset.hudhudEmptyMediaFlight;}
  pendingMovement.delete(root);avatar.returnToFlight();flight.setMovement(mode,space);dirty=true;
  try{if(flight.anchor===null)sessionStorage.removeItem(key);else sessionStorage.setItem(key,JSON.stringify(flight.anchor))}catch{}
  root.dataset.orbMovement=mode;
 };
 activeFlights.set(root,applyMovement);
 const queued=pendingMovement.get(root);if(queued)applyMovement(queued);
 const sample=(e:PointerEvent)=>{
  const b=plane.getBoundingClientRect();
  return {x:e.clientX-b.left,y:e.clientY-b.top,t:e.timeStamp};
 };
 function down(e:PointerEvent){
  if(pointer!==null||!e.isPrimary||e.button!==0)return;
  e.stopPropagation();
  handle.setPointerCapture(e.pointerId);pointer=e.pointerId;
  if(transportDock){transportPress={x:e.clientX,y:e.clientY,moved:false};return}
  flight.grab(sample(e));handle.dataset.held="true";
 }
 function move(e:PointerEvent){
  if(e.pointerId!==pointer)return;
  e.stopPropagation();
  if(transportPress){if(Math.hypot(e.clientX-transportPress.x,e.clientY-transportPress.y)>=9)transportPress.moved=true;return}
  for(const point of e.getCoalescedEvents?.()??[])flight.move(sample(point));
  flight.move(sample(e));
 }
 function tapHandle(){handle.dataset.orbitPointerTap="true";try{handle.click()}finally{delete handle.dataset.orbitPointerTap}}
 function finish(e:PointerEvent){
  if(e.pointerId!==pointer)return;
  e.stopPropagation();pointer=null;delete handle.dataset.held;
  if(transportPress){const press=transportPress;transportPress=null;if(e.type==="pointerup"&&!press.moved&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<9)tapHandle();return}
  if(e.type!=="pointerup"){flight.cancel();const queued=pendingMovement.get(root);if(queued)applyMovement(queued);return}
  const point=sample(e);
  const kind=flight.release(point,space);
  if(kind==="throw"&&!topicImpacts.has(root)&&avatar.throwOut(point,flight.v,space.w,space.h)){
   flight.coast=0;flight.v={x:0,y:0};flight.anchor=null;dirty=true;flight.invalidate();
  }
  if(kind==="place"){
   try{sessionStorage.setItem(key,JSON.stringify(flight.anchor))}catch{/* in-memory preference remains */}
  }
  if(kind==="place"||kind==="throw")delete root.dataset.orbMovement;
  const queued=pendingMovement.get(root);if(queued)applyMovement(queued);
  if(kind==="tap")tapHandle();
 }
 // Accept the synthetic tap above and keyboard/assistive clicks. Discard the
 // browser's compatibility click after a drag, regardless of its duration.
 function click(e:MouseEvent){if(e.detail>0){e.preventDefault();e.stopImmediatePropagation()}}
 handle.addEventListener("pointerdown",down);
 handle.addEventListener("pointermove",move);
 handle.addEventListener("pointerup",finish);
 handle.addEventListener("pointercancel",finish);
 handle.addEventListener("lostpointercapture",finish);
 handle.addEventListener("click",click);
 return {
  tick(now:number,elapsed:number,energy:number,listening:boolean,active:boolean){
   // A scope or pane swap may move cards without resizing either card.
   // Refresh their measured boxes before choosing a center or exit target.
   if(emptyMediaGeometryKey(root,upper,lower)!==lastMeasuredMediaGeometry)dirty=true;
   if(Boolean(emptyPane()||centerLeg||exit)!==lastFallbackDockPriority)dirty=true;
   if(Boolean(root.querySelector('[data-hudhud-transport-dock="true"]'))!==transportDock)dirty=true;
   if(dirty||now>=nextRead){
    space=measure();nextRead=now+160;dirty=false;flight.invalidate();
   }
   avatar.update();
   space.listening=listening;space.active=active;space.energy=energy;space.reduce=reduce.matches;
   const phase=root.dataset.ambientPhase;
   space.intro=phase==="intro"||phase==="invite"||phase==="depart";
   // A slow GPU can outlast the veil fallback. Finish the same path while
   // still idle instead of handing a half-completed move to free flight.
   space.depart=phase==="depart"||flight.descending&&(phase==="waiting"||phase==="show");
   // Plan the same clear photo corner from the outset in reduced-motion mode.
   if(space.reduce&&root.dataset.idleDeck==="true")space.photo=true;
   const finished=flight.introComplete;
   const resting=root.dataset.sleeping==="true"&&!active&&!space.reduce&&!flight.movement;
   const pendingTopic=topicImpacts.get(root)||null;
   if(topicRequest!==pendingTopic){
    topicRequest=pendingTopic;topicLeg=null;topicInterrupted=false;topicRecovery=0;
   }
   topicSpin=0;topicScale=1;
   const pane=emptyPane();
   const movement=root.dataset.orbMovement;
   const canAutoFlight=Boolean(!handle.disabled&&!handle.hasAttribute("inert")&&
    !flight.anchor&&!flight.held&&!flight.coast&&pointer===null&&
    (!movement||movement==="roam")&&(!flight.movement||flight.movement==="roam")&&!dock&&!dockMix&&!space.intro&&!space.depart&&
    !root.dataset.avatarDock&&!root.dataset.cinema&&!root.dataset.nasa&&!root.dataset.full&&
    root.dataset.chartFull!=="true"&&root.dataset.idleDeck!=="true"&&
    (!root.dataset.prices||root.dataset.prices==="hidden")&&
    (!root.dataset.orbMode||root.dataset.orbMode==="free"));
   const center=pane&&canAutoFlight?emptyMediaCenter({mode:"center",media:pane===upper?space.upper:space.lower,
    visible:fallbackVisible,radius:Math.max(40,flight.radius+3),elapsedMs:now,
    reducedMotion:space.reduce,placementAllowed:true,blocked:fallbackBlocked}):null;
   if(pendingTopic){
    // A user grab or throw is real physics, not a replacement animation.
    // Resume the same reveal request from the actual released position.
    centerLeg=null;centeredPane=null;centeredScope=null;exit=null;
    delete root.dataset.hudhudEmptyMediaFlight;
    space.intro=false;space.depart=false;
    if(root.dataset.avatarDock)avatar.returnToFlight();
    if(dockMix&&lastDock){
     const blend=dockMix*dockMix*(3-2*dockMix);
     flight.p={x:flight.p.x+(lastDock.x-flight.p.x)*blend,y:flight.p.y+(lastDock.y-flight.p.y)*blend};
    }
    dock=null;dockMix=0;lastDock=null;transportDock=false;
    root.dataset.topicFlight="travel";
    if(flight.held||pointer!==null||flight.coast>0){
     topicLeg=null;topicInterrupted=true;topicRecovery=0;
     flight.step(elapsed/1000,space,"free");
     flight.opacity=1;
    }else{
     const box=space.upper,view=fallbackVisible;
     const left=Math.max(box.left,view.left),right=Math.min(box.right,view.right);
     const top=Math.max(box.top,view.top),bottom=Math.min(box.bottom,view.bottom);
     if(right-left<50||bottom-top<50||document.hidden||handle.disabled){
      topicLeg=null;flight.step(elapsed/1000,space,"free");
     }else if(topicInterrupted&&!space.reduce&&topicRecovery<TOPIC_RECOVERY_MS){
      root.dataset.topicFlight="recover";topicRecovery+=elapsed;
      flight.step(0,space,"free");flight.v={x:0,y:0};flight.opacity=1;
      topicSpin=Math.sin(topicRecovery/26)*12*(1-topicRecovery/TOPIC_RECOVERY_MS);
     }else{
      const target={x:(left+right)/2,y:(top+bottom)/2};
      if(!topicLeg){
       flight.step(0,space,"free");
       topicLeg={from:{...flight.p},ms:0,radius:flight.radius};
      }
      topicLeg.ms+=elapsed;
      const pose=topicImpactFrame(topicLeg.from,target,topicLeg.ms,space.reduce);
      flight.p={x:pose.x,y:pose.y};flight.v={x:0,y:0};flight.opacity=1;
      flight.radius=topicLeg.radius+(Math.max(22,Math.min(34,Math.min(space.w,space.h)*.074))-topicLeg.radius)*Math.min(1,topicLeg.ms/500);
      topicSpin=pose.spin;topicScale=pose.scale;
      if(pose.done&&topicImpacts.get(root)===pendingTopic){
       topicImpacts.delete(root);topicLeg=null;topicRequest=null;
       topicImpactUntil=now+(space.reduce?0:TOPIC_REVEAL_MS);
       root.dataset.topicFlight="impact";flight.invalidate();
       pendingTopic.impact({x:(target.x-box.left)/Math.max(1,box.right-box.left),y:(target.y-box.top)/Math.max(1,box.bottom-box.top)});
      }
     }
    }
   }else if(now<topicImpactUntil&&!flight.held&&pointer===null){
    // A brief materialization fade, then the same orb resumes roaming.
    dock=null;dockMix=0;lastDock=null;root.dataset.topicFlight="impact";
    flight.opacity=Math.max(0,1-(now-(topicImpactUntil-TOPIC_REVEAL_MS))/TOPIC_REVEAL_MS);
   }else if(center&&pane){
    delete root.dataset.topicFlight;
    flight.opacity=1;
    const scope=root.dataset.hudhudMediaScope??null;
    if(centeredScope!==scope||centeredPane!==pane)centerLeg=null;
    exit=null;centeredPane=pane;centeredScope=scope;
    // Keep the physics position and its accessible hit target together;
    // zero-duration normal step preserves resize bookkeeping without roaming.
    flight.step(0,space,root.dataset.orbMode);
    centerLeg=advanceEmptyMediaFlight(centerLeg,flight.p,center,elapsed,space.reduce);
    if(centerLeg){
     flight.p=centerLeg.position;flight.v={x:0,y:0};flight.opacity=1;
     root.dataset.hudhudEmptyMediaFlight=centerLeg.ms===700?"centered":"approaching";
    }
   }else{
    if(root.dataset.topicFlight){delete root.dataset.topicFlight;flight.opacity=1;topicImpactUntil=0}
    // A cleared center request can also mean a subject change or another
    // view. Only a verified-current marker for the same turn and scene,
    // plus real mounted pixels, can authorize departure. No reveal delay.
    if(centerLeg&&!pane&&canAutoFlight&&centeredPane&&centeredScope){
      // A same-scene swap can publish decoded pixels in the other pane.
      // Follow its authoritative lease, never the former center's DOM node.
      const readyPane=findEmptyMediaStagePane(root,[upper,lower],centeredScope,"current");
      const image=getEmptyMediaStageImage(root,readyPane,centeredScope);
      if(readyPane&&image?.isConnected&&image.complete&&image.naturalWidth>0&&image.naturalHeight>0&&(image.currentSrc||image.src))
       exit={pane:readyPane,image,scope:centeredScope,src:image.currentSrc||image.src,leg:null};
     }
     if(centerLeg){centerLeg=null;flight.invalidate()}
    centeredPane=null;centeredScope=null;
    // A swap during the departure may mount the same verified source in
    // the other pane. Restart only the path, never the scene or its pixels.
    if(exit&&canAutoFlight&&!pane)exit=refreshEmptyMediaExit(root,[upper,lower],exit);
    if(exit&&(!canAutoFlight||pane||!exit.image.isConnected||!exit.pane.contains(exit.image)||
       getEmptyMediaStageImage(root,exit.pane,exit.scope)!==exit.image||(exit.image.currentSrc||exit.image.src)!==exit.src||
       exit.image.dataset.ready!=="true"||!exit.image.complete||exit.image.naturalWidth<=0||exit.image.naturalHeight<=0))exit=null;
    const target=exit?emptyMediaExitTarget({position:flight.p,media:exit.pane===upper?space.upper:space.lower,
      other:exit.pane===upper?space.lower:space.upper,visible:fallbackVisible,
      radius:Math.max(25,flight.radius+7),blocked:fallbackBlocked}):null;
    if(exit&&target){
     // Use the original flight position/hit target and the same bounded
     // approach. User grabs, new subjects, docks and special views win.
     flight.step(0,space,root.dataset.orbMode);
     exit.leg=advanceEmptyMediaFlight(exit.leg,flight.p,target,elapsed,space.reduce);
     if(exit.leg){
      flight.p=exit.leg.position;flight.v={x:0,y:0};flight.opacity=1;
      root.dataset.hudhudEmptyMediaFlight="exiting";
      if(exit.leg.ms===700){exit=null;flight.invalidate()}
     }
    }else{
     exit=null;
     delete root.dataset.hudhudEmptyMediaFlight;
     flight.step(elapsed/1000*(resting?.12:1),space,root.dataset.orbMode);
    }
   }
   if(!finished&&flight.introComplete)root.dispatchEvent(new Event("hudhud:clear-intro"));
   const dt=space.reduce?1:elapsed/800;
   dockMix=Math.min(1,Math.max(0,dockMix+(dock?dt:-dt)));
   const blend=dockMix*dockMix*(3-2*dockMix);
   if(dock){
    const follow=space.reduce?1:1-Math.exp(-elapsed/115);
    if(!lastDock)lastDock={...dock};
    lastDock.x+=(dock.x-lastDock.x)*follow;lastDock.y+=(dock.y-lastDock.y)*follow;
   }else if(!dockMix)lastDock=null;
   const x=flight.p.x+((lastDock?.x??flight.p.x)-flight.p.x)*blend;
   const y=flight.p.y+((lastDock?.y??flight.p.y)-flight.p.y)*blend;
   const dockRadius=transportDock?30:root.querySelector('[data-cinema-dock="true"]')?14:30;
   const r=flight.radius+(dockRadius+energy*2-flight.radius)*blend;
   layer.style.opacity=String(flight.opacity+(1-flight.opacity)*blend);
   handle.style.pointerEvents=!transportDock&&(flight.opacity<.3||!!dockMix)?"none":"";
   const size=r/(.335*Math.min(space.w,space.h))*(resting?1+.025*Math.sin(now/880):1);
   layer.style.transform="translate3d("+(x-space.w/2)+"px,"+(y-space.h/2)+"px,0) scale("+(size*topicScale)+") rotate("+topicSpin+"deg)";
   const d=Math.max(44,2*r);
   handle.style.transform="translate3d("+(x-d/2)+"px,"+(y-d/2)+"px,0)";
   handle.style.width=handle.style.height=d+"px";
  },
  dispose(){
   delete root.dataset.hudhudEmptyMediaFlight;
   delete root.dataset.topicFlight;
   if(activeFlights.get(root)===applyMovement){
    activeFlights.delete(root);
    if(flight.movement&&!pendingMovement.has(root))pendingMovement.set(root,flight.movement);
   }
   avatar.dispose();
   observer.disconnect();window.removeEventListener("scroll",mark,true);
   window.visualViewport?.removeEventListener("resize",mark);
   window.visualViewport?.removeEventListener("scroll",mark);
   handle.removeEventListener("pointerdown",down);handle.removeEventListener("pointermove",move);
   handle.removeEventListener("pointerup",finish);handle.removeEventListener("pointercancel",finish);
   handle.removeEventListener("lostpointercapture",finish);handle.removeEventListener("click",click);
  }
 };
}
