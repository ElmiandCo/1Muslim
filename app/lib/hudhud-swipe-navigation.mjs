/** Direction comes from finger travel, not a page label.
 * One clean right swipe advances Search → Analytics → HudHud.
 * Swipe back left to return. Avoid vertical scroll and all real controls.
 */
export const HUDHUD_SWIPE_ROUTES=Object.freeze({
 search:{right:"/analytics",left:null},
 analytics:{right:"/hudhud",left:"/search"},
 hudhud:{right:null,left:"/analytics"},
});
export function hudHudSwipeDestination(mode,dx,dy,durationMs,startX,viewportWidth){
 const routes=HUDHUD_SWIPE_ROUTES[mode];
 if(!routes||!Number.isFinite(dx)||!Number.isFinite(dy)||!Number.isFinite(durationMs))return null;
 if(durationMs>950||durationMs<20||Math.abs(dx)<85||
  Math.abs(dx)<Math.abs(dy)*1.65||Math.abs(dy)>88)return null;
 const fromLeft=startX>=22&&startX<=Math.min(195,viewportWidth*.48);
 const fromRight=startX>=viewportWidth-Math.min(195,viewportWidth*.48);
 if(dx>0&&!fromLeft&&mode!=="analytics")return null;
 if(dx<0&&!fromRight&&mode!=="analytics")return null;
 return dx>0?routes.right:routes.left;
}
