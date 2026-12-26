"use client";

import {useEffect,useRef} from "react";
import {HOME_SKY_LINES,HOME_SKY_VECTORS,homeSkyPose,homeSkyObserver,homeSkyReferencePose,projectHomeSky,homeWaveEnergy,deformHomeStrand} from "./home-cinematic-sky.mjs";
import {recentQiblaLocation} from "../lib/qibla-session-location";
import "./hudhud-conversation-heartbeat.css";

/** Existing Home backdrop, no mic, input, scroll ownership or network changes.
 * The sky works without location; only a recent explicitly consented, still
 * granted in-memory compass position may change its approximate orientation.
 * No new location or motion permission request and no location data upload. */
export default function SearchCinematicRipples(){
 const layerRef=useRef<HTMLDivElement>(null),skyRef=useRef<HTMLCanvasElement>(null),helixRef=useRef<SVGSVGElement>(null),rippleRef=useRef<HTMLDivElement>(null),skyLabelRef=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  const layer=layerRef.current,host=layer?.parentElement,canvas=skyRef.current,helix=helixRef.current,ripples=rippleRef.current;
  if(!layer||!host||!canvas||!helix||!ripples)return;
  const motion=window.matchMedia("(prefers-reduced-motion: reduce), (update: slow)");
  const connection=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection;
  let scrollFrame=0,bendFrame=0,pulseFrame=0,pulseTimer=0,skyTimer=0;
  let w=0,h=0,dpr=1,night=false,active=false,visible=false,initialized=false;
  let permission:PermissionStatus|null=null,permissionGeneration=0,skyEpoch=Date.now(),drawnReference="";
  const paths=Array.from(helix.querySelectorAll<SVGPathElement>("[data-fluid-strand]")).map(node=>({node,original:node.getAttribute("d")||""}));
  const ctx=canvas.getContext("2d");
  const enabled=()=>!motion.matches&&!connection?.saveData&&!document.hidden;
  const pose=()=>homeSkyPose(window.scrollY,h||window.innerHeight);
  const currentReference=()=>homeSkyObserver(permission?.state==="granted"?"granted":"unknown",permission?.state==="granted"?recentQiblaLocation():null);
  const referenceKey=(reference:ReturnType<typeof homeSkyObserver>)=>`${reference.kind}:${reference.latitude}:${reference.longitude}`;
  const drawSky=()=>{
   if(!ctx||!night||document.hidden||!w||!h)return;
   // Reading permission state cannot trigger a browser location prompt.
   const granted=permission?.state==="granted";
   const reference=homeSkyObserver(granted?"granted":"unknown",granted?recentQiblaLocation():null);
   drawnReference=referenceKey(reference);
   const label=reference.kind==="device"?"Illustrative sky · Nearby reference":"Illustrative sky · Fridley, MN reference";
   if(skyLabelRef.current&&skyLabelRef.current.textContent!==label)skyLabelRef.current.textContent=label;
   if(canvas.dataset.skyReference!==reference.kind)canvas.dataset.skyReference=reference.kind;
   const {yaw,tilt}=homeSkyReferencePose(active?window.scrollY:0,h||window.innerHeight,reference,skyEpoch);
   const points=projectHomeSky(HOME_SKY_VECTORS,yaw,tilt,w,h);
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
   ctx.strokeStyle="#a5bad6";ctx.globalAlpha=.105;ctx.lineWidth=.55;ctx.beginPath();
   // Never connect across the hidden hemisphere.
   for(const line of HOME_SKY_LINES)for(let i=1;i<line.length;i++){
    const a=points[line[i-1]],b=points[line[i]];
    if(a?.visible&&b?.visible){ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y)}
   }
   ctx.stroke();
   const t=active?performance.now()*.00085:0;ctx.fillStyle="#d6e6ff";
   for(let i=0;i<points.length;i++){
    const p=points[i];if(!p.visible||p.x<0||p.x>w||p.y<0||p.y>h)continue;
    ctx.globalAlpha=.22+.11*(i%5)/4+.055*Math.sin(t+i*2.399);
    ctx.beginPath();ctx.arc(p.x,p.y,i%11===0?1.15:.55+(i%3)*.12,0,Math.PI*2);ctx.fill();
   }
   ctx.globalAlpha=1;
  };
  // Static/reduced-motion skies must still discard an expired or forgotten
  // consented reference. Do not animate or redraw unchanged geometry.
  const refreshStaticReference=()=>{
   if(!night||active||document.hidden||permission?.state!=="granted")return;
   if(referenceKey(currentReference())!==drawnReference)drawSky();
  };
  const clearSkyPermission=()=>{
   ++permissionGeneration;
   permission?.removeEventListener("change",drawSky);
   permission=null;
  };
  const readSkyPermission=()=>{
   clearSkyPermission();
   const lease=permissionGeneration;
   if(!night||!visible||!navigator.permissions?.query)return;
   // Only check an existing grant. The backdrop NEVER calls geolocation.
   void navigator.permissions.query({name:"geolocation"}).then(status=>{
    if(lease!==permissionGeneration||!night||!visible||document.hidden)return;
    permission=status;status.addEventListener("change",drawSky);drawSky();
   }).catch(()=>{});
  };
  const depth=()=>{
   const p=active?pose():{near:0,middle:0,far:0};
   layer.style.setProperty("--hh-scroll-depth",p.near+"px");
   layer.style.setProperty("--hh-depth-middle",p.middle+"px");
   layer.style.setProperty("--hh-depth-far",p.far+"px");
  };
  const stopBend=()=>{
   if(bendFrame)cancelAnimationFrame(bendFrame);bendFrame=0;
   for(const {node,original} of paths)node.setAttribute("d",original);
  };
  const measure=()=>{
   w=Math.min(4096,Math.max(0,layer.clientWidth));h=Math.min(4096,Math.max(0,layer.clientHeight));
   dpr=Math.min(1.5,window.devicePixelRatio||1);
   const dw=Math.round(w*dpr),dh=Math.round(h*dpr);
   if(night&&dw>0&&dh>0&&(canvas.width!==dw||canvas.height!==dh)){canvas.width=dw;canvas.height=dh}
   depth();drawSky();
  };
  const sync=()=>{
   const nextNight=host.classList.contains("smhCinematicNight"),nextActive=enabled(),nextVisible=!document.hidden;
   if(initialized&&night===nextNight&&active===nextActive&&visible===nextVisible)return;
   if(!initialized||night!==nextNight)skyEpoch=Date.now();
   initialized=true;night=nextNight;active=nextActive;visible=nextVisible;
   if(night&&visible)readSkyPermission();else clearSkyPermission();
   layer.dataset.ambientPaused=active?"false":"true";
   if(skyTimer)window.clearInterval(skyTimer);skyTimer=0;
   if(!active){
    if(scrollFrame)cancelAnimationFrame(scrollFrame);scrollFrame=0;
    if(pulseFrame)cancelAnimationFrame(pulseFrame);pulseFrame=0;
    if(pulseTimer)window.clearTimeout(pulseTimer);pulseTimer=0;
    delete layer.dataset.heartbeat;stopBend();ripples.replaceChildren();
   }
   if(night){measure();if(visible)skyTimer=active?window.setInterval(drawSky,125):window.setInterval(refreshStaticReference,1000)}
   else{canvas.width=1;canvas.height=1;depth()}
  };
  const onScroll=()=>{
   if(scrollFrame||!active)return;
   scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;depth();drawSky()});
  };
  const onPointerDown=(event:PointerEvent)=>{
   if(!active||!event.isPrimary||(event.pointerType==="mouse"&&event.button!==0))return;
   const target=event.target;
   if(target instanceof Element&&target.closest("button,a,input,textarea,select,video,iframe,[role='button'],[contenteditable='true']"))return;
   // Transient children cannot evict React-owned helix, sky or depth orbs.
   const ripple=document.createElement("span");ripple.className="smhCinematicRipple";
   ripple.style.left=event.clientX+"px";ripple.style.top=event.clientY+"px";
   ripple.addEventListener("animationend",()=>ripple.remove(),{once:true});
   if(ripples.childElementCount>=4)ripples.firstElementChild?.remove();
   ripples.appendChild(ripple);
   if(pulseTimer)window.clearTimeout(pulseTimer);
   if(pulseFrame)cancelAnimationFrame(pulseFrame);
   delete layer.dataset.heartbeat;
   pulseFrame=requestAnimationFrame(()=>{
    pulseFrame=0;layer.dataset.heartbeat="true";
    pulseTimer=window.setTimeout(()=>{delete layer.dataset.heartbeat;pulseTimer=0;ripples.replaceChildren()},2400);
   });
   stopBend();
   const matrix=helix.getScreenCTM();if(!matrix)return;
   try{
    const p=helix.createSVGPoint();p.x=event.clientX;p.y=event.clientY;
    const local=p.matrixTransform(matrix.inverse()),start=performance.now();
    const bend=(now:number)=>{
     if(!active||now-start>=1100){stopBend();return}
     const e=homeWaveEnergy(now-start);
     for(const {node,original} of paths)node.setAttribute("d",deformHomeStrand(original,local.x,local.y,e));
     bendFrame=requestAnimationFrame(bend);
    };
    bendFrame=requestAnimationFrame(bend);
   }catch{stopBend()}
  };
  const observer=new MutationObserver(sync);observer.observe(host,{attributes:true,attributeFilter:["class"]});
  const resize=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;resize?.observe(layer);
  host.addEventListener("pointerdown",onPointerDown,{passive:true});
  window.addEventListener("scroll",onScroll,{passive:true});window.addEventListener("resize",measure,{passive:true});
  motion.addEventListener("change",sync);document.addEventListener("visibilitychange",sync);sync();
  return()=>{
   observer.disconnect();resize?.disconnect();
   host.removeEventListener("pointerdown",onPointerDown);window.removeEventListener("scroll",onScroll);window.removeEventListener("resize",measure);
   motion.removeEventListener("change",sync);document.removeEventListener("visibilitychange",sync);
   if(scrollFrame)cancelAnimationFrame(scrollFrame);if(pulseFrame)cancelAnimationFrame(pulseFrame);
   if(pulseTimer)window.clearTimeout(pulseTimer);if(skyTimer)window.clearInterval(skyTimer);
   clearSkyPermission();stopBend();delete layer.dataset.heartbeat;ripples.replaceChildren();
  };
 },[]);
 const strandA="M210 0 C590 90 590 210 210 300 S210 510 590 600 S590 810 210 900 S210 1110 590 1200";
 const strandB="M590 0 C210 90 210 210 590 300 S590 510 210 600 S210 810 590 900 S590 1110 210 1200";
 return <div ref={layerRef} className="smhCinematicBackdrop" aria-hidden="true">
  <canvas ref={skyRef} className="smhCinematicSky" width={1} height={1} data-sky-geometry="J2000" data-sky-reference="reference"/>
  <span ref={skyLabelRef} className="smhCinematicSkyReference">Illustrative sky · Fridley, MN reference</span>
  <svg ref={helixRef} className="smhCinematicForm smhFormHelix" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice" focusable="false">
   <path data-fluid-strand="" d={strandA}/>
   <path data-fluid-strand="" d={strandB}/>
   <path data-fluid-strand="" className="smhHelixRungs" d="M210 0 L590 0 M300 80 L500 80 M400 150 L400 150 M305 230 L495 230 M210 300 L590 300 M300 380 L500 380 M305 530 L495 530 M210 600 L590 600 M305 680 L495 680 M300 830 L500 830 M210 900 L590 900 M305 980 L495 980 M300 1130 L500 1130 M210 1200 L590 1200"/>
   <path data-fluid-strand="" className="smhHelixFilament" d={strandA}/>
   <path data-fluid-strand="" className="smhHelixFilament smhHelixFilamentReturn" d={strandB}/>
  </svg>
  <span className="smhCinematicDepthOrb smhDepthOrbNear" aria-hidden="true"/>
  <span className="smhCinematicDepthOrb smhDepthOrbMiddle" aria-hidden="true"/>
  <span className="smhCinematicDepthOrb smhDepthOrbFar" aria-hidden="true"/>
  <div ref={rippleRef} className="smhCinematicRipples" aria-hidden="true"/>
 </div>;
}
