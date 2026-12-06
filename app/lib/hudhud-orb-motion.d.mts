export type HudHudOrbMode="user"|"hudhud"|"processing"|"idle";
export declare function hudHudOrbClamp(value:number):number;
export declare function hudHudOrbMotionScene(args?:{
 transcript?:string;userSpeaking?:boolean;transcriptAgeMs?:number;
 speaking?:boolean;soundLevel?:number;processing?:boolean;soundActive?:boolean;
}):{mode:HudHudOrbMode;user:number;hud:number;bird:number;processing:number};
export declare function hudHudOrbEase(current:number,target:number,deltaMs:number,attackMs?:number,releaseMs?:number):number;
