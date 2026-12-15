"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {magneticField} from "magvar";
import {bearingToKaaba,nearestDirection,wrapDirection} from "../lib/qibla-bearing";
import {rememberQiblaLocation,forgetQiblaLocation} from "../lib/qibla-session-location";
import {qiblaAngularError,qiblaMagneticCapture,qiblaDockScale} from "../lib/hudhud-entry-launch";

type Coordinates={latitude:number;longitude:number};
type CompassEvent=DeviceOrientationEvent&{webkitCompassHeading?:number;webkitCompassAccuracy?:number};
type PermissionConstructor=typeof DeviceOrientationEvent&{requestPermission?:(absolute?:boolean)=>Promise<"granted"|"denied">};

export function useEntryDirection(active:boolean){
 const [coords,setCoords]=useState<Coordinates|null>(null),[heading,setHeading]=useState<number|null>(null);
 const [status,setStatus]=useState<"idle"|"locating"|"denied"|"unavailable"|"ready">("idle");
 const [motion,setMotion]=useState(false);
 const [sensorReliable,setSensorReliable]=useState(false);
 const [aligned,setAligned]=useState(false);
 const sequence=useRef(0),mounted=useRef(false),busy=useRef(false),motionRequest=useRef(0);
 const locate=useCallback(()=>{
  if(!mounted.current||busy.current)return;
  if(!navigator.geolocation){setStatus("unavailable");return}
  const id=++sequence.current;busy.current=true;setStatus("locating");
  navigator.geolocation.getCurrentPosition(position=>{
   if(!mounted.current||sequence.current!==id)return;
   busy.current=false;
   const coords={latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy:position.coords.accuracy};
   rememberQiblaLocation(coords);setCoords(coords);setStatus("ready");
  },error=>{
   if(!mounted.current||sequence.current!==id)return;
   busy.current=false;if(error.code===1)forgetQiblaLocation();setStatus(error.code===1?"denied":"unavailable");
  },{enableHighAccuracy:false,timeout:12000,maximumAge:60000});
 },[]);
 useEffect(()=>{
  mounted.current=active;
  if(!active){setMotion(false);setHeading(null);setCoords(null);setStatus("idle");setSensorReliable(false);setAligned(false);return}
  // No automatic location lookup, even with previously granted permission.
  // Only the affirmative navigation action starts the location and motion APIs.
  return()=>{mounted.current=false;busy.current=false;++sequence.current;++motionRequest.current};
 },[active,locate]);
 const stop=()=>{
  ++sequence.current;++motionRequest.current;busy.current=false;
  setMotion(false);setHeading(null);setCoords(null);setStatus("idle");setSensorReliable(false);setAligned(false);
 };
 const enable=()=>{
  locate();
  const ctor=window.DeviceOrientationEvent as PermissionConstructor|undefined;
  if(!ctor||!window.isSecureContext)return;
  const id=++motionRequest.current;
  if(typeof ctor.requestPermission==="function"){
   void ctor.requestPermission(true).then(permission=>{
    if(mounted.current&&motionRequest.current===id)setMotion(permission==="granted");
   }).catch(()=>{});
  }else setMotion(true);
 };
 useEffect(()=>{
  if(!active||!motion)return;
  let last=0,smoothed:number|null=null;
  const read=(event:DeviceOrientationEvent)=>{
   if(document.hidden)return;
   const e=event as CompassEvent;
   const raw=typeof e.webkitCompassHeading==="number"&&Number.isFinite(e.webkitCompassHeading)&&e.webkitCompassHeading>=0
    &&!(typeof e.webkitCompassAccuracy==="number"&&e.webkitCompassAccuracy>45)?e.webkitCompassHeading:
    (e.absolute||e.type==="deviceorientationabsolute")&&typeof e.alpha==="number"&&Number.isFinite(e.alpha)?360-e.alpha:null;
   if(raw===null)return;
   const now=performance.now();if(now-last<65)return;last=now;
   const rotation=Number(screen.orientation?.angle??(window as Window&{orientation?:number}).orientation??0);
   const next=wrapDirection(raw-(Number.isFinite(rotation)?rotation:0));
   smoothed=smoothed===null?next:smoothed+(nearestDirection(smoothed,next)-smoothed)*.5;
   setHeading(smoothed);
   setSensorReliable(typeof e.webkitCompassHeading==="number"?typeof e.webkitCompassAccuracy==="number"&&e.webkitCompassAccuracy>=0&&e.webkitCompassAccuracy<=15:!!(e.absolute||e.type==="deviceorientationabsolute"));
  };
  window.addEventListener("deviceorientation",read,true);window.addEventListener("deviceorientationabsolute",read,true);
  const watchdog=window.setInterval(()=>{if(last&&performance.now()-last>4200){last=0;smoothed=null;setHeading(null)}},1000);
  const visibility=()=>{if(document.hidden){last=0;smoothed=null;setHeading(null)}};
  document.addEventListener("visibilitychange",visibility);
  return()=>{clearInterval(watchdog);window.removeEventListener("deviceorientation",read,true);window.removeEventListener("deviceorientationabsolute",read,true);document.removeEventListener("visibilitychange",visibility)};
 },[active,motion]);
 const bearing=coords?bearingToKaaba(coords.latitude,coords.longitude):null;
 const declination=useMemo(()=>{
  if(!coords)return null;
  const year=new Date().getUTCFullYear();if(year<2025||year>=2030)return null;
  try{const field=magneticField(coords.latitude,coords.longitude,0,new Date());return Number.isFinite(field.declination)&&field.h>=5000?field.declination:null}catch{return null}
 },[coords]);
 const live=heading!==null&&declination!==null;
 const north=live?-(heading!+declination!):0;
 const error=bearing===null?180:qiblaAngularError(bearing+north);
 const capturable=live&&sensorReliable&&bearing!==null;
 useEffect(()=>{setAligned(previous=>qiblaMagneticCapture(previous,capturable,error))},[capturable,error]);
 const previous=useRef(0),[angle,setAngle]=useState(0);
 useEffect(()=>{
  if(bearing===null)return;
  const next=nearestDirection(previous.current,bearing+north);
  previous.current=next;setAngle(next);
 },[bearing,north]);
 return {bearing,angle,north,live,status,enable,stop,aligned:capturable&&aligned,magnification:qiblaDockScale(capturable,error)};
}
const stars=[
 [18,78,1.4],[78,18,1.7],[154,-12,1],[252,8,1.5],[322,28,2.1],[390,82,1.4],
 [423,156,1.2],[385,232,1.6],[426,316,1],[331,388,2],[249,410,1.2],[98,390,1.4],
 [25,324,2.1],[-24,226,1.2],[62,167,1.1],[329,132,1.2],[95,286,1.1],[285,318,1.5]
];
const point=(angle:number,r:number)=>({x:200+Math.sin(angle*Math.PI/180)*r,y:200-Math.cos(angle*Math.PI/180)*r});
export function EntryCelestialDial({bearing,angle,north,captured=false,magnification=1}:{bearing:number|null;angle:number;north:number;captured?:boolean;magnification?:number}){
 const n=point(north,166);
 return <svg className="hhEntryCelestial" data-captured={captured} viewBox="0 0 400 400" fill="none" aria-hidden="true">
  <defs>
   <linearGradient id="hhCelestialArc" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#a3bdff" stopOpacity=".25"/><stop offset=".42" stopColor="#7966e4"/><stop offset="1" stopColor="#9aacef" stopOpacity=".3"/></linearGradient>
   <radialGradient id="hhCelestialGlow"><stop stopColor="#a69af9" stopOpacity=".035"/><stop offset="1" stopColor="#a69af9" stopOpacity="0"/></radialGradient>
   <filter id="hhCelestialStarGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  <circle cx="200" cy="200" r="219" fill="url(#hhCelestialGlow)"/>
  <g className="hhEntryStarfield">
   <path d="M18 78L78 18L154 -12M252 8L322 28L390 82L423 156M385 232L426 316L331 388L249 410M98 390L25 324L-24 226L18 78M62 167L95 286M329 132L285 318" stroke="currentColor" strokeWidth=".65" opacity=".26"/>
   {stars.map(([x,y,r],i)=><circle key={i} cx={x} cy={y} r={r} fill="currentColor" opacity={.35+(i%4)*.15}/>)}
  </g>
  <ellipse cx="200" cy="200" rx="215" ry="132" transform="rotate(-30 200 200)" stroke="url(#hhCelestialArc)" strokeWidth="1.15"/>
  <ellipse cx="200" cy="200" rx="216" ry="124" transform="rotate(32 200 200)" stroke="url(#hhCelestialArc)" strokeWidth=".85" opacity=".65"/>
  <g className="hhEntryAnalogTicks">
   {Array.from({length:72},(_,i)=>{
    const a=point(i*5,i%6===0?155:160),b=point(i*5,164);
    return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="currentColor" strokeWidth={i%6===0?1.8:.8} opacity={i%6===0?.55:.23}/>;
   })}
  </g>
  <circle cx="200" cy="200" r="173" stroke="url(#hhCelestialArc)" strokeWidth="1.2" strokeDasharray="68 5 4 9 2 11"/>
  {bearing!==null&&<>
   <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="middle" fontSize="10" fontWeight="650" fill="currentColor">N</text>
   <g className="hhEntryDirectionRay" style={{transform:"rotate("+angle+"deg)"}}>
    <path d="M200 154V39" stroke="#8775ed" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round"/>
    <path d="M200 137L194 148L200 145L206 148Z" fill="#7962df" stroke="#fff" strokeWidth=".6"/>
    <g className="hhEntryMagneticStar" style={{transform:"translateY("+(captured?182:0)+"px) scale("+(captured?2.15:magnification)+")"}}>
    <circle cx="200" cy="18" r="13" fill="#9d8cff" opacity=".6" filter="url(#hhCelestialStarGlow)"/>
    <path d="M200 0L204 13L218 18L204 22L200 36L196 22L182 18L196 13Z" fill="#b1a1fa" stroke="#e8e2ff" strokeWidth="1"/>
    <g transform={"translate(200 18) rotate("+(-angle)+")"}>
     <path d="M-7 -6L0 -10L7 -6V5L0 9L-7 5Z" fill="#20203b" stroke="#e5cc8c" strokeWidth=".9"/>
     <path d="M-7 -2L0 2L7 -2" stroke="#e5cc8c" strokeWidth="1.7"/>
    </g>
    </g>
   </g>
  </>}
 </svg>;
}
