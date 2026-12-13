/** Public analytics only: never derive measurement fields from user content. */
export const GOOGLE_TAG_MANAGER_ID="GTM-5TSQ8DGT";
export const ANALYTICS_CHOICE_KEY="1muslim:analytics-choice:v1";
export const ANALYTICS_CHOICE_EVENT="1muslim:analytics-choice";
export type AnalyticsChoice="granted"|"denied"|"unset";
const titles:Record<string,string>={
 "/":"Home","/search":"Home","/about":"About","/platform":"Platform","/features":"Features",
 "/features/hudhud-ai":"HudHud AI","/growth":"Growth"
};
export function publicAnalyticsPage(pathname:string,search="",hash=""){
 // Exact allowlist, never dynamic member paths, search terms, auth parameters or fragments.
 if(search||hash||!Object.prototype.hasOwnProperty.call(titles,pathname))return null;
 const path=pathname==="/search"?"/":pathname;
 return {event:"one_muslim_page_view",page_location:"https://1muslim.live"+path,
  page_title:titles[pathname],page_referrer:""};
}
export function consentState(allowed:boolean){
 return {analytics_storage:allowed?"granted":"denied",ad_storage:"denied",
  ad_user_data:"denied",ad_personalization:"denied"} as const;
}
export function readAnalyticsChoice():AnalyticsChoice{
 if(typeof window==="undefined")return "unset";
 if((navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl)return "denied";
 try{
  if(localStorage.getItem(ANALYTICS_CHOICE_KEY)==="denied")return "denied";
  if(sessionStorage.getItem(ANALYTICS_CHOICE_KEY)==="granted")return "granted";
 }catch{/* Fail closed. */}
 return "unset";
}
export function saveAnalyticsChoice(choice:"granted"|"denied"){
 if((navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl)choice="denied";
 try{
  if(choice==="granted"){
   localStorage.removeItem(ANALYTICS_CHOICE_KEY);sessionStorage.setItem(ANALYTICS_CHOICE_KEY,"granted");
  }else{
   sessionStorage.removeItem(ANALYTICS_CHOICE_KEY);localStorage.setItem(ANALYTICS_CHOICE_KEY,"denied");
  }
 }catch{/* No persistent permission if browser storage is unavailable. */}
 window.dispatchEvent(new Event(ANALYTICS_CHOICE_EVENT));
}
