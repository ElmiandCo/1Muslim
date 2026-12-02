/** Presentation-only timing. This director never fabricates photos, triggers a
 * network search, starts audio, records a microphone, or modifies a response. */
export const HUDHUD_VISUAL_IDLE_MS=60_000;
export const HUDHUD_NIGHT_LIGHT_MS=3_000;
/** A deliberate mix of brisk storytelling and long, quiet holds. Every
 * transition is >= 1s and every beat is longer than a sentence glance. */
const BEATS_MS=[6_500,8_500,16_000,7_200,11_000,20_000] as const;
export function hudHudNextImageHoldMs(completedBeats:number):number{
 const index=Number.isSafeInteger(completedBeats)&&completedBeats>=0?completedBeats:0;
 return BEATS_MS[index%BEATS_MS.length];
}
export function hudHudNightCueAt(localHour:number):boolean{
 return Number.isInteger(localHour)&&(localHour>=19&&localHour<=23||localHour>=0&&localHour<6);
}
/** Rotation is paused for user-selected media, accessibility, or while a
 * movie/recitation owns the stage. At least two verified matches are needed. */
export function hudHudShouldRotateImages(args:{
 hasMultipleRelevantImages:boolean;playing:boolean;paused:boolean;
 browsing:boolean;pinned:boolean;expanded:boolean;modalOpen:boolean;
 videoActive:boolean;scriptureActive:boolean;pageHidden:boolean;reducedMotion:boolean;
}):boolean{
 return args.hasMultipleRelevantImages&&args.playing&&!args.paused&&
  !args.browsing&&!args.pinned&&!args.expanded&&!args.modalOpen&&
  !args.videoActive&&!args.scriptureActive&&!args.pageHidden&&!args.reducedMotion;
}
