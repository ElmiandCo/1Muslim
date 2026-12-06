export type HudHudVisualAttachment=
 | {kind:"image";frames:string[]}
 | {kind:"video";frames:string[];durationSeconds:number};
export declare const HUDHUD_MAX_IMAGE_FRAME_CHARS:number;
export declare const HUDHUD_MAX_VISUAL_CHARS:number;
export declare const HUDHUD_MAX_VIDEO_FRAMES:number;
export declare function parseHudHudVisualAttachment(input:unknown):HudHudVisualAttachment|null;
export declare function hudHudVisionUserContent(message:string,media:HudHudVisualAttachment):
 Array<{type:"text";text:string}|{type:"image_url";image_url:{url:string;detail:"low"}}>;
