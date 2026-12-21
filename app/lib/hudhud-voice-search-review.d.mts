export type HudHudSearchPreference={confirmations:number;declines:number};
export type HudHudSearchReview={kind:"pass"|"confirm"|"submit"|"clear";query:string;confirmed?:boolean;dismissPending?:boolean;learned?:boolean};
export declare function hudHudSearchPreferenceRead(storage:Storage|null|undefined,memberId:string|null|undefined):HudHudSearchPreference;
export declare function hudHudSearchPreferenceRecord(storage:Storage|null|undefined,memberId:string|null|undefined,choice:"confirm"|"decline"):HudHudSearchPreference;
export declare function hudHudVoiceSearchReview(raw:string,pendingQuery?:string,preference?:HudHudSearchPreference):HudHudSearchReview;
export declare function hudHudSearchReviewPrompt(query:string):string;
