/** Voice or typed Search Home input: one line until needed, two lines max
 * before scrolling inside the field. Expansion lifts upward into free space
 * rather than pushing the fixed HudHud media or membership rows.
 */
export const HOME_SEARCH_MIN_HEIGHT=40;
export const HOME_SEARCH_MAX_HEIGHT=80;
export function homeSearchComposerHeight(contentHeight:number):number{
 const content=Number.isFinite(contentHeight)?contentHeight:HOME_SEARCH_MIN_HEIGHT;
 return Math.min(HOME_SEARCH_MAX_HEIGHT,Math.max(HOME_SEARCH_MIN_HEIGHT,Math.ceil(content)));
}
export function homeSearchLift(height:number):number{
 if(!Number.isFinite(height))return 0;
 return Math.min(HOME_SEARCH_MAX_HEIGHT-HOME_SEARCH_MIN_HEIGHT,
  Math.max(0,height-HOME_SEARCH_MIN_HEIGHT));
}
/** Desktop Enter submits. Shift+Enter or mobile Return adds a line.
 * IME composition never accidentally submits.
 */
export function homeSearchEnterSubmits(key:string,shift:boolean,composing:boolean,desktop:boolean):boolean{
 return key==="Enter"&&!shift&&!composing&&desktop;
}
