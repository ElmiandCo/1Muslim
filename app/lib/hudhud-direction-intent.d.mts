/** Native Search Home direction media, with no inferred destination bearing. */
export type HudHudDirectionMode = "qibla" | "compass" | null;
export function hudHudDirectionScene(question?:string,narration?:string):HudHudDirectionMode;

export declare const HUDHUD_COMPASS_CAPABILITY:string;
export declare function hudHudCompassFeatureReply(question?:string):string|null;
