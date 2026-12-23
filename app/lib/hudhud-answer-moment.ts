"use client";
import {hudHudPresentationTone,type HudHudTone} from "./hudhud-interaction-intelligence";
export type HudHudAward={awarded:number;xp_total:number};
export type HudHudAnswerMoment={tone?:HudHudTone;xpAward?:HudHudAward|null};
export const HUDHUD_REWARD_EVENT="1muslim:hudhud-reward";
export const HUDHUD_TONE_EVENT="1muslim:hudhud-tone";
/** Invoke only after a real server answer. Never synthesize an XP event locally. */
export function announceHudHudAnswerMoment(reply:HudHudAnswerMoment,question:string){
 if(typeof window==="undefined")return;
 const tone=reply.tone||hudHudPresentationTone(question);
 window.dispatchEvent(new CustomEvent(HUDHUD_TONE_EVENT,{detail:{tone}}));
 const xp=reply.xpAward;
 if(!xp||(xp.awarded!==5000&&xp.awarded!==10000)||!Number.isSafeInteger(xp.xp_total)||xp.xp_total<xp.awarded)return;
 const detail={xp_awarded:xp.awarded,xp_total:xp.xp_total,source:"hudhud"};
 window.dispatchEvent(new CustomEvent("1muslim:xp-awarded",{detail}));
 window.dispatchEvent(new CustomEvent(HUDHUD_REWARD_EVENT,{detail:{...detail,tone}}));
}
