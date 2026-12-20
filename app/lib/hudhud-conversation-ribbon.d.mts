export type HudHudConversationRole="user"|"thinking"|"answer"|"listening"|"idle";
export function hudHudConversationRole(input?:{transcript?:string;preparing?:boolean;listening?:boolean;response?:string}):HudHudConversationRole;
export function hudHudConversationLines(text?:string,wordsPerLine?:number):string[];
