/** Native Search Home direction media, with no inferred destination bearing. */
export type HudHudDirectionMode = "qibla" | "compass" | null;
export function hudHudDirectionScene(question?:string,narration?:string):HudHudDirectionMode;

export declare const HUDHUD_COMPASS_CAPABILITY:string;
export declare function hudHudCompassFeatureReply(question?:string):string|null;

export function hudHudDirectionRequest(question?:string):HudHudDirectionMode;
export function hudHudDirectionBeat(narration?:string,activeChar?:number):{mode:Exclude<HudHudDirectionMode,null>;start:number;end:number}|null;
export declare const HUDHUD_DIRECTION_PREVIEW_MS:number;
