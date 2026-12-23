export type HudHudEditorialToken={id:string;text:string;group:number;importance:number};
export type HudHudEditorialRow<T extends HudHudEditorialToken>={key:string;words:T[]};
export declare function hudHudEditorialRows<T extends HudHudEditorialToken>(tokens:T[],maxRows?:number):{page:number;rows:HudHudEditorialRow<T>[];pageCount:number};
export declare function hudHudEditorialTempo(addedWords:number,elapsedMs:number):"fast"|"medium"|"slow";
export declare function hudHudEditorialFadeMs(tempo:"fast"|"medium"|"slow"):number;
