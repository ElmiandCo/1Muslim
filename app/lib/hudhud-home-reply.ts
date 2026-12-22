import {photoIntroduction} from "./hudhud-continuity.ts";
import type {HudHudLine} from "../hudhud/HudHudFocusStage";
import {imageQueryFromHudHud} from "./hudhud-presentation.ts";
import {hudHudUnresolvedPhotoReference} from "./hudhud-live-photo-intent.mjs";
import {hudHudSimpleVisualCommand,hudHudCommunityPhotoSubject} from "./hudhud-public-scene-topics.ts";
import {hudHudProphetVisual} from "./hudhud-prophet-visual.ts";
import {hudHudSalahGuideContent,hudHudSalahGuideIntent} from "./hudhud-salah-guide.ts";

export const unavailablePhoto="I couldn't display a matching image.";
const mediaAdvice=/\b(?:commercial use|non[- ]commercial|royalty[- ]free|licen[cs](?:ing|ed?|es)|copyright|usage rights|permission to (?:use|reproduce)|(?:i (?:can|could|can also)|would you like me to) (?:also )?(?:generate|create|draw))\b/i;
const assumesPhoto=/\b(?:this|these|that|the (?:above|displayed|attached)|here(?:'s| is| are) (?:a |an |the |some )?(?:real )?)\s*(?:images?|photos?|pictures?|photographs?)\b|\b(?:as you can see|i(?:'m| am) (?:showing|displaying)|on (?:your|the) screen (?:is|are))\b/i;
const requestedRights=/\b(?:copyright|licen[cs]|commercial|rights|permission|generat|creat|draw|reus|republish|attribution)/i;

/** The Home client, not the text provider, knows when a picture is visible.
 * Source credits and the original server response are kept separately. */
export function homeReply(question:string,line:HudHudLine):HudHudLine{
 // The existing successful metered turn chooses this reviewed local curriculum,
 // not generic photos or generated religious instructions.
 if(line.role==="assistant"&&!line.profileAvatar&&hudHudSalahGuideIntent(question))return {role:"assistant",content:hudHudSalahGuideContent(),homeVisual:"answer",salahGuide:true};
 // Context retention alone does not identify a public image subject. Until
 // the canonical dispatch is integrated, fail closed on the shared Home lane:
 // no old image array, generic result card, or "here's an image" narration.
 if(hudHudUnresolvedPhotoReference(question)){
  const clarification=line.content.trim();
  const safeQuestion=/^(?:which|who|what|do you mean|did you mean|are you referring to|could you clarify)\b[^.!?\n]{0,180}\?$/i.test(clarification)&&
   !assumesPhoto.test(clarification)&&!mediaAdvice.test(clarification);
  return {role:line.role,homeVisual:"answer",content:safeQuestion?clarification:"Which person, character or subject did you mean? Tell me the name, and I can look for a matching image.",images:[],matches:[],presentation:{kind:"text"}};
 }
 if(line.profileAvatar||line.verses?.length||line.verifiedHadith||line.presentation?.kind==="verse"||
   line.presentation?.kind==="results"||hudHudProphetVisual(question))return line;
 const subject=imageQueryFromHudHud(question)||
   (line.presentation?.kind==="image"?line.presentation.query:"");
 const rights=requestedRights.test(question);
 if(subject&&!rights&&!/\b(?:explain|describe|compare|tell me|why|how|meaning|illustrations? and models)\b/i.test(question)
    &&!/^These are scientific illustrations/i.test(line.content)){
  const label=subject.trim().replace(/[.!?]+$/,"").slice(0,110);
  if(label)return {...line,homeVisual:"photo",content:hudHudSimpleVisualCommand(question)||hudHudCommunityPhotoSubject(label)?"Here you go.":photoIntroduction(label)};
 }
 // Keep ordinary explanations intact. A nonvisual answer (for example
 // "I can create a spreadsheet") should never become a photo error.
 const visualContext=Boolean(subject||line.images?.length||/\b(?:images?|pictures?|photos?|photographs?|swatch(?:es)?|colou?rs?)\b/i.test(question+" "+line.content));
 if(!visualContext)return line;
 const sentences=line.content.split(/(?<=[.!?])\s+|\n+/u);
 const cleaned=sentences.filter(part=>!assumesPhoto.test(part)&&(rights||!mediaAdvice.test(part)));
 const content=cleaned.length===sentences.length?line.content:cleaned.join(" ").trim();
 return {...line,homeVisual:"answer",content:content||unavailablePhoto};
}
export function photoFailure():HudHudLine{
 return {role:"assistant",homeVisual:"unavailable",content:unavailablePhoto};
}
