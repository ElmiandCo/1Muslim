export type HudHudQuickReactionBeat={emoji:string;label:string;at:number};
export function hudHudQuickReactionBeats(question?:string,reply?:string):HudHudQuickReactionBeat[];
export function hudHudQuickReactionIndex(beats?:readonly HudHudQuickReactionBeat[],spokenChar?:number):number;
