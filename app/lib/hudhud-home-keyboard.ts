/** Search Home's keyboard has priority over floating HudHud card placement.
 * Focus is deliberately enough to lock geometry BEFORE Safari resizes its
 * visual viewport; avoid approximating a private screen or reading typed text. */
export const HUDHUD_HOME_EDITABLE_SELECTOR=
 ".smhPage .smhSearchForm input, .smhPage .smhSearchForm textarea, .smhPage .smhNameDialog input";

export function hudHudHomeEntryFocused(active:{matches:(selector:string)=>boolean}|null|undefined):boolean{
 return Boolean(active&&active.matches(HUDHUD_HOME_EDITABLE_SELECTOR));
}
