/** Local post-Shahada return paths only. Never use as an authorization check. */
const HOME = "/search";
const BASE = "https://1muslim.invalid";

export function safeShahadaReturn(value: unknown): string {
 if(typeof value!=="string" || value.length>2048 || !value.startsWith("/") ||
    value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return HOME;
 try {
  const rawPath=value.split(/[?#]/,1)[0];
  // Reject encoded separators, double encoding and ambiguous route segments.
  if(/%(?:2f|5c|25)/i.test(rawPath)) return HOME;
  const decoded=decodeURIComponent(rawPath);
  if(/[\\\u0000-\u001f\u007f]/.test(decoded) || decoded.startsWith("//") ||
     /(?:^|\/)\.\.?(?:\/|$)/.test(decoded)) return HOME;
  const url=new URL(value,BASE);
  if(url.origin!==BASE) return HOME;
  const path=decoded.toLowerCase().replace(/\/+$/,"")||"/";
  // Admission must not return to its own auth/onboarding entry, API or framework routes.
  if(["/auth","/onboarding","/api","/_next"].some(root=>path===root||path.startsWith(root+"/"))) return HOME;
  if((path==="/"||path==="/search") &&
     ["auth","code","next","shahada"].some(key=>url.searchParams.has(key))) return HOME;
  return url.pathname+url.search+url.hash;
 }catch{return HOME;}
}

/** The existing profile entry uses ?return=profile, not an arbitrary redirect. */
export function selectShahadaReturn(pathname: string, returnValues: readonly string[], stored: unknown, fallback: unknown): string {
 const profileEntry=(pathname==="/onboarding"||pathname==="/onboarding/")&&returnValues.length===1&&returnValues[0]==="profile";
 return safeShahadaReturn(profileEntry?"/profile":stored||fallback);
}
