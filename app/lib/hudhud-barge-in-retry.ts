/** Foreground-only Web Speech restarts during a consented HudHud narration.
 * Mobile browsers may end a successful recognition session during a long answer.
 * Reattempts are paced, not endless tight loops, and never request new permission.
 * The caller must stop retries on pause, mute, background or end of narration.
 */
export const HUDHUD_BARGE_IN_RETRY_CAP_MS=3600;
export function hudHudBargeInMustStop(error:string):boolean{
 return ["not-allowed","service-not-allowed","audio-capture","language-not-supported"].includes(error);
}
export function hudHudBargeInRetryDelay(attempt:number,source:"end"|"error"):number{
 const n=Number.isFinite(attempt)?Math.max(1,Math.min(20,Math.trunc(attempt))):20;
 const base=source==="error"?1100:650;
 // Quick first recovery; capped exponential backoff prevents restart thrashing.
 return Math.min(HUDHUD_BARGE_IN_RETRY_CAP_MS,Math.round(base*Math.pow(1.45,n-1)));
}
