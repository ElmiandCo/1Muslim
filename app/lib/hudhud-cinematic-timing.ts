/** Timing policy for the HudHud Home director. A visual fade is never an
 * audio clock, and a paused/stopped/failed narrator is not "completed".
 * These constants alter presentation UI only, not voice or media rights.
 */
export const HUDHUD_CINEMATIC_IMAGE_FADE_MS=1500;
export const HUDHUD_HOME_TOPIC_IMAGE_FADE_MS=200;
export const HUDHUD_CINEMATIC_TEXT_FADE_MS=1150;
export const HUDHUD_COMPLETED_STORY_HOLD_MS=6000;

/** A completed run must belong to the SAME answer object currently shown.
 * A manual slide selection, a pause or an error never synthesizes a finish.
 */
export function hudHudMayRestoreOriginal<T>({
 line,completedPresentation,preparing,speaking,storyboardPlaying,playbackPaused,resetFading
}:{
 line:T|null|undefined;
 completedPresentation:{line:T;at:number}|null|undefined;
 preparing:boolean;speaking:boolean;storyboardPlaying:boolean;
 playbackPaused:boolean;resetFading:boolean;
}):boolean{
 return Boolean(line&&completedPresentation&&completedPresentation.line===line&&
  Number.isFinite(completedPresentation.at)&&completedPresentation.at>0&&
  !preparing&&!speaking&&!storyboardPlaying&&!playbackPaused&&!resetFading);
}
