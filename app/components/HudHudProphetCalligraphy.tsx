import type {CSSProperties} from "react";
import type {HudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import "./hudhud-prophet-calligraphy.css";

/** Render shaped Arabic text locally: no human likeness or generated image. */
export default function HudHudProphetCalligraphy({prophet,speaking=false,voiceLevel=0}:{prophet:HudHudProphetVisual;speaking?:boolean;voiceLevel?:number}){
 const level=speaking?Math.max(0,Math.min(1,voiceLevel)):0;
 return <div className="hudhudProphetCalligraphy" role="img" data-speaking={speaking?"true":"false"}
  style={{"--prophet-glow":.72+level*.28,"--prophet-brightness":1+level*.28} as CSSProperties}
  aria-label={prophet.id==="Prophets"?"Names of the prophets in Arabic and English":`Prophet ${prophet.id}, peace be upon him, in Arabic and English`}>
  <div className="hudhudProphetGlow" aria-hidden="true"/>
  <div className="hudhudProphetSparks" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i}/>)}</div>
  <div className="hudhudProphetHeading" key={prophet.id}>
   <span className="hudhudProphetName" lang="ar" dir="rtl">{prophet.arabic}</span>
   <span className="hudhudProphetEnglish" lang="en" dir="ltr">{prophet.id}</span>
  </div>
  <span className="hudhudProphetHonorific" lang="ar" dir="rtl">{prophet.honorific}</span>
 </div>;
}
