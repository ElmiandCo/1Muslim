export type HudHudPlanCard={readonly id:"free"|"security"|"unlocked"|"pro";readonly title:string;readonly price:string;readonly period:string;readonly badge:string;readonly description:string;readonly features:readonly string[];readonly href:string;readonly cta:string};
export const HUDHUD_LIMIT_PLAN_CARDS:readonly HudHudPlanCard[];
export function hudHudLimitPlanChoices(tier:"guest"|"member"|"security"|"unlimited"|null|undefined):readonly HudHudPlanCard[];
export function hudHudLimitSpokenOffer(tier:"guest"|"member"|"security"|"unlimited"|null|undefined):string;
export function hudHudLimitNextPlan(index:number,change:number,count:number):number;
