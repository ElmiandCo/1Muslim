/** Single source of truth for a REAL exhausted personal free entitlement.
 * An upstream 503, a network failure, or a provider 429 is NOT exhaustion.
 */
export const HUDHUD_FREE_LIMIT_CODE="HUDHUD_FREE_LIMIT_REACHED";
export const HUDHUD_UNLOCKED_URL="/membership?plan=unlocked";
export const HUDHUD_UNLOCKED_HEADING="Your free HudHud access is complete";
export const HUDHUD_UNLOCKED_MESSAGE="You've used your 100 free HudHud answers. Unlock unlimited HudHud conversations and presentations throughout your active monthly membership, plus more entertainment, learning, and regular improvements on 1Muslim.Live.";
export const HUDHUD_UNLOCKED_PRICE="Eligible new members: $5.99 for the first month, then $9.99/month. Cancel anytime.";
export const HUDHUD_UNLOCKED_CTA="Upgrade to HudHud Unlocked ↗";
export function isHudHudFreeLimitError(payload,status){
 return status===429&&payload!=null&&typeof payload==="object"&&
  payload.limitReached===true&&payload.code===HUDHUD_FREE_LIMIT_CODE;
}
