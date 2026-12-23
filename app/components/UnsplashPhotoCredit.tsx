"use client";
import styles from "./UnsplashPhotoCredit.module.css";

/** API-backed Unsplash images must visibly credit BOTH the creator and Unsplash,
 * with separate, clickable links. Never guess a photographer for static assets.
 */
export type UnsplashCreditedPhoto={
  source?:string;attribution?:string;photographerUrl?:string;downloadLocation?:string;
};
export function UnsplashPhotoCredit({photo,overlay=false}:{photo?:UnsplashCreditedPhoto|null;overlay?:boolean}){
 if(!photo?.source?.startsWith("Unsplash")||!photo.attribution||!photo.photographerUrl)return null;
 try{
  const photographer=new URL(photo.photographerUrl);
  if(photographer.protocol!=="https:"||!["unsplash.com","www.unsplash.com"].includes(photographer.hostname)
   ||!photographer.pathname.startsWith("/@"))return null;
 }catch{return null}
 return <span className={styles.credit+(overlay?" "+styles.overlay:"")}
   aria-label={"Photo by "+photo.attribution+" on Unsplash"}>
   Photo by <a href={photo.photographerUrl} target="_blank" rel="noopener noreferrer"
    onClick={event=>event.stopPropagation()}>{photo.attribution}</a>
   {" "}on <a href="https://unsplash.com/?utm_source=1muslim_live&utm_medium=referral"
    target="_blank" rel="noopener noreferrer" onClick={event=>event.stopPropagation()}>Unsplash</a>
  </span>;
}
/** A displayed photo is a VIEW, not a download. Report a download only when
 * a person expressly picks the Unsplash photo to use as their presentation image.
 * No token, user identity, or raw transcript is included in the event.
 */
const recentSelections=new Map<string,number>();
export function trackUnsplashPhotoSelection(photo?:UnsplashCreditedPhoto|null){
 if(typeof window==="undefined"||!photo?.source?.startsWith("Unsplash")||!photo.downloadLocation)return;
 const href=photo.downloadLocation,now=Date.now();
 const old=recentSelections.get(href)||0;
 if(now-old<4000)return;
 recentSelections.set(href,now);
 if(recentSelections.size>120)recentSelections.clear();
 void fetch("/api/hudhud/unsplash-photo-use",{
  method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",
  body:JSON.stringify({downloadLocation:href}),keepalive:true,cache:"no-store"
 }).catch(()=>{ /* tracking failure must not block a person choosing a picture */ });
}
