export type HudHudSpokenLineSlot=Readonly<{text:string;spoken:boolean;index:number}>;
export type HudHudSpokenLine=Readonly<{key:string;index:number;ageMs:number;slots:HudHudSpokenLineSlot[];text:string;fullText:string}>;
export declare function hudHudMessengerSpokenLines(text:string,spokenChar:number,firstSeen:Map<string,number>,now:number,maximum?:number,lifetimeMs?:number):HudHudSpokenLine[];
