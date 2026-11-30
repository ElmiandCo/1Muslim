/** Bounded, viewport-aware Home search composer sizing.
 * Same principle as HudHud chat: a single line when empty, natural line wraps,
 * and a small internal scroll area only for exceptionally long prompts.
 */
export const HOME_SEARCH_MIN_HEIGHT=40;
export const HOME_SEARCH_MAX_HEIGHT=240;
export function homeSearchComposerHeight(contentHeight:number,viewportHeight:number):number{
 const viewport=Number.isFinite(viewportHeight)&&viewportHeight>0?viewportHeight:600;
 const maximum=Math.min(HOME_SEARCH_MAX_HEIGHT,Math.max(100,Math.floor(viewport*.48)));
 const content=Number.isFinite(contentHeight)?contentHeight:HOME_SEARCH_MIN_HEIGHT;
 return Math.min(maximum,Math.max(HOME_SEARCH_MIN_HEIGHT,Math.ceil(content)));
}
export function homeSearchLift(height:number):number{
 if(!Number.isFinite(height))return 0;
 return Math.min(30,Math.max(0,height-HOME_SEARCH_MIN_HEIGHT)*.22);
}
/** Desktop Enter submits, Shift+Enter adds a line. Touch/mobile Return adds
 * a line too; the visible arrow remains the deliberate submit action. */
export function homeSearchEnterSubmits(key:string,shiftKey:boolean,isComposing:boolean,finePointer:boolean):boolean{
 return key==="Enter"&&!shiftKey&&!isComposing&&finePointer;
}
