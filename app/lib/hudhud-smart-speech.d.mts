export type HudHudSmartSpeechPlan={
 kind:"search"|"chat"|"wait";
 topic:string;
 context:string;
 confidence:"high"|"low";
 autoSubmit:boolean;
 silenceMs:number;
};

export declare function hudHudSmartSpeechPlan(raw:string):HudHudSmartSpeechPlan;
/** Normalizes an explicit same-breath voice topic correction without retaining old subjects. */
export declare function hudHudLatestVoiceIntent(raw:string):string;
/** Identifies complete, low-risk social remarks; not a transcript submission. */
export declare function hudHudBriefSocialTurn(raw:string):boolean;
