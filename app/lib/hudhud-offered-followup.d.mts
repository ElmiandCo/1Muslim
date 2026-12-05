export type HudHudPendingOffer={kind:"photos"|"explain";query:string;askedAt:number};
export type HudHudOfferedResolution={kind:"none"|"new-turn"}|{kind:"submit";query:string}|{kind:"decline";reply:string};
export declare const HUDHUD_FOLLOWUP_TTL_MS:number;
export declare function hudHudChoiceReply(raw:string):"yes"|"no"|null;
export declare function hudHudOfferedFollowup(userQuestion:string,assistantAnswer:string,publicPhotoSubject?:string,now?:number):HudHudPendingOffer|null;
export declare function hudHudResolveOfferedFollowup(pending:HudHudPendingOffer|null,utterance:string,now?:number):HudHudOfferedResolution;
