export type HudHudSmartSpeechPlan={
 kind:"search"|"chat"|"wait";
 topic:string;
 context:string;
 confidence:"high"|"low";
 autoSubmit:boolean;
 silenceMs:number;
};

export declare function hudHudSmartSpeechPlan(raw:string):HudHudSmartSpeechPlan;
