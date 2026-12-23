export type HudHudShelfMode="hidden"|"half"|"full";
export declare const HUDHUD_SHELF_SWIPE_THRESHOLD:number;
export declare function hudHudSpeechShelfNext(current:HudHudShelfMode,deltaY:number,threshold?:number):HudHudShelfMode;
export declare function hudHudSpeechShelfHeight(startHeight:number,deltaY:number,parentHeight:number):number;

export declare function hudHudSpeechShelfRelease(current:HudHudShelfMode,dx:number,dy:number,velocityY?:number):HudHudShelfMode;
