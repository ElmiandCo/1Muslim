/** Position a tiny language selector next to the HudHud label on any screen.
 * Pure viewport geometry; never moves the original Home card/layout.
 */
export type HudHudQuickMenuAnchor={left:number;top:number;bottom:number};
export type HudHudQuickMenuViewport={width:number;height:number};
export const HUDHUD_QUICK_LANGUAGE_MENU_WIDTH=196;
export const HUDHUD_QUICK_LANGUAGE_MENU_HEIGHT=148;
export function hudHudQuickMenuPosition(anchor:HudHudQuickMenuAnchor,viewport:HudHudQuickMenuViewport){
 const width=Math.max(240,Number.isFinite(viewport.width)?viewport.width:390);
 const height=Math.max(200,Number.isFinite(viewport.height)?viewport.height:700);
 const left=Math.max(8,Math.min(width-HUDHUD_QUICK_LANGUAGE_MENU_WIDTH-8,
  Number.isFinite(anchor.left)?anchor.left:8));
 const bottom=Number.isFinite(anchor.bottom)?anchor.bottom:8;
 const top=Number.isFinite(anchor.top)?anchor.top:8;
 const below=bottom+6;
 const y=below+HUDHUD_QUICK_LANGUAGE_MENU_HEIGHT>height-8&&top>HUDHUD_QUICK_LANGUAGE_MENU_HEIGHT+8?
  top-HUDHUD_QUICK_LANGUAGE_MENU_HEIGHT-6:below;
 return {left,top:Math.max(8,Math.min(height-HUDHUD_QUICK_LANGUAGE_MENU_HEIGHT-8,y))};
}
