// Promo clips rendered from the site's licensed photographs. No Amazon media.
export const PROMO_CLIPS=Object.freeze([
 Object.freeze({
  id:"ramadan-gifts",
  title:"Three Ramadan 2027 gift ideas",
  href:"/categories/gifts.html",
  posterImage:"gift",
  seconds:22
 }),
 Object.freeze({
  id:"new-muslim",
  title:"What to give a new Muslim",
  href:"/gifts/new-muslims.html",
  posterImage:"quran-cover",
  seconds:23
 }),
 Object.freeze({
  id:"prayer-mat",
  title:"Before you buy a prayer mat",
  href:"/categories/prayer-mats.html",
  posterImage:"prayer-rugs",
  seconds:20
 }),
 Object.freeze({
  id:"eid-abaya",
  title:"Eid abaya checklist",
  href:"/categories/abayas.html",
  posterImage:"abaya-gold",
  seconds:24
 }),
 Object.freeze({
  id:"wedding-gifts",
  title:"Islamic wedding gifts",
  href:"/gifts/wedding.html",
  posterImage:"jewelry-chain",
  seconds:23
 })
]);

export function clipByHref(href){
 return PROMO_CLIPS.find(clip=>clip.href===href)||null;
}

export function clipSources(clip){
 return {
  poster:"/media/"+clip.id+"-poster.webp",
  mobileWebm:"/media/"+clip.id+"-720x1280.webm",
  mobileMp4:"/media/"+clip.id+"-720x1280.mp4",
  desktopWebm:"/media/"+clip.id+"-720x900.webm",
  desktopMp4:"/media/"+clip.id+"-720x900.mp4"
 };
}
