import type {CSSProperties} from "react";
import type {HudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import "./hudhud-prophet-calligraphy.css";

/** Render shaped Arabic text locally: no human likeness or generated image. */
export default function HudHudProphetCalligraphy({prophet,speaking=false,voiceLevel=0}:{prophet:HudHudProphetVisual;speaking?:boolean;voiceLevel?:number}){
 const level=speaking?Math.max(0,Math.min(1,voiceLevel)):0;
 return <div className="hudhudProphetCalligraphy" role="img" data-speaking={speaking?"true":"false"}
  style={{"--prophet-glow":.72+level*.28,"--prophet-brightness":1+level*.28} as CSSProperties}
  aria-label={prophet.id==="Prophets"?"Names of the prophets in Arabic":`Prophet ${prophet.id}, peace be upon him, in Arabic calligraphy`}>
  <div className="hudhudProphetGlow" aria-hidden="true"/>
  <div className="hudhudProphetSparks" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i}/>)}</div>
  <span className="hudhudProphetKicker">أسماء الأنبياء</span>
  <span className="hudhudProphetName" lang="ar" dir="rtl" key={prophet.id}>{prophet.arabic}</span>
  <span className="hudhudProphetHonorific" lang="ar" dir="rtl">{prophet.honorific}</span>
 </div>;
}
