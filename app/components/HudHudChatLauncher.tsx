"use client";
import HudHudElasticOrbits from "./HudHudElasticOrbits";
import Link from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import ProfileAvatar from "./ProfileAvatar";
import ElmiLightLab from "./ElmiLightLab";
import HudHudChatWindow from "./HudHudChatWindow";
import type {HudHudMessage} from "./HudHudChatWindow";
import HudHudTranslate from "./HudHudTranslate";
import HudHudVoiceSpiral from "./HudHudVoiceSpiral";
import HudHudGuidance from "./HudHudGuidance";
import {ProfileActivityTracker} from "./ProfileAnalytics";
import {HUDHUD_UNLOCKED_URL,HUDHUD_UNLOCKED_MESSAGE,HUDHUD_UNLOCKED_CTA,isHudHudFreeLimitError} from "../lib/hudhud-limit-upgrade.mjs";
import {hudHudLimitOffer,verifiedHudHudQuota,type HudHudAccessTier} from "../lib/hudhud-access-ladder.mjs";

type Profile={display_name:string|null;gender:string|null;avatar_gender:string|null;avatar_package:string|null;avatar_config:Record<string,unknown>|null;profile_accent:string|null};
type Message=HudHudMessage;
const welcome:Message={id:0,role:"hudhud",text:"Assalamu alaikum! I'm HudHud. Ask me how to use 1Muslim, change your profile photo, find your Ashab, or share a verse."};
// The legacy draggable launcher (gold tail) is separate from Search Home's intelligent HudHud.
const LEGACY_ORB_HIDDEN_ROUTES=["/features/hudhud-ai","/quran-library","/quran-studio","/elm-tent/quran","/stories","/deepwatch","/deep-watch","/pulse","/messages","/messenger","/posts","/ummah","/community","/profile","/qibla","/newsletter","/newsletters","/1qibla"] as const;
export default function HudHudChatLauncher(){
 const route=usePathname();
 // The checkout is a dedicated transaction surface. Unmount the complete
 // floating avatar, its tail, popovers, guidance and motion effects here.
 if(route==="/membership"||route?.startsWith("/membership/"))return null;
 if(route==="/shop"||route?.startsWith("/shop/"))return null;
 if(route==="/drive"||route?.startsWith("/drive/"))return null;
 return <HudHudChatLauncherActive/>;
}
function HudHudChatLauncherActive(){
 const route=usePathname();
 const pathname=route==="/" ? "/search" : route;
 // Keep the source location when opening full-screen HudHud from ANY
 // in-app entry (including plain Links and navigation shortcuts). SPA
 // transitions do not update document.referrer, so store a same-origin path.
 useEffect(()=>{
  if(pathname==="/hudhud"||pathname.startsWith("/auth"))return;
  try{
   const origin=window.location.pathname+window.location.search;
   if(origin.startsWith("/")&&!origin.startsWith("//")&&!origin.startsWith("/hudhud"))
    sessionStorage.setItem("1muslim:hudhud:return",origin);
  }catch{}
 },[pathname]);
 if(pathname==="/create"||pathname.startsWith("/create/"))return <ProfileActivityTracker/>;
 if(/^\/(?:messages|notifications)(?:\/|$)/.test(pathname))return <ProfileActivityTracker/>;
 if(LEGACY_ORB_HIDDEN_ROUTES.some(root=>pathname===root||pathname.startsWith(root+"/")))return <ProfileActivityTracker/>;
 return <LegacyHudHudChatLauncher/>;
}
function LegacyHudHudChatLauncher(){
 const route=usePathname();
 const pathname=route==="/" ? "/search" : route;
 const router=useRouter();
 const isProfileOrb=pathname==="/profile";
 const isQiblaRoute=pathname==="/qibla"||pathname.startsWith("/qibla/");
 const [qiblaDock,setQiblaDock]=useState<{x:number;y:number;visible:boolean}|null>(null);
 useEffect(()=>{if(!isQiblaRoute){setQiblaDock(null);return}const sync=()=>{const nav=document.querySelector('[aria-label="1Qibla navigation"]') as HTMLElement|null;if(!nav){setQiblaDock({x:12,y:12,visible:false});return}const rect=nav.getBoundingClientRect();setQiblaDock({x:Math.round(rect.left+12),y:Math.round(rect.top+Math.max(4,(rect.height-58)/2)),visible:rect.bottom>0&&rect.top<innerHeight&&getComputedStyle(nav).visibility!=="hidden"})};sync();const observer=new MutationObserver(sync);observer.observe(document.body,{childList:true,subtree:true});addEventListener("scroll",sync,{passive:true});addEventListener("resize",sync);return()=>{observer.disconnect();removeEventListener("scroll",sync);removeEventListener("resize",sync)}},[isQiblaRoute]);
 const isQuranOrb=pathname.startsWith("/quran");
 const landingOrb=pathname==="/"||["/community","/profile","/streaming","/videos","/messages"].includes(pathname);
 const [orbSlot,setOrbSlot]=useState<"bottom"|"top">("bottom");
 const [profileDock,setProfileDock]=useState<{top:number;left:number;width:number}|null>(null);
 const isProfileEntrance=pathname==="/profile";
 const [profileSettled,setProfileSettled]=useState(false);
 useEffect(()=>{
  if(!isProfileEntrance){setProfileSettled(false);return;}
  setProfileSettled(false);
  // Preserve the existing enlarged profile entrance for two seconds, then dock left.
  const timer=window.setTimeout(()=>{
   setProfileDock(null);
   setDismissed(false);
   const target={x:16,y:Math.max(96,Math.round(window.innerHeight*.42))};
   setPosition(target);
   orbCoords.current=target;
   setProfileSettled(true);
  },2000);
  return()=>window.clearTimeout(timer);
 },[isProfileEntrance,pathname]);
 const [orbInMotion,setOrbInMotion]=useState(false);
 const [orbSpeaking,setOrbSpeaking]=useState(false);
 // Animate from existing speech output ONLY. Never request another microphone.
 useEffect(()=>{
 if(pathname==="/search"||pathname==="/hudhud")return;
  const update=()=>setOrbSpeaking(Boolean(window.speechSynthesis?.speaking));
  update();
  const clock=window.setInterval(update,300);
  return()=>window.clearInterval(clock);
 },[pathname]);
 const [magneticSignal,setMagneticSignal]=useState<{x:number;y:number;id:number}|null>(null);
 const signalSeq=useRef(0);
 const orbButtonRef=useRef<HTMLButtonElement|null>(null);
 const orbFrame=useRef<number|null>(null);
 const orbCoords=useRef<{x:number;y:number}|null>(null);
 const velocity=useRef({x:0,y:0});
 const lastPointer=useRef<{x:number;y:number;t:number}|null>(null);
 const cancelOrbMotion=()=>{if(orbFrame.current!==null){cancelAnimationFrame(orbFrame.current);orbFrame.current=null}setMagneticSignal(null)};
 const throwCount=useRef(0);
 const chirp=()=>{try{const AudioContextClass=window.AudioContext;const ctx=new AudioContextClass();const now=ctx.currentTime;for(let i=0;i<2;i++){const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type="sine";osc.frequency.setValueAtTime(i===0?950:1200,now+i*.075);osc.frequency.exponentialRampToValueAtTime(i===0?1450:1650,now+i*.075+.085);gain.gain.setValueAtTime(.0001,now+i*.075);gain.gain.exponentialRampToValueAtTime(.035,now+i*.075+.018);gain.gain.exponentialRampToValueAtTime(.0001,now+i*.075+.105);osc.connect(gain).connect(ctx.destination);osc.start(now+i*.075);osc.stop(now+i*.075+.11)}window.setTimeout(()=>void ctx.close(),450)}catch{}};
 const magneticPocket=(x:number,y:number)=>{const w=window.innerWidth,h=window.innerHeight,size=54,pad=16;const xs=[pad,Math.round((w-size)/2),Math.max(pad,w-size-pad)],ys=[pad,Math.round((h-size)/2),Math.max(pad,h-size-pad)];const pockets=[{x:xs[0],y:ys[0]},{x:xs[1],y:ys[0]},{x:xs[2],y:ys[0]},{x:xs[2],y:ys[1]},{x:xs[2],y:ys[2]},{x:xs[1],y:ys[2]},{x:xs[0],y:ys[2]},{x:xs[0],y:ys[1]}];return pockets.reduce((best,p)=>Math.hypot(p.x-x,p.y-y)<Math.hypot(best.x-x,best.y-y)?p:best,pockets[0])};
 const lastRelease=useRef<{x:number;y:number}|null>(null);
 const quranTapScoped=useRef(false);
 const animateOrb=(target:{x:number;y:number},momentum={x:0,y:0})=>{cancelOrbMotion();const button=orbButtonRef.current;if(!button){setPosition(target);return}const start=orbCoords.current??position;const signalId=++signalSeq.current;setMagneticSignal({x:target.x+27,y:target.y+27,id:signalId});let x=start.x,y=start.y,vx=momentum.x,vy=momentum.y,last=performance.now();setOrbInMotion(true);const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(reduced){setPosition(target);orbCoords.current=target;setOrbInMotion(false);setMagneticSignal(null);return}const frame=(now:number)=>{const dt=Math.min((now-last)/16.667,2);last=now;const spring=.055,damping=.82;vx=(vx+(target.x-x)*spring*dt)*Math.pow(damping,dt);vy=(vy+(target.y-y)*spring*dt)*Math.pow(damping,dt);x+=vx*dt;y+=vy*dt;button.style.left=x+"px";button.style.top=y+"px";orbCoords.current={x,y};if(document.querySelector(".elmi-layer-x.active"))window.dispatchEvent(new CustomEvent("1muslim:deep-watch-hudhud-move",{detail:{x:x+27,y:y+27}}));if(Math.abs(target.x-x)+Math.abs(target.y-y)+Math.abs(vx)+Math.abs(vy)<.75){button.style.left=target.x+"px";button.style.top=target.y+"px";orbCoords.current=target;setPosition(target);setOrbInMotion(false);setMagneticSignal(null);if(document.querySelector(".elmi-layer-x.active"))window.dispatchEvent(new Event("1muslim:deep-watch-hudhud-settled"));orbFrame.current=null;return}orbFrame.current=requestAnimationFrame(frame)};orbFrame.current=requestAnimationFrame(frame)};
 useEffect(()=>()=>cancelOrbMotion(),[]);
 const orbMotionTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const slotPosition=(slot:"bottom"|"top")=>slot==="bottom"?{x:Math.round((window.innerWidth-54)/2),y:Math.round(window.innerHeight-(window.matchMedia("(max-width: 800px)").matches?116:96))}:{x:window.matchMedia("(max-width: 800px)").matches?14:24,y:window.matchMedia("(max-width: 800px)").matches?18:22};
 const switchOrbSlot=(requested?:"bottom"|"top")=>{const next=requested??(orbSlot==="bottom"?"top":"bottom");setOrbSlot(next);animateOrb(slotPosition(next));setQuickOpen(false);try{localStorage.setItem("1muslim-hudhud-orb-slot",next)}catch{}};
 useEffect(()=>{if(!landingOrb)return;const sync=(event:Event)=>{const detail=(event as CustomEvent<{collapsed?:boolean}>).detail;if(typeof detail?.collapsed==="boolean")switchOrbSlot(detail.collapsed?"top":"bottom")};window.addEventListener("1muslim:hudhud-nav-state",sync);return()=>window.removeEventListener("1muslim:hudhud-nav-state",sync)},[landingOrb,orbSlot]);
 useEffect(()=>{const onDock=(event:Event)=>{const d=(event as CustomEvent<{active:boolean;top:number;left:number;width:number}>).detail;if(!d?.active){setProfileDock(null);return}if(pathname==="/profile"&&profileSettled)return;setProfileDock({top:d.top,left:d.left,width:d.width});setDismissed(false);try{sessionStorage.removeItem("1muslim-hudhud-offscreen")}catch{}const target={x:Math.round(d.left+d.width/2-54),y:Math.round(d.top+10)};requestAnimationFrame(()=>animateOrb(target))};window.addEventListener("1muslim:profile-hudhud-dock",onDock);return()=>window.removeEventListener("1muslim:profile-hudhud-dock",onDock)},[pathname,profileSettled]);
 const [lightEnabled,setLightEnabled]=useState(true);
 const [tourStep,setTourStep]=useState(-1);
 const holdTimer=useRef<ReturnType<typeof setTimeout>|null>(null),held=useRef(false),movedOnce=useRef(false);
 const endHold=()=>{if(holdTimer.current)clearTimeout(holdTimer.current);holdTimer.current=null};
 const openLanguage=()=>{setQuickOpen(false);router.push("/hudhud?settings=1")};

 const [sightOn,setSightOn]=useState(true);
 const [dayMode,setDayMode]=useState(false);
 const [widgetMotion,setWidgetMotion]=useState<"cinematic"|"balanced"|"minimal">("balanced");
 useEffect(()=>{try{const saved=localStorage.getItem("1muslim-widget-motion");if(saved==="cinematic"||saved==="balanced"||saved==="minimal")setWidgetMotion(saved)}catch{}},[]);
 const chooseWidgetMotion=(mode:"cinematic"|"balanced"|"minimal")=>{setWidgetMotion(mode);try{localStorage.setItem("1muslim-widget-motion",mode)}catch{}window.dispatchEvent(new CustomEvent("1muslim:widget-motion",{detail:{mode}}))};
 const homeMotion=pathname==="/";

 useEffect(()=>{try{setSightOn(localStorage.getItem("1muslim-hudhud-tactical-vision")!=="off");setDayMode(localStorage.getItem("1muslim-theme")==="light")}catch{}},[]);
 const toggleSight=()=>setSightOn(v=>{const next=!v;try{localStorage.setItem("1muslim-hudhud-tactical-vision",next?"on":"off")}catch{}window.dispatchEvent(new Event("1muslim:hudhud-vision-changed"));return next});
 const toggleDay=()=>setDayMode(v=>{const next=!v;document.documentElement.classList.toggle("light",next);try{localStorage.setItem("1muslim-theme",next?"light":"dark")}catch{}window.dispatchEvent(new Event("1muslim:theme-changed"));return next});


 const [quickOpen,setQuickOpen]=useState(false),[open,setOpen]=useState(false),[settingsOpen,setSettingsOpen]=useState(false),[uid,setUid]=useState<string|null>(null),[profile,setProfile]=useState<Profile|null>(null);
 const [orbAvatar,setOrbAvatar]=useState<string|null>(null);
 const [orbAvatarReady,setOrbAvatarReady]=useState(false);
 const [quranCanvasActive,setQuranCanvasActive]=useState(false);
 useEffect(()=>{const handler=(event:Event)=>{const active=(event as CustomEvent<{active:boolean}>).detail?.active===true;setQuranCanvasActive(active);document.documentElement.classList.toggle("hh-quran-flashlight-active",active)};window.addEventListener("1muslim:quran-workspace-focus",handler);return()=>{window.removeEventListener("1muslim:quran-workspace-focus",handler);document.documentElement.classList.remove("hh-quran-flashlight-active")}},[]);
 const showHudHud=isQuranOrb||quranCanvasActive;
 const avatarFor=(p:Profile|null)=>{
  if(!p)return null;
  const config=p.avatar_config||{};
  const selected=config.selectedAvatarUrl;
  const admin=config.adminAvatarUrl;
  const isHttps=(value:unknown):value is string=>typeof value==="string"&&value.startsWith("https://");
  const isLocalAvatar=(value:unknown):value is string=>typeof value==="string"&&value.startsWith("/assets/avatars/")&&!value.includes("..")&&!value.includes("?")&&!value.includes("#");
  if(isHttps(selected)||isLocalAvatar(selected))return selected;
  if(isHttps(admin))return admin;
  const gender=String(config.gender||p.avatar_gender||p.gender||"male").toLowerCase();
  return gender==="female"?"/assets/avatars/Default-women.png":"/assets/avatars/default-male.jpg";
 };
 useEffect(()=>{
  const src=avatarFor(profile);
  setOrbAvatarReady(false);
  if(!uid||!src){setOrbAvatar(null);return}
  let active=true;
  const img=new Image();
  img.onload=()=>{if(active){setOrbAvatar(src);setOrbAvatarReady(true)}};
  img.onerror=()=>{if(active){setOrbAvatar(null);setOrbAvatarReady(false)}};
  img.src=src;
  return()=>{active=false};
 },[uid,profile]);
 const [observation,setObservation]=useState("");
 const observations=pathname.startsWith("/ashab")?["أصحاب means companions. Your mutual followers form your circle.","Discover the Prophet's Companions on the As-Sahabah learning page."]:pathname.startsWith("/as-sahaba")?["الصحابة means the Companions of the Prophet ﷺ. Open a card to learn more.","Search by name and consult the linked hadith sources."]:pathname.startsWith("/streaming")?["Before going live, check your camera, microphone and title.","Make space for respectful conversations during live sessions."]:pathname.startsWith("/messages")?["Keep conversations respectful and check who can contact you.","Group conversations work best with a clear purpose."]:pathname.startsWith("/learn")?["One lesson at a time. Reflect on what you learn.","Check the source and grading of narrations you encounter."]:pathname.startsWith("/profile")?["Your profile helps other members recognize you.","A thoughtful bio can help others connect with you."]:["أصحاب means companions. Discover الصحابة on our learning page.","HudHud carried news to Prophet Sulayman. See Qur'an 27:20–28."];
 useEffect(()=>{let count=0;const show=()=>{if(document.visibilityState!=="visible"||open||quickOpen||tourStep>=0)return;setObservation(observations[count%observations.length]);count++;window.setTimeout(()=>setObservation(""),9500)};const timer=window.setInterval(show,90000);return()=>window.clearInterval(timer)},[open,quickOpen,tourStep,pathname]);
 const [farewell,setFarewell]=useState(false);
 useEffect(()=>{const onFarewell=()=>setFarewell(true);window.addEventListener("1muslim:farewell",onFarewell);try{if(sessionStorage.getItem("1muslim-hudhud-farewell")==="1"){sessionStorage.removeItem("1muslim-hudhud-farewell");setFarewell(true)}}catch{}return()=>window.removeEventListener("1muslim:farewell",onFarewell)},[]);
 useEffect(()=>{if(!farewell)return;const t=window.setTimeout(()=>setFarewell(false),6500);return()=>clearTimeout(t)},[farewell]);
 useEffect(()=>{const sync=()=>{try{setLightEnabled(localStorage.getItem("1muslim-elmi-light")!=="off")}catch{setLightEnabled(true)}};sync();window.addEventListener("1muslim-elmi-light-updated",sync);return()=>window.removeEventListener("1muslim-elmi-light-updated",sync)},[]);
 const [labOpen,setLabOpen]=useState(false),[admin,setAdmin]=useState(false);
 const [position,setPosition]=useState({x:20,y:170}),[orbReady,setOrbReady]=useState(false),[dismissed,setDismissed]=useState(false),[overDismiss,setOverDismiss]=useState(false),[poof,setPoof]=useState(false),[dragged,setDragged]=useState(false),[trail,setTrail]=useState<{id:number;x:number;y:number}[]>([]);
 useEffect(()=>{let saved:"bottom"|"top"="bottom";try{saved=localStorage.getItem("1muslim-hudhud-orb-slot")==="top"?"top":"bottom"}catch{}setOrbSlot(saved);setPosition(slotPosition(saved));try{throwCount.current=Number(sessionStorage.getItem("1muslim-hudhud-throw-count")||0);setDismissed(sessionStorage.getItem("1muslim-hudhud-offscreen")==="1"&&pathname!=="/profile")}catch{setDismissed(false)}const resize=()=>{if(!drag.current){let current:"bottom"|"top"="bottom";try{current=localStorage.getItem("1muslim-hudhud-orb-slot")==="top"?"top":"bottom"}catch{}setPosition(slotPosition(current))}};window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize)},[]);
 useEffect(()=>{if(pathname==="/profile"){setDismissed(false);try{sessionStorage.removeItem("1muslim-hudhud-offscreen")}catch{}}},[pathname]);
 useEffect(()=>{if(pathname!=="/")return;const onSlide=(e:Event)=>{const d=(e as CustomEvent<{page?:string;slide?:string;name?:string}>).detail;if([d?.page,d?.slide,d?.name].some(v=>typeof v==="string"&&/profile/i.test(v))){setDismissed(false);try{sessionStorage.removeItem("1muslim-hudhud-offscreen")}catch{}}};window.addEventListener("1muslim:workspace-slide",onSlide);return()=>window.removeEventListener("1muslim:workspace-slide",onSlide)},[pathname]);
 const [messages,setMessages]=useState<Message[]>([welcome]),[draft,setDraft]=useState(""),[pending,setPending]=useState<{url:string;name:string}|null>(null),[notice,setNotice]=useState("");
 const [hudhudSending,setHudhudSending]=useState(false),[hudhudRemaining,setHudhudRemaining]=useState<number|null>(null),[hudhudUnlocked,setHudhudUnlocked]=useState(false);
 const [accessTier,setAccessTier]=useState<HudHudAccessTier|null>(null);
 const offerFor=(tier:HudHudAccessTier|null)=>hudHudLimitOffer(tier)??{message:HUDHUD_UNLOCKED_MESSAGE,cta:HUDHUD_UNLOCKED_CTA,href:HUDHUD_UNLOCKED_URL};
 const applyQuota=(payload:unknown)=>{const quota=verifiedHudHudQuota(payload);if(quota){setAccessTier(quota.accessTier);setHudhudRemaining(quota.remaining);setHudhudUnlocked(quota.accessTier==="unlimited");}};
 useEffect(()=>{
   const onQuranCompanion=(event:Event)=>{
     const detail=(event as CustomEvent<{verse?:string;chapter?:string;word?:string}>).detail;
     const verse=String(detail?.verse||"");
     if(!/^([1-9]|[1-9][0-9]|1[01][0-4]):[1-9][0-9]{0,2}$/.test(verse))return;
     const chapter=String(detail?.chapter||"the Qur’an").slice(0,65);
     const word=String(detail?.word||"").slice(0,35);
     setQuickOpen(false);setDismissed(false);
     const question="Please guide me through Qur’an "+verse+" ("+chapter+"). "+
       (word?"I am looking at the Arabic word “"+word+"”. ":"")+
       "Explain its English meaning and historical or textual context using reliable Qur’an and tafsir sources; clearly distinguish translation from explanation and say if a source is unavailable.";
     router.push("/hudhud?q="+encodeURIComponent(question));
   };
   window.addEventListener("1muslim:hudhud-open-quran",onQuranCompanion);
   return()=>window.removeEventListener("1muslim:hudhud-open-quran",onQuranCompanion);
 },[]);

 useEffect(()=>{
   if(!open)return;
   let alive=true;
   fetch("/api/discover/ask",{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error("HudHud connection unavailable");return r.json();})
    .then(data=>{if(alive){setHudhudRemaining(typeof data.remaining==="number"?data.remaining:null);setHudhudUnlocked(data.unlocked===true);applyQuota(data);}})
    .catch(()=>{if(alive)setNotice("HudHud's live conversation may be temporarily unavailable.");});
   return()=>{alive=false};
 },[open]);
 const drag=useRef<{x:number;y:number;px:number;py:number}|null>(null),nextId=useRef(1);
 const chatGeneration=useRef(0),chatRequest=useRef<AbortController|null>(null);
 // Temporarily dock beside the Qur'an workspace; restore the exact pre-dock
 // screen coordinates rather than the default top/bottom slot.
 const quranDockOrigin=useRef<{x:number;y:number}|null>(null);
 const quranDocked=useRef(false);
 useEffect(()=>{
  const onFocus=(event:Event)=>{
   if(pathname!=="/")return;
   const active=(event as CustomEvent<{active:boolean}>).detail?.active===true;
   quranTapScoped.current=active;
   if(active&&!quranDocked.current){
    if(drag.current)return;
    const button=orbButtonRef.current;
    const rect=button?.getBoundingClientRect();
    quranDockOrigin.current=rect?{x:rect.left,y:rect.top}:(orbCoords.current?{...orbCoords.current}:{...position});
    quranDocked.current=true;
    const widget=document.querySelector<HTMLElement>('[data-workspace-page="1"] [data-widget="Qur’an"]');
    const bounds=widget?.getBoundingClientRect();
    const diameter=button?.offsetWidth||54;
    const article=widget?.querySelector<HTMLElement>('[class*="quranVerseArticle"]');
    const articleBounds=article?.getBoundingClientRect();
    const x=articleBounds?articleBounds.left+(articleBounds.width-diameter)/2:bounds?bounds.left+(bounds.width-diameter)/2:(window.innerWidth-diameter)/2;
    const y=articleBounds?articleBounds.bottom-diameter-16:bounds?bounds.bottom-diameter-85:window.innerHeight*.7;
    animateOrb({x:Math.round(x),y:Math.round(y)});
   }else if(!active&&quranDocked.current){
    quranDocked.current=false;
    const origin=quranDockOrigin.current;
    quranDockOrigin.current=null;
    if(origin)animateOrb(origin);
   }
  };
  window.addEventListener("1muslim:quran-workspace-focus",onFocus);
  return()=>{window.removeEventListener("1muslim:quran-workspace-focus",onFocus);if(quranDocked.current&&quranDockOrigin.current){cancelOrbMotion();setPosition(quranDockOrigin.current);orbCoords.current=quranDockOrigin.current;quranDocked.current=false;quranDockOrigin.current=null}};
 },[pathname]);

 useEffect(()=>{let live=true;const logo=new Image();logo.onload=()=>{if(live)setOrbReady(true)};logo.onerror=()=>{if(live)setOrbReady(true)};logo.src="/assets/hudhud-logo.PNG";if(logo.complete)setOrbReady(true);return()=>{live=false}},[]);
 const introPlayed=useRef(false);
 useEffect(()=>{
  if(!orbReady||introPlayed.current)return;
  const button=orbButtonRef.current;
  if(!button)return;
  introPlayed.current=true;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const rect=button.getBoundingClientRect();
  const fromX=window.innerWidth*.68-(rect.left+rect.width/2);
  const fromY=window.innerHeight*.53-(rect.top+rect.height/2);
  // Animate only the first reveal; keep existing floating, drag and docking animations.
  const flight=button.animate([
   {transform:`translate(${fromX}px,${fromY}px) scale(.72)`,opacity:0,offset:0},
   {transform:`translate(${fromX*.45}px,${fromY*.38}px) scale(.92)`,opacity:1,offset:.55},
   {transform:"translate(0px,0px) scale(1)",opacity:1,offset:1}
  ],{duration:1050,easing:"cubic-bezier(.18,.76,.18,1)",fill:"none"});
  return()=>flight.cancel();
 },[orbReady]);
 useEffect(()=>{const s=createClient();let active=true;const load=async()=>{const {data:{user}}=await s.auth.getUser();if(!active)return;setUid(user?.id||null);setAdmin((user?.email||"").toLowerCase()==="hudhudbyelmi@gmail.com");if(!user){setProfile(null);return}const {data}=await s.from("profiles").select("display_name,gender,avatar_gender,avatar_package,avatar_config,profile_accent").eq("id",user.id).maybeSingle();if(active)setProfile(data||null)};void load();const {data:sub}=s.auth.onAuthStateChange(()=>{void load()});return()=>{active=false;sub.subscription.unsubscribe()}},[]);


 const inDismiss=(x:number,y:number)=>Math.hypot(x+24-(window.innerWidth-54),y+24-(window.innerHeight-155))<57;
 const move=(e:React.PointerEvent<HTMLButtonElement>)=>{if(!drag.current)return;const d=drag.current;const dx=e.clientX-d.x,dy=e.clientY-d.y,dist=Math.hypot(dx,dy);if(dist>7){setDragged(true);cancelOrbMotion();setOrbInMotion(false);endHold()}if(dist<=7)return;const magneticRelease=dist<32?Math.pow((dist-7)/25,1.5):1;const x=Math.max(-32,Math.min(window.innerWidth-22,d.px+dx*magneticRelease)),y=Math.max(-32,Math.min(window.innerHeight-22,d.py+dy*magneticRelease));{const now=performance.now();const prev=lastPointer.current;if(prev){const elapsed=Math.max(8,now-prev.t);velocity.current={x:Math.max(-15,Math.min(15,(x-prev.x)*16.667/elapsed)),y:Math.max(-15,Math.min(15,(y-prev.y)*16.667/elapsed))}}lastPointer.current={x,y,t:now};lastRelease.current={x:e.clientX,y:e.clientY};orbCoords.current={x,y};setPosition({x,y});window.dispatchEvent(new CustomEvent("1muslim:deep-watch-hudhud-move",{detail:{x:x+24,y:y+24}}));setOverDismiss(document.querySelector(".elmi-layer-x.active")?false:inDismiss(x,y))}};
 const finishDrag=()=>{endHold();if(document.querySelector(".elmi-layer-x.active")){if(drag.current&&dragged){const p=orbCoords.current??position;animateOrb(magneticPocket(p.x,p.y));}drag.current=null;lastPointer.current=null;lastRelease.current=null;setOverDismiss(false);return;}if(drag.current&&dragged&&inDismiss(position.x,position.y)){setPoof(true);setDismissed(true);setObservation("");window.setTimeout(()=>setPoof(false),550)}if(drag.current&&dragged&&!inDismiss(position.x,position.y)){const projected={x:position.x+velocity.current.x*12,y:position.y+velocity.current.y*12};const thrown=projected.x < -35||projected.x > window.innerWidth-19||projected.y < -35||projected.y > window.innerHeight-19;if(thrown){throwCount.current+=1;try{sessionStorage.setItem("1muslim-hudhud-throw-count",String(throwCount.current))}catch{}if(throwCount.current>=2){setDismissed(true);try{sessionStorage.setItem("1muslim-hudhud-offscreen","1")}catch{}}else animateOrb(magneticPocket(position.x,position.y));}else animateOrb(magneticPocket(projected.x,projected.y),{x:velocity.current.x*.35,y:velocity.current.y*.35})}drag.current=null;lastPointer.current=null;lastRelease.current=null;setOverDismiss(false)};
 const answer=(question:string,hasImage:boolean)=>{
  const q=question.toLowerCase();
  if(/(photo|avatar|picture|profile image|profile pic)/.test(q))return {text:"Here's your current 1Muslim avatar! To change it: open Profile → tap ✦ Edit profile → choose the Avatar section, then save your changes. You can see the updated avatar on your profile.",avatar:true};
  if(/(settings|account|password)/.test(q))return {text:"Open Settings to manage your account preferences. For your avatar or profile photo, go to Profile → Edit profile instead.",avatar:false};
  if(/(ashab|friend|people|find user|search user)/.test(q))return {text:"Open Ashab to see your mutual followers, or Find People to search by name or @username. You can also send Qur'an verses through the verse-sharing button.",avatar:false};
  if(/(qur|verse|ayah|surah)/.test(q))return {text:"Open Elm Tent → Qur'an Studio. Choose a surah and verse, then use Chat with HudHud or Send Verse to Ashab. For interpretation, consult a reliable tafsir.",avatar:false};
  if(/(live|stream|camera)/.test(q))return {text:"Open Streaming → Go Live. Allow camera access, add a title, and check your microphone and camera before starting.",avatar:false};
  if(hasImage)return {text:"I can display the image you attached in this chat preview, but image recognition and uploads aren't connected yet. Tell me what you're trying to do and I'll guide you through 1Muslim.",avatar:false};
  return {text:"I can guide you around 1Muslim right now. Try asking: “How can I change my photo?”, “Where are my Ashab?”, or “How do I share a Qur'an verse?” For live AI-assisted search across 1Muslim, type what you are looking for.",avatar:false};
 };
 const send=async(e:React.FormEvent)=>{
  e.preventDefault();if((!draft.trim()&&!pending)||hudhudSending)return;
  const text=draft.trim(),image=pending?.url;
  const generation=chatGeneration.current;
  // The server re-verifies current access on every submission; a stale local
  // zero must not block a member who just signed in or paid.

  const history=messages.filter(m=>m.id!==0).slice(-6).map(m=>({role:m.role==="hudhud"?"assistant":"user",content:m.text}));
  setMessages(prev=>[...prev,{id:nextId.current++,role:"user",text,image}]);
  setDraft("");setPending(null);setHudhudSending(true);setNotice("");
  if(image){
    const reply=answer(text,true);
    setMessages(prev=>[...prev,{id:nextId.current++,role:"hudhud",...reply}]);
    setHudhudSending(false);return;
  }
  try{
    const controller=new AbortController();chatRequest.current=controller;
    const response=await fetch("/api/discover/ask",{method:"POST",headers:{"content-type":"application/json"},signal:controller.signal,
      body:JSON.stringify({query:text,message:text,history})});
    const data=await response.json();
    if(generation!==chatGeneration.current)return;
    if(response.ok||isHudHudFreeLimitError(data,response.status))applyQuota(data);
    const offer=offerFor(verifiedHudHudQuota(data)?.accessTier??accessTier);
    if(!response.ok){
      if(isHudHudFreeLimitError(data,response.status)){setMessages(prev=>[...prev,{id:nextId.current++,role:"hudhud",text:offer.message,links:[{title:offer.cta,href:offer.href},{title:"Continue free search",href:"/search"}]}]);return;}
      throw Error(data.error||"HudHud could not respond.");
    }
    if(typeof data.remaining==="number")setHudhudRemaining(data.remaining);
    if(data.unlocked)setHudhudUnlocked(true);
    const links=(Array.isArray(data.matches)?data.matches:[]).filter((m:{href?:string})=>typeof m.href==="string"&&m.href.startsWith("/")&&!m.href.startsWith("//")).slice(0,3)
      .map((m:{title:string;href:string})=>({title:m.title,href:m.href}));
    setMessages(prev=>[
     ...prev,{id:nextId.current++,role:"hudhud",text:String(data.reply||""),links},
     ...(data.limitReached===true&&data.unlocked!==true&&data.remaining===0?
      [{id:nextId.current++,role:"hudhud" as const,text:offer.message,
        links:[{title:offer.cta,href:offer.href}]}]:[])
    ]);
    window.dispatchEvent(new CustomEvent("1muslim:action-success"));
  }catch(error){if(generation===chatGeneration.current)setMessages(prev=>[...prev,{id:nextId.current++,role:"hudhud",text:error instanceof Error?error.message:"HudHud could not answer. Please retry."}]);}
  finally{if(generation===chatGeneration.current){setHudhudSending(false);chatRequest.current=null;}}
};
 const attach=(e:React.ChangeEvent<HTMLInputElement>)=>{const item=e.target.files?.[0];if(!item)return;if(!item.type.startsWith("image/")){setNotice("Choose an image file.");return}if(item.size>3_000_000){setNotice("Choose an image smaller than 3 MB.");return}const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==="string"){setPending({url:reader.result,name:item.name});setNotice("Image ready for local preview.")}};reader.readAsDataURL(item);e.target.value=""};
 if(pathname==="/search"||pathname==="/hudhud")return <><ProfileActivityTracker/><HudHudGuidance/></>;
 return <>
 <ProfileActivityTracker />
 <HudHudGuidance />
 {tourStep>=0&&<div className="hh-orb-tour" role="dialog" aria-modal="true" aria-label="HudHud button tutorial"><div className="hh-orb-tour-shade"/><div className="hh-orb-tour-card"><img src="/assets/hudhud-logo.PNG" alt="HudHud"/><small>HUDHUD · STEP {tourStep+1} OF 3</small><h2>{["Drag HudHud anywhere","Tap for three actions","Hold for language settings"][tourStep]}</h2><p>{["You just moved HudHud! Drag the circular button to any comfortable spot on your screen.","Tap HudHud to expand Chat, Voice On/Off, and Guidance. Tap again to collapse the three options. The voice control sits behind HudHud because it is his voice.","Press and hold HudHud for about one second to open his settings, including language and microphone controls. The voice orb lives inside those settings."][tourStep]}</p><div><button type="button" onClick={()=>{setTourStep(-1);try{localStorage.setItem("1muslim-hudhud-orb-tour-v1","done")}catch{}}}>Skip</button><button type="button" onClick={()=>{if(tourStep===2){setTourStep(-1);try{localStorage.setItem("1muslim-hudhud-orb-tour-v1","done")}catch{}}else setTourStep(t=>t+1)}}>{tourStep===2?"Got it ✓":"Next →"}</button></div></div></div>}
 {labOpen&&admin&&<ElmiLightLab onClose={()=>setLabOpen(false)}/>}
 <div className="hh-trail-layer" aria-hidden="true">{lightEnabled&&trail.map(p=><span key={p.id} className="hh-trail-mark" style={{left:p.x,top:p.y}}><i/></span>)}</div>
 {farewell&&<div className="hh-farewell" role="status"><span>HudHud</span><strong>See you next time! 💚</strong><small>Assalamu alaikum ✨</small><button type="button" aria-label="Dismiss farewell" onClick={()=>setFarewell(false)}>✕</button></div>}
 {observation&&!dismissed&&!open&&tourStep<0&&<div className="hh-orb-observation" style={{left:Math.max(8,Math.min(position.x-30,typeof window!=="undefined"?window.innerWidth-294:250)),top:Math.max(10,position.y-95)}} role="status"><span>{observation}</span><button type="button" aria-label="Dismiss HudHud message" onClick={()=>setObservation("")}>×</button></div>}
 {magneticSignal&&!dragged&&!dismissed&&<div key={magneticSignal.id} className="hh-magnetic-signal" aria-hidden="true" style={{left:magneticSignal.x,top:magneticSignal.y}}><i className="hh-magnetic-ring"/><i className="hh-magnetic-ring"/><i className="hh-magnetic-ring"/>{Array.from({length:9},(_,i)=><b key={i} className="hh-magnetic-particle" style={{"--a":(i*40)+"deg","--delay":(i%3)*.07+"s"} as React.CSSProperties}/>)}</div>}
 {profileDock&&!profileSettled&&<style>{`.hh-chat-orb.hh-orb-profile-hero{width:108px!important;height:108px!important;max-width:none!important;max-height:none!important;transition:width .45s ease,height .45s ease}`}</style>}
 {dragged&&!dismissed&&<div className={"hh-dismiss-target "+(overDismiss?"active":"")} aria-hidden="true">✕</div>}
 {poof&&<div className="hh-dismiss-poof" aria-hidden="true">✧ ✦ ✧</div>}
 {isProfileEntrance?null:dismissed?(pathname==="/messages"?null:<button type="button" className="hh-restore-tab" onClick={()=>{setDismissed(false);try{sessionStorage.removeItem("1muslim-hudhud-offscreen")}catch{}setPosition(magneticPocket(20,170));setDragged(false)}} aria-label="Restore HudHud">✦ HudHud</button>):
 <button ref={orbButtonRef} className={"hh-chat-orb hh-chat-orb-small hh-orb-route-nav "+((isProfileEntrance&&!profileSettled)||(!isProfileEntrance&&profileDock)?" hh-orb-profile-hero ":"")+(showHudHud?" hh-orb-quran-mode ":"")+(landingOrb?"hh-orb-landing ":"hh-orb-header ")+(overDismiss?"hh-over-dismiss":"")+(orbInMotion&&!dragged?" hh-orb-docking":"")+(dragged?" hh-orb-dragging":"")} style={{left:isQiblaRoute?(qiblaDock?.x??12):isProfileEntrance&&profileSettled?16:isProfileOrb?"calc(50% - 64px)":position.x,top:isQiblaRoute?(qiblaDock?.y??12):isProfileEntrance&&profileSettled?position.y:isProfileOrb?82:position.y,zIndex:2147483002,visibility:orbReady&&(!isQiblaRoute||qiblaDock?.visible)?"visible":"hidden",opacity:isQiblaRoute&&!qiblaDock?.visible?0:1,transition:isQiblaRoute?"left .7s cubic-bezier(.22,1,.36,1),top .7s cubic-bezier(.22,1,.36,1),opacity .25s ease":undefined}} aria-label={isQiblaRoute?"HudHud: back to previous Qibla page":"HudHud: tap to toggle navigation, hold for settings, drag to move"} aria-pressed={sightOn} onPointerDown={e=>{if(isQiblaRoute)return;held.current=false;endHold();velocity.current={x:0,y:0};lastPointer.current=null;holdTimer.current=setTimeout(()=>{if(!dragged){held.current=true;drag.current=null;openLanguage()}},950);drag.current={x:e.clientX,y:e.clientY,px:position.x,py:position.y};setDragged(false);e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={move} onPointerUp={finishDrag} onPointerCancel={finishDrag} onClick={()=>{if(isQiblaRoute){chirp();if(pathname==="/qibla/newsroom"&&document.querySelector('[aria-label="Return to both publications"]')?.getAttribute("aria-pressed")==="false"){window.dispatchEvent(new Event("1muslim:qibla-back"));return}if(window.history.length>1){router.back()}else{router.push("/qibla/newsroom")}return}if(document.querySelector(".elmi-layer-x.active")||document.querySelector(".oneMuslimCinemaDimmer.is-active")){if(!dragged&&!held.current){window.dispatchEvent(new Event("1muslim:deep-watch-exit"));router.push("/hudhud");return}}chirp();if(held.current){held.current=false;return}if(dragged){setDragged(false);return}if(quranTapScoped.current){window.dispatchEvent(new Event("1muslim:quran-next-verse"));setQuickOpen(false);return}setQuickOpen(false);setSettingsOpen(false);router.push("/hudhud")}}><span className={"hh-orb-living-core"+(orbSpeaking?" hh-orb-voice-active":"")} aria-hidden="true"/>
 <svg className="hh-orb-living-tail" viewBox="0 0 116 116" focusable="false" aria-hidden="true">
  <path d="M61 65 C75 66 69 80 83 85 S104 96 108 114" fill="none" stroke="#c3a65d" strokeWidth="4" strokeLinecap="round"/>
  <path d="M61 65 C71 66 70 76 78 82" fill="none" stroke="#ffffff8c" strokeWidth="1.2" strokeLinecap="round"/>
 </svg>
 <img className="hh-orb-logo" src="/assets/hudhud-logo.PNG" alt="" width={53} height={53} decoding="async"/>{orbAvatar&&<img className={"hh-orb-signed-avatar"+(orbAvatarReady?" hh-orb-signed-avatar-ready":"")} src={orbAvatar} alt="" aria-hidden="true" draggable={false}/>}<span className="hh-avatar-swipe" aria-hidden="true"/></button>}

 <style jsx global>{`
 html.hh-quran-flashlight-active [data-workspace-page="1"] [data-widget="Qur’an"] [class*="quranVerseArticle"]{isolation:isolate;position:relative}
 html.hh-quran-flashlight-active [data-workspace-page="1"] [data-widget="Qur’an"] [class*="quranVerseArticle"]::before{content:"";position:absolute;z-index:-1;left:50%;bottom:40px;width:min(75%,280px);height:120px;transform:translateX(-50%);pointer-events:none;border-radius:50%;background:radial-gradient(ellipse at center,color-mix(in srgb,var(--theme-primary,#a0baff) 42%,transparent),color-mix(in srgb,var(--theme-primary,#a0baff) 14%,transparent) 48%,transparent 75%);filter:blur(25px);opacity:.8;animation:hhQuranFlashlight 4s ease-in-out infinite;transition:opacity 1s ease}
 @keyframes hhQuranFlashlight{0%,100%{transform:translateX(-65%) scale(.9);opacity:.55}50%{transform:translateX(-35%) scale(1.15);opacity:.9}}
 @media(prefers-reduced-motion:reduce){html.hh-quran-flashlight-active [data-workspace-page="1"] [data-widget="Qur’an"] [class*="quranVerseArticle"]::before{animation:none}}
 `}</style>
 <style jsx>{`
 .hh-chat-orb.hh-orb-route-nav{overflow:visible!important;border:1.5px solid rgba(197,158,73,.89)!important;
  background:transparent!important;box-shadow:0 2px 19px rgba(36,76,61,.12),inset 0 0 5px #c4a05c57!important}
 .hh-chat-orb.hh-orb-route-nav .hh-orb-living-core{position:absolute;inset:4px;border-radius:50%;
  z-index:-1;pointer-events:none;background:radial-gradient(circle at 38% 32%,#edfff5a9,#8ad7b650 34%,#19755a4a 65%,#063d3635 85%);
  box-shadow:inset 0 0 11px #d8fff08c;animation:hhOrbGentleLife 5.2s ease-in-out infinite alternate}
 .hh-chat-orb.hh-orb-route-nav .hh-orb-living-core.hh-orb-voice-active{
  animation-duration:.75s;filter:brightness(1.18) saturate(1.12)}
 .hh-chat-orb.hh-orb-route-nav .hh-orb-living-tail{position:absolute;left:50%;top:50%;width:116px;height:116px;
  max-width:none;max-height:none;transform:translate(-50%,-50%);z-index:1;overflow:visible;pointer-events:none;
  filter:drop-shadow(0 1px 2px rgba(157,124,48,.2))}
 .hh-chat-orb.hh-orb-route-nav .hh-orb-logo{position:relative;z-index:2;animation:hhOrbQuietBounce 5.2s ease-in-out infinite alternate}
 @keyframes hhOrbGentleLife{from{transform:scale(.98) translateY(1px)}to{transform:scale(1.025) translateY(-2px)}}
 @keyframes hhOrbQuietBounce{from{translate:0 1px}to{translate:0 -2px}}
 @media(prefers-reduced-motion:reduce){.hh-chat-orb.hh-orb-route-nav .hh-orb-living-core,
  .hh-chat-orb.hh-orb-route-nav .hh-orb-logo{animation:none!important;translate:none!important}}
 .hh-chat-orb img.hh-orb-logo{transition:opacity 1s ease,transform 1s ease}.hh-chat-orb:has(.hh-orb-signed-avatar-ready):not(.hh-orb-quran-mode) img.hh-orb-logo{opacity:0;transform:scale(.2)}.hh-chat-orb.hh-orb-quran-mode img.hh-orb-logo{opacity:1;transform:scale(1)}.hh-chat-orb.hh-orb-quran-mode img.hh-orb-signed-avatar{opacity:0!important;transform:translate(-50%,-50%) scale(.2)!important}.hh-chat-orb.hh-orb-profile-hero{width:192px!important;height:192px!important;border-radius:50%;transition:width .8s cubic-bezier(.22,1,.36,1),height .8s cubic-bezier(.22,1,.36,1)}.hh-chat-orb.hh-orb-profile-hero img.hh-orb-logo,.hh-chat-orb.hh-orb-profile-hero img.hh-orb-signed-avatar{width:112px!important;height:112px!important;max-width:calc(100% - 10px);max-height:calc(100% - 10px)} .hh-chat-orb img.hh-orb-signed-avatar{position:absolute!important;inset:0!important;left:50%!important;top:50%!important;width:53px!important;height:53px!important;max-width:calc(100% - 6px);max-height:calc(100% - 6px);object-fit:cover!important;border-radius:50%;opacity:0;transform:translate(-50%,-50%) scale(.85);transition:opacity 1s ease,transform 1s cubic-bezier(.2,.8,.2,1);pointer-events:none;z-index:3}.hh-chat-orb img.hh-orb-signed-avatar-ready{opacity:1;transform:translate(-50%,-50%) scale(1)}.hh-orb-signed-avatar-ready{opacity:1;transform:scale(1)}@media(prefers-reduced-motion:reduce){.hh-orb-signed-avatar{transition:none}} `}</style>
 <HudHudElasticOrbits position={position} open={quickOpen&&!open&&landingOrb} onClose={()=>setQuickOpen(false)}/>
 {quickOpen&&!open&&!landingOrb&&<div className="hh-quick-menu" style={{left:Math.min(position.x+4,Math.max(8,typeof window!=="undefined"?window.innerWidth-240:200)),top:Math.max(10,Math.min(position.y-190,typeof window!=="undefined"?window.innerHeight-195:300))}} role="group" aria-label="HudHud quick actions">
 <button type="button" onClick={()=>{setQuickOpen(false);router.push("/hudhud")}}><span>✦</span><strong>Chat with HudHud</strong><small>Ask about 1Muslim</small></button>

 <button type="button" onClick={()=>{setQuickOpen(false);window.dispatchEvent(new Event("1muslim:hudhud-guidance"))}}><span>✧</span><strong>HudHud Guidance</strong><small>Light packets, Qur’an verse & guided destination</small></button>
 </div>}
 {false&&open&&<HudHudChatWindow
  messages={messages} draft={draft} onDraftChange={setDraft} onSubmit={e=>void send(e)}
  pending={pending} onAttach={attach} onRemoveAttachment={()=>setPending(null)}
  sending={hudhudSending} notice={notice} remaining={hudhudRemaining} unlocked={hudhudUnlocked}
  signedIn={Boolean(uid)} admin={admin} onOpenLab={()=>{setOpen(false);setLabOpen(true)}}
  onClose={()=>{setOpen(false);setSettingsOpen(false)}} onNewChat={()=>{chatGeneration.current++;chatRequest.current?.abort();chatRequest.current=null;setHudhudSending(false);setMessages([welcome]);setDraft("");setPending(null);setNotice("");nextId.current=1;}}
  settingsOpen={settingsOpen} onSettingsChange={setSettingsOpen}
  settings={<div className="hh-settings">
    <div className="hh-visual-settings" role="group" aria-label="HudHud sight and appearance">
     <button type="button" aria-pressed={sightOn} onClick={toggleSight}><span>◉</span><span><b>Sight · {sightOn?"ON":"OFF"}</b><small>Contextual page observations</small></span></button>
     <button type="button" aria-pressed={dayMode} onClick={toggleDay}><span>{dayMode?"☀":"☾"}</span><span><b>{dayMode?"Day":"Night"} mode</b><small>Site appearance</small></span></button>
    </div>
    {homeMotion&&<section className="hh-widget-motion-settings" aria-label="Home widget motion settings">
     <strong>Widget motion</strong><div role="group" aria-label="Motion intensity">{(["cinematic","balanced","minimal"] as const).map(mode=><button type="button" key={mode} aria-pressed={widgetMotion===mode} onClick={()=>chooseWidgetMotion(mode)}>{mode}</button>)}</div>
     <div className="hh-widget-motion-actions"><button type="button" onClick={()=>{setOpen(false);window.dispatchEvent(new Event("1muslim:widgets-arrange"))}}>Arrange widgets</button><button type="button" onClick={()=>{setOpen(false);window.dispatchEvent(new Event("1muslim:widgets-reset"))}}>Reset layout</button></div>
    </section>}
    <HudHudTranslate/><HudHudVoiceSpiral/>
    <button type="button" onClick={()=>{setOpen(false);window.dispatchEvent(new Event("1muslim:replay-intro"))}}>↻ Replay welcome experience</button>
   </div>}
 />}
 <style jsx>{`
.hh-farewell{position:fixed;z-index:9991;left:clamp(90px,14vw,200px);top:clamp(100px,25vh,220px);padding:15px 40px 15px 18px;border:1px solid #83e9ff;border-radius:18px;background:linear-gradient(130deg,#07182e,#142d3d);color:#fff;box-shadow:0 0 26px #62dfff77;display:grid;gap:5px;animation:hhOpen .5s ease-out;pointer-events:auto}.hh-farewell span{color:#a4eafc;font-size:11px;font-weight:900}.hh-farewell strong{font-size:15px}.hh-farewell small{color:#b7e9c6}.hh-farewell button{position:absolute;right:9px;top:8px;border:0;background:transparent;color:#fff;cursor:pointer}
 .hh-lab-launch{display:grid;gap:8px;place-items:center;width:100%;border:1px solid #ffe4a9;border-radius:18px;padding:19px;background:linear-gradient(120deg,#0a3e50,#14254c,#493a27);box-shadow:0 0 26px #5de6ff33;color:#fff;font-weight:900;letter-spacing:.07em;cursor:pointer}.hh-lab-launch small{font-size:11px;font-weight:500;letter-spacing:0;color:#e6d7b2}
 .hh-trail-layer{position:fixed;inset:0;z-index:9989;pointer-events:none;overflow:hidden}.hh-trail-mark{position:absolute;width:5px;height:95px;transform:translate(-50%,-50%);border-radius:100%;background:linear-gradient(to bottom,transparent,#6cf7ff,#f6e9a5,#6cf7ff,transparent);filter:drop-shadow(0 0 10px #5be8ff);animation:hhTrail 1.1s ease-out forwards}.hh-trail-mark i{position:absolute;top:50%;left:50%;width:12px;height:12px;border-radius:50%;background:#fff6ca;box-shadow:0 0 15px 7px #61e8ff88;transform:translate(-50%,-50%)}@keyframes hhTrail{0%{opacity:.9;scale:1}100%{opacity:0;scale:.3;transform:translate(-50%,-70%)}} .hh-chat-orb{position:fixed;z-index:9990;width:64px;height:64px;display:grid;place-items:center;border-radius:50%;border:1px solid #7ce6ff;background:radial-gradient(circle,#19416a,#061427);box-shadow:0 0 22px #43b9ff80;cursor:grab;touch-action:none;animation:hhFloat 3.5s ease-in-out infinite}.hh-chat-orb:active{cursor:grabbing}.hh-chat-orb.hh-orb-docking{transition:none!important;animation:none!important;will-change:left,top}.hh-chat-orb.hh-orb-dragging{transition:none!important;animation:none!important}@media(prefers-reduced-motion:reduce){.hh-chat-orb.hh-orb-docking{transition:none!important}}.hh-chat-orb img{width:53px;height:53px;object-fit:contain;position:relative;z-index:2}.hh-orb-glow{position:absolute;inset:-6px;border-radius:50%;border:1px solid #78e9ff66;animation:hhPulse 2.8s ease-in-out infinite}.hh-handle{position:absolute;left:53px;top:20px;background:#071c2c;border:1px solid #77cfff88;border-radius:0 10px 10px 0;padding:5px 11px;color:white;font-size:11px;font-weight:800;z-index:-1}
.hh-avatar-swipe{position:absolute;inset:4px;border-radius:50%;overflow:hidden;z-index:3;pointer-events:none;isolation:isolate}.hh-avatar-swipe::before{content:"";position:absolute;top:-25%;bottom:-25%;left:-55%;width:32%;background:linear-gradient(90deg,transparent,rgba(116,255,221,.25),rgba(255,255,255,.85),rgba(156,121,255,.35),transparent);filter:blur(3px);transform:skewX(-18deg) translateX(-120px);animation:hhAvatarSwipe 6s ease-in-out infinite}@keyframes hhAvatarSwipe{0%,8%{transform:skewX(-18deg) translateX(-120px);opacity:0}13%{opacity:1}27%{transform:skewX(-18deg) translateX(220px);opacity:0}100%{transform:skewX(-18deg) translateX(220px);opacity:0}}@media(prefers-reduced-motion:reduce){.hh-avatar-swipe{display:none}} .hh-orb-observation{position:fixed;z-index:9991;width:min(285px,calc(100vw - 22px));display:flex;align-items:flex-start;gap:8px;border:1px solid #78f5cf;border-radius:17px;background:rgba(7,42,31,.86);backdrop-filter:blur(12px);padding:11px;color:#e9fff4;box-shadow:0 0 24px #51e9b244;animation:hhOpen .35s ease-out}.hh-orb-observation span{font-size:12px;line-height:1.5}.hh-orb-observation button{margin-left:auto;background:none;border:0;color:#dcfff4;font-size:20px;cursor:pointer}
 .hh-orb-spin{position:absolute;inset:-8px;border-radius:49% 51% 53% 47%;border:2px solid transparent;border-top-color:#7af9d2;border-right-color:#6cdaff;pointer-events:none;animation:hhOrbOrbit 5s linear infinite}.hh-spin-two{inset:-13px;border-top-color:#c597ff;border-right-color:#81ffdb;animation-duration:7s;animation-direction:reverse}.hh-spin-three{inset:-19px;border-top-color:#55ffd2;border-right-color:#b6a1ff;animation-duration:9s}@keyframes hhOrbOrbit{to{transform:rotate(360deg)}}
 .hh-observation{position:fixed;z-index:9970;right:12px;bottom:calc(108px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:9px;width:min(325px,calc(100vw - 24px));padding:10px 12px;border:1px solid #77eec799;border-radius:18px;background:rgba(8,44,31,.82);backdrop-filter:blur(14px);color:#eafff5;box-shadow:0 8px 30px #0007;animation:hhOpen .35s ease-out}.hh-observation img{width:40px;height:40px;object-fit:contain;flex:none}.hh-observation span{font-size:12px;line-height:1.5}.hh-observation button{align-self:flex-start;border:0;background:transparent;color:#caffea;font-size:21px;cursor:pointer}
 .hh-visual-settings{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.hh-visual-settings button{display:flex;align-items:center;gap:9px;padding:12px;border-radius:16px;border:1px solid #8affd055;background:rgba(13,72,53,.26);backdrop-filter:blur(12px);color:#e8fff5;text-align:left;cursor:pointer;transition:background .2s,transform .2s}.hh-visual-settings button:active{transform:scale(.97)}.hh-visual-settings button[aria-pressed="true"]{border-color:#8fffd0;background:rgba(35,116,82,.32)}.hh-visual-settings button>span:first-child{font-size:22px;color:#a4ffe0}.hh-visual-settings b{display:block;font-size:13px}.hh-visual-settings small{display:block;font-size:10px;opacity:.8;margin-top:3px}@media(max-width:370px){.hh-visual-settings{grid-template-columns:1fr}}
 .hh-orb-tour{position:fixed;inset:0;z-index:10090;display:grid;place-items:center;padding:20px;color:#fff}.hh-orb-tour-shade{position:absolute;inset:0;background:#030a17ba;backdrop-filter:blur(5px)}.hh-orb-tour-card{position:relative;width:min(420px,95vw);padding:25px;text-align:center;border:1px solid #80eaff;border-radius:25px;background:linear-gradient(135deg,#0b293c,#23183d);box-shadow:0 0 60px #6bcdff55;animation:hhOpen .35s ease-out}.hh-orb-tour-card img{width:72px;height:72px;object-fit:contain}.hh-orb-tour-card small{display:block;color:#9cefe4;letter-spacing:.14em;margin:8px}.hh-orb-tour-card h2{font-size:24px;margin:14px 0}.hh-orb-tour-card p{color:#d6e9f5;line-height:1.65}.hh-orb-tour-card>div{display:flex;gap:12px;justify-content:center;margin-top:22px}.hh-orb-tour-card button{padding:12px 19px;border:1px solid #86dff4;border-radius:12px;background:#1b3e5b;color:white;cursor:pointer}.hh-orb-tour-card button:last-child{background:#117b94;font-weight:800}
 .hh-fullscreen{position:fixed;inset:0;z-index:9995;display:flex;flex-direction:column;background:radial-gradient(ellipse at 60% 0%,#19345c 0%,#050912 60%);color:#fff;animation:hhOpen .3s ease-out}.hh-top{display:flex;align-items:center;gap:12px;padding:calc(12px + env(safe-area-inset-top)) max(18px,calc((100vw - 960px)/2)) 14px;border-bottom:1px solid #8acfff44;background:#040b15c9;backdrop-filter:blur(16px)}.hh-top img{width:43px;height:43px;object-fit:contain}.hh-top div{display:grid;gap:4px;flex:1}.hh-top strong{font-size:16px}.hh-top small{color:#a9d7e7;font-size:11px}.hh-top button{width:44px;height:44px;border:1px solid #ffffff55;border-radius:14px;background:#ffffff15;color:#fff;font-size:21px;cursor:pointer}.hh-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}.hh-thread{width:min(100%,850px);margin:auto;display:flex;flex-direction:column;gap:22px;padding:32px 18px 45px}.hh-row{display:flex;justify-content:center;animation:hhOpen .35s ease-out}.hh-bubble{width:min(100%,680px);padding:20px 24px;border-radius:22px;line-height:1.75;white-space:pre-wrap;box-shadow:0 10px 35px #0004}.hh-row.user .hh-bubble{background:#ffffff0f;border:1px solid #ffffff36;text-align:center}.hh-row.hudhud .hh-bubble{background:linear-gradient(130deg,#113955a6,#1932529c);border:1px solid #70d6ff66;backdrop-filter:blur(18px)}.hh-bubble small{color:#a2f1dd;font-weight:900;letter-spacing:.12em}.hh-bubble p{margin:9px 0;font-size:clamp(15px,2.8vw,18px)}.hh-attached{display:block;max-width:100%;max-height:300px;object-fit:contain;margin:12px auto;border-radius:15px}.hh-avatar-card{display:flex;align-items:center;gap:15px;margin-top:15px;border:1px solid #ffffff33;background:#ffffff10;border-radius:16px;padding:12px}.hh-avatar-card span{line-height:1.6}.hh-avatar-card a,.hh-bubble a{color:#8eead7}.hh-compose{border-top:1px solid #8acfff44;background:#050d18ee;padding:12px 16px calc(16px + env(safe-area-inset-bottom))}.hh-compose-inner{max-width:850px;margin:auto;display:grid;gap:9px}.hh-input-row{display:flex;gap:10px;align-items:center}.hh-input-row>button{border:1px solid #81d9f977;border-radius:14px;padding:12px;background:#1b3d57;color:#fff;cursor:pointer}.hh-input-row input{flex:1;min-width:0;padding:15px;border:1px solid #ffffff55;border-radius:14px;background:#101f31;color:#fff;font:inherit}.hh-input-row .hh-send{background:#087d87;font-weight:800}.hh-input-row button:disabled{opacity:.5}.hh-compose-inner>small{color:#a6c4d6;font-size:10px}.hh-preview{display:flex;align-items:center;gap:10px;font-size:12px}.hh-preview img{width:50px;height:50px;object-fit:cover;border-radius:9px}.hh-preview span{flex:1;overflow:hidden;text-overflow:ellipsis}.hh-preview button{border:0;background:none;color:#91e8dc;cursor:pointer}@keyframes hhFloat{50%{transform:translateY(-7px)}}@keyframes hhPulse{50%{box-shadow:0 0 20px #6be4ff99;transform:scale(1.09)}}@keyframes hhOpen{from{opacity:0;transform:translateY(16px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}@media(prefers-reduced-motion:reduce){.hh-chat-orb,.hh-orb-glow,.hh-fullscreen,.hh-row{animation:none}}@media(max-width:550px){.hh-thread{padding:18px 12px 25px;gap:14px}.hh-bubble{padding:15px}.hh-input-row{gap:6px}.hh-input-row input{padding:12px;font-size:14px}.hh-input-row .hh-send{padding:12px 10px}}
 .hh-magnetic-signal{position:fixed;z-index:2147483001;pointer-events:none;width:0;height:0;filter:drop-shadow(0 0 5px rgba(142,234,218,.25))}.hh-magnetic-ring{position:absolute;left:0;top:0;width:150px;height:150px;margin:-75px;border:1px solid rgba(130,231,211,.35);border-radius:50%;box-shadow:0 0 12px rgba(134,225,206,.13);animation:hhMagneticConverge .72s cubic-bezier(.19,.65,.23,1) both}.hh-magnetic-ring:nth-child(2){animation-delay:.09s;border-color:rgba(244,220,160,.25)}.hh-magnetic-ring:nth-child(3){animation-delay:.18s;border-color:rgba(138,205,255,.22)}.hh-magnetic-particle{position:absolute;left:-2px;top:-2px;width:4px;height:4px;border-radius:50%;background:rgba(215,249,236,.8);box-shadow:0 0 7px rgba(168,241,223,.6);transform:rotate(var(--a)) translateX(80px);animation:hhMagneticDust .7s cubic-bezier(.23,.7,.2,1) var(--delay) both}@keyframes hhMagneticConverge{0%{transform:scale(1.1);opacity:0}22%{opacity:.48}75%{opacity:.3}100%{transform:scale(.14);opacity:0}}@keyframes hhMagneticDust{0%{transform:rotate(var(--a)) translateX(86px) scale(.6);opacity:0}20%{opacity:.65}85%{opacity:.42}100%{transform:rotate(var(--a)) translateX(8px) scale(.1);opacity:0}}@media(prefers-reduced-motion:reduce){.hh-magnetic-signal{display:none}}
 .hh-widget-motion-settings{display:grid;gap:10px;padding:14px;margin:12px 0;border:1px solid #d9c38955;border-radius:20px;background:linear-gradient(135deg,#103d33d9,#102a28c9);color:#f4f4df;backdrop-filter:blur(18px)}.hh-widget-motion-settings>small{color:#b5cbbb}.hh-widget-motion-settings>div[role=group]{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.hh-widget-motion-settings button{min-width:0;padding:10px 6px;border-radius:12px;border:1px solid #b4c3a755;background:#ffffff0b;color:#f5f2db;cursor:pointer}.hh-widget-motion-settings button[aria-pressed=true]{border-color:#f0d58f;box-shadow:0 0 15px #c9ac5a33;background:#29624a}.hh-widget-motion-settings button small{display:block;font-size:10px;line-height:1.4;color:#bfd4c5}.hh-widget-motion-actions{display:flex;flex-wrap:wrap;gap:6px}.hh-widget-motion-actions button{flex:1;min-width:105px}@media(max-width:420px){.hh-widget-motion-settings>div[role=group]{grid-template-columns:1fr}} `}</style></>
}
