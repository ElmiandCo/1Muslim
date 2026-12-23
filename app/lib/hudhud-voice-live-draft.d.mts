/** Declares the pure existing Web Speech adapter; no new audio streams. */
export type HudHudSettledVoicePlan={
 kind:string;
 topic:string;
 context:string;
 confidence:string;
 autoSubmit:boolean;
 silenceMs:number;
};
export declare function hudHudVoiceLiveDraft(raw:string):string;
export declare function hudHudVoiceMergeRestart(previous:string,next:string):string;
export declare function hudHudVoiceSettledPlan(raw:string):HudHudSettledVoicePlan;

/** Settled conversational requests that should not launch a presentation. */
export declare function hudHudDirectConversation(raw:string):boolean;
