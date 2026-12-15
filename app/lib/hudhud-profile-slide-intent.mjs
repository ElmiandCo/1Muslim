/** An explicit profile-view request is a local UI action, not a paid AI query. */
export function hudHudProfileSlideIntent(input){
 const text=String(input||"").trim().toLowerCase()
  .replace(/^[\s,]*(?:hey\s+)?(?:hudhud|hud\s*hud)[,\s:!]*/i,"")
  .replace(/[.!?]+$/g,"").trim();
 if(/\b(?:photo|picture|avatar|edit|change|delete|settings|someone else's|their profile)\b/.test(text))return false;
 return /^(?:show|open|view|display|see|pull up|bring up|take me to)\s+(?:(?:me\s+)?(?:my|the)\s+)?(?:profile|profile page)$/i.test(text)||
  /^(?:my\s+)?profile(?:\s+page)?$/i.test(text);
}
