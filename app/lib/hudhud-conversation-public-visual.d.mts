export type HudHudPublicConversationStill=Readonly<{kind:"public-conversation-still";topicId:string;query:string}>;
export type HudHudConversationVisualEligibility={settled:boolean;replyKind:string;visualsAllowed:boolean;privateContext:boolean};
export type HudHudConversationStillPhoto={title:string;imageUrl:string;pageUrl:string;source:string;thumbnailUrl?:string};
export type HudHudConversationStillLease=Readonly<{generation:number;descriptor:HudHudPublicConversationStill;signal:AbortSignal}>;
export declare function hudHudPublicConversationVisual(raw:string,eligibility:HudHudConversationVisualEligibility):HudHudPublicConversationStill|null;
export declare function hudHudConversationStillMetadataMatches(descriptor:HudHudPublicConversationStill|null,photo:HudHudConversationStillPhoto):boolean;
export declare function createHudHudConversationStillLease():{
 begin(descriptor:HudHudPublicConversationStill|null):HudHudConversationStillLease|null;
 cancel():void;
 isCurrent(lease:HudHudConversationStillLease|null):boolean;
 claimDecoded(lease:HudHudConversationStillLease|null,photo:HudHudConversationStillPhoto,evidence:{sourceVerified:boolean;decoded:boolean}):boolean;
};
