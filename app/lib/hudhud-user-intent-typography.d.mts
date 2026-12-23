export type HudHudIntentWord={
 id:string;text:string;index:number;group:number;
 importance:number;holdMs:number;promote:boolean;emotion:string;
 weight:number;size:string;
};
export type HudHudIntentGroup={
 index:number;words:Array<{text:string;start:number;index:number}>;
 text:string;deleted:boolean;
};
export type HudHudIntentPlan={
 tokens:HudHudIntentWord[];
 groups:HudHudIntentGroup[];
 canceled:string[];signature:string;
};
export declare const HUDHUD_WORD_HOLDS_MS: readonly number[];
export declare function hudHudWordHoldMs(word:string,index?:number):number;
export declare function hudHudWordImportance(word:string):number;
export declare function hudHudWordEmotion(word:string):string;
export declare function hudHudVoiceIntentPlan(raw:string):HudHudIntentPlan;
export declare function hudHudKeywordFlightMs(distancePx:number):number;
export declare function hudHudVoiceApplySelectiveEdit(raw:string):string;
