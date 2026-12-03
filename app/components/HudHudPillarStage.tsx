"use client";
import type {HudHudPillarCard} from "../lib/hudhud-pillar-card";
import "./hudhud-pillar-stage.css";

/** A clearly labeled original educational TITLE CARD, not a counterfeit
 * source image. The existing sourced-photo stage takes precedence as soon
 * a caption-grounded photo has loaded. */
export default function HudHudPillarStage({card}:{card:HudHudPillarCard}){
 return <div className="hpsPillarStage" role="img"
  aria-label={card.context+": "+card.title+", "+card.subtitle+". Illustrated educational title card, not a source photograph."}>
  <div className="hpsPillarRing" aria-hidden="true"/>
  <div className="hpsPillarContents">
   <span className="hpsPillarKicker">{card.context}</span>
   <div className="hpsPillarHeading">
    <span className="hpsPillarNumber">{card.sequence}</span>
    <strong>{card.title}</strong>
    <span className="hpsPillarSubtitle">{card.subtitle}</span>
   </div>
   <span className="hpsPillarFootnote">HUDHUD · EDUCATIONAL TITLE CARD</span>
  </div>
 </div>;
}
