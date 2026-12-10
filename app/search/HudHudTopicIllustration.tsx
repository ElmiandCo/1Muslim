import type {HudHudTopicArt} from "../lib/hudhud-topic-illustration.mjs";
import "./hudhud-topic-illustration.css";

/** A local educational diagram, explicitly not a sourced photograph. */
export default function HudHudTopicIllustration({art}:{art:HudHudTopicArt}){
 return <div className="hhTopicIllustration" data-topic-illustration={art.kind} role="img" aria-label={art.label+" — illustrative diagram"}>
  <svg viewBox="0 0 160 160" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
   {art.kind==="wifi"?<>
    <path d="M18 59a96 96 0 0 1 124 0M38 80a66 66 0 0 1 84 0M59 101a33 33 0 0 1 42 0"/>
    <circle cx="80" cy="121" r="6" fill="currentColor" stroke="none"/>
   </>:art.kind==="network"?<>
    <path d="M80 38v28m0 30v28M38 80h28m30 0h26"/>
    <circle cx="80" cy="80" r="18"/><circle cx="80" cy="25" r="12"/><circle cx="80" cy="135" r="12"/><circle cx="25" cy="80" r="12"/><circle cx="135" cy="80" r="12"/>
   </>:art.kind==="chip"?<>
    <rect x="40" y="40" width="80" height="80" rx="14"/><rect x="64" y="64" width="32" height="32" rx="5"/>
    <path d="M58 40V22m22 18V22m22 18V22M58 120v18m22-18v18m22-18v18M40 58H22m18 22H22m18 22H22m98-44h18m-18 22h18m-18 22h18"/>
   </>:art.kind==="orbit"?<>
    <circle cx="80" cy="80" r="32"/><ellipse cx="80" cy="80" rx="70" ry="25" transform="rotate(-35 80 80)"/><circle cx="130" cy="46" r="8" fill="currentColor" stroke="none"/>
   </>:<>
    <rect x="56" y="22" width="48" height="35" rx="8"/><path d="M80 57v24M30 110V81h100v29"/><rect x="12" y="110" width="36" height="28" rx="6"/><rect x="112" y="110" width="36" height="28" rx="6"/>
   </>}
  </svg>
  <strong>{art.label}</strong><small>Illustration · HudHud</small>
 </div>;
}
