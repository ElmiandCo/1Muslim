/** Draft 1Muslim entertainment access contract.
 * This is a UI-only PREVIEW. Never use browser timers or this URL parameter
 * as payment validation, server entitlements or a security checkpoint.
 */
export const BASIC_WATCH_SECONDS=30*60;
export const HUDHUD_FREE_PRESENTATIONS=100;
export const HUDHUD_REMAINING_NUDGES=[15,5,1] as const;
export type PreviewTier="basic"|"unlocked";
const PREVIEW_HOST=/(?:^localhost$|^127\.0\.0\.1$|\.vercel\.app$)/i;
export function canRunDeepWatchAccessPreview(hostname:string,query:string):boolean{
 return PREVIEW_HOST.test(hostname)&&new URLSearchParams(query).get("accessPreview")==="1";
}
export function deepWatchPreviewTier(query:string):PreviewTier{
 return new URLSearchParams(query).get("tier")==="unlocked"?"unlocked":"basic";
}
export function basicWatchTab(tab:string):boolean{
 return ["Home","Movies","Series","TV Shows","Kids"].includes(tab);
}
/** Match explicit classifications, not creators or assumed faith or age. */
export function isBasicWatchCategory(flags:Record<string,unknown>):boolean{
 return ["Movies","Series","TV Shows","Kids"].some(key=>flags[key]===true);
}
export function watchSecondsAfterTick(previous:number,elapsedMs:number,active:boolean):number{
 if(!active||!Number.isFinite(elapsedMs)||elapsedMs<=0)return previous;
 // Clamp overdue intervals (background tabs, throttling) instead of charging
 // hidden time. A server entitlement system must do independent accounting.
 return Math.max(0,previous)+Math.min(2,Math.ceil(elapsedMs/1000));
}
export function shouldPauseForWatchBreak(seconds:number,tier:PreviewTier):boolean{
 return tier==="basic"&&seconds>=BASIC_WATCH_SECONDS;
}
export type HudHudAllowanceNotice="welcome"|"fifteen"|"five"|"last"|"exhausted"|null;
export function hudHudAllowanceNotice(used:number,previousUsed:number):HudHudAllowanceNotice{
 if(!Number.isSafeInteger(used)||used<0||!Number.isSafeInteger(previousUsed)||previousUsed<0)return null;
 const remaining=Math.max(0,HUDHUD_FREE_PRESENTATIONS-used);
 const previousRemaining=Math.max(0,HUDHUD_FREE_PRESENTATIONS-previousUsed);
 if(used===0&&previousUsed===0)return "welcome";
 if(remaining===0&&previousRemaining>0)return "exhausted";
 if(remaining===1&&previousRemaining>1)return "last";
 if(remaining===5&&previousRemaining>5)return "five";
 if(remaining===15&&previousRemaining>15)return "fifteen";
 return null;
}
