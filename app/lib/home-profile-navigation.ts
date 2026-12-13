// Fixed first-party destinations, never a user-provided redirect.
export const HOME_PROFILE_RETURN="/search?profile=1";
export const HOME_PROFILE_SNAPSHOT="1muslim:home-profile-return-v1";
export const privateUtilityPath=(path:string)=>/^\/(?:messages|notifications)(?:\/|$)/.test(path);
const SCROLLS=[".hhProfileScroll",".hhProfileWorldScroll",".hhWorldRail",".hhMyPostRail"];
export function homeProfileDestination(href:string){return href+(href.includes("?")?"&":"?")+"from=home-profile";}
export function rememberHomeProfile(owner:string){
 if(typeof window==="undefined")return;
 try{
  const positions=SCROLLS.map(selector=>{const e=document.querySelector(selector);return [e?.scrollLeft||0,e?.scrollTop||0]});
  sessionStorage.setItem(HOME_PROFILE_SNAPSHOT,JSON.stringify({owner,at:Date.now(),y:window.scrollY,positions,expanded:!!document.querySelector(".hhWorldExpanded")}));
  const url=new URL(window.location.href);
  if(url.pathname==="/search"||url.pathname==="/"){url.searchParams.set("profile","1");history.replaceState(history.state,"",url.pathname+url.search)}
 }catch{}
}
export function wantsHomeProfile(){return typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("profile")==="1"}
export function readHomeProfileSnapshot(owner:string){
 try{const raw=JSON.parse(sessionStorage.getItem(HOME_PROFILE_SNAPSHOT)||"null");
  return raw?.owner===owner&&Date.now()-Number(raw.at)<3600000?raw as {owner:string;at:number;y:number;positions:number[][];expanded:boolean}:null;
 }catch{return null}
}
export function restoreHomeProfileScroll(owner:string){
 const saved=readHomeProfileSnapshot(owner);if(!saved)return;
 // Wait for both profile panes to mount and the owner's posts to render.
 const restore=()=>{SCROLLS.forEach((selector,i)=>{const e=document.querySelector(selector);const p=saved.positions?.[i];if(e&&Array.isArray(p)){e.scrollLeft=Number(p[0])||0;e.scrollTop=Number(p[1])||0}});window.scrollTo(0,Math.max(0,Number(saved.y)||0))};
 restore();const frame=requestAnimationFrame(restore);
 const timer=window.setTimeout(()=>{restore();try{sessionStorage.removeItem(HOME_PROFILE_SNAPSHOT)}catch{}},320);
 return()=>{cancelAnimationFrame(frame);clearTimeout(timer)}
}
export function backFromPrivateUtility(router:{back:()=>void;replace:(href:string)=>void}){
 const from=new URLSearchParams(window.location.search).get("from");
 if(from==="home-profile"){router.replace(HOME_PROFILE_RETURN);return}
 // A real same-origin previous page is safe. A direct visit falls back to Home.
 try{
  const previous=sessionStorage.getItem("1muslim:nav-previous");
  if(previous&&previous!==location.pathname&&history.length>1&&/^\/(?!\/)[a-zA-Z0-9/_-]*$/.test(previous)){router.back();return}
  if(document.referrer&&new URL(document.referrer).origin===location.origin&&history.length>1){router.back();return}
 }catch{}
 router.replace("/search");
}

export function clearHomeProfileMarker(){
 if(typeof window==="undefined")return;
 try{const url=new URL(location.href);if(url.searchParams.has("profile")&&(url.pathname==="/search"||url.pathname==="/")){url.searchParams.delete("profile");history.replaceState(history.state,"",url.pathname+url.search)}sessionStorage.removeItem(HOME_PROFILE_SNAPSHOT)}catch{}
}
