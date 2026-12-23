/** Deterministic, text-only idle guidance for HudHud's existing speech card.
 * No mic state changes, TTS, network access, storage or visual-stage changes.
 */
export type HudHudQuietNudge="none"|"tap"|"already-listening"|"tap-guide"|"listening-guide";
export const HUDHUD_QUIET_TAP_AT_MS=4500;
export const HUDHUD_QUIET_TAP_END_MS=6000;
export const HUDHUD_QUIET_GUIDE_AT_MS=8000;

/** Snapshot the mic only when a due timer fires. Mic handoff/restarts do
 * NOT clear or restart the silence clock, preventing idle-caption blinking.
 */
export function hudHudQuietNudgeAt(elapsedMs:number,micListening:boolean):HudHudQuietNudge{
 if(!Number.isFinite(elapsedMs)||elapsedMs<HUDHUD_QUIET_TAP_AT_MS)return "none";
 if(elapsedMs<HUDHUD_QUIET_TAP_END_MS)return micListening?"already-listening":"tap";
 if(elapsedMs<HUDHUD_QUIET_GUIDE_AT_MS)return "none";
 return micListening?"listening-guide":"tap-guide";
}
export function hudHudQuietNudgeText(mode:HudHudQuietNudge):string{
 switch(mode){
  case "tap":return "Tap to Speak";
  case "already-listening":return "I’m listening";
  case "tap-guide":return "Tap this area to start talking with HudHud.";
  case "listening-guide":return "I’m listening. Go ahead and talk with HudHud whenever you’re ready.";
  default:return "";
 }
}
