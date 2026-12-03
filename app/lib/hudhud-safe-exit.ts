/** HudHud must never return visitors to a fresh welcome interruption when they exit.
 * Do not use history.back(): it may return to /hudhud itself or a paywall.
 * Only same-origin, safe internal routes may be restored. */
export const HUDHUD_EXIT_HOME="/search?intro=0";
export function hudHudSafeExitHref(origin:string):string{
 const candidate=origin.trim();
 if(!candidate.startsWith("/")||candidate.startsWith("//")||candidate.startsWith("/\\")||
   candidate.includes("://")||/[\u0000-\u001f]/u.test(candidate)||
   candidate.startsWith("/hudhud")||candidate.startsWith("/auth"))return HUDHUD_EXIT_HOME;
 if(candidate==="/")return HUDHUD_EXIT_HOME;
 // An existing Search Home origin gets an explicit intro bypass so even
 // a full-page iOS navigation cannot immediately reopen the welcome modal.
 if(candidate==="/search"||candidate.startsWith("/search?")||candidate.startsWith("/search#")){
  const url=new URL(candidate,"https://1muslim.live");
  url.searchParams.set("intro","0");
  return url.pathname+url.search+url.hash;
 }
 return candidate;
}
/** An exit is a navigation choice, never a sign-out, logout, or payment.
 * The marker also aligns with the upcoming weekly HudHud intro rollout. */
export function rememberHudHudExit(now=Date.now(),memberId?:string|null):void{
 if(typeof window==="undefined")return;
 try{
  const id=memberId&&memberId!=="guest"?"member:"+memberId:"guest";
  window.localStorage.setItem("1muslim:hudhud-weekly-reminder:v1:"+id,String(now));
  window.sessionStorage.setItem("1muslim:hudhud:exit-bypass","1");
 }catch{}
}
