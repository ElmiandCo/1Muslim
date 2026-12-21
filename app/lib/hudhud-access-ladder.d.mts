export type HudHudAccessTier="guest"|"member"|"security"|"unlimited";
export type HudHudQuota={accessTier:HudHudAccessTier;allowance:number|null;remaining:number|null;limitReached:boolean};
export type HudHudLimitOffer={heading:string;message:string;href:string;cta:string};
export declare const HUDHUD_ACCESS_LIMITS:Readonly<Record<HudHudAccessTier,number|null>>;
export declare function hudHudAccessTier(signedIn:boolean,securityAccess:boolean,premium:boolean):HudHudAccessTier;
export declare function hudHudQuota(tier:HudHudAccessTier,turnsUsed:number):HudHudQuota;
export declare function hudHudLimitOffer(tier:HudHudAccessTier|null):HudHudLimitOffer|null;
export declare function verifiedHudHudQuota(payload:unknown):HudHudQuota|null;
