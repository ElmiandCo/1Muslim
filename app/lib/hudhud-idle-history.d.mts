export type HudHudIdleSession={id:string;seen:string[]};
export type HudHudIdleArtwork={assetId:string;idleType:"motion"|"still"};
export declare const HUDHUD_IDLE_HISTORY_KEY:string;
export declare const HUDHUD_IDLE_TAB_KEY:string;
export declare function readHudHudIdleHistory(input:unknown):HudHudIdleSession[];
export declare function beginHudHudIdleSession(records:unknown,id:string):HudHudIdleSession[];
export declare function recordHudHudIdleArtwork(records:unknown,id:string,asset:string):HudHudIdleSession[];
export declare function chooseHudHudIdleArtwork(items:HudHudIdleArtwork[],records:unknown,id:string,opts?:{current?:number;direction?:number;preferMotion?:boolean}):number;
