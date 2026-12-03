/** Strictly bounded image origins for local photo-composition sampling.
 * This is NOT a generic URL fetch/proxy. A trusted image's pixels are only
 * analyzed transiently; the endpoint never returns copyrighted image bytes.
 */
const SOURCE_HOSTS=new Set([
 "imgs.search.brave.com", // Brave thumbnail delivered for already-sourced result
 "images.unsplash.com","images.pexels.com","upload.wikimedia.org",
 "media.istockphoto.com","media.gettyimages.com","images.gettyimages.com",
 "image.tmdb.org","m.media-amazon.com","i.ytimg.com",
 "cdn.britannica.com","cdn.pixabay.com","static.wikia.nocookie.net",
 "images.ctfassets.net","media.glamour.com",
]);
export function hudHudPhotoBrandRemoteSource(value:unknown):URL|null{
 if(typeof value!=="string"||value.length<12||value.length>1800)return null;
 try{
  const url=new URL(value);
  // Whitelist EXACT hosts; userinfo, alternate ports, redirects, fragments,
  // non-HTTPS and signed/private URLs are never fetched by our server.
  if(url.protocol!=="https:"||url.port||url.username||url.password||
   url.hash||!SOURCE_HOSTS.has(url.hostname.toLowerCase())||
   !url.pathname.startsWith("/")||url.pathname.length>1300)return null;
  for(const key of url.searchParams.keys()){
   if(/(?:token|sig(?:nature)?|auth|credential|access.?key|secret|expires|session|api.?key)/i.test(key))return null;
  }
  return url;
 }catch{return null}
}
export function hudHudPhotoBrandSampleSize(value:unknown):{width:number;height:number}|null{
 if(typeof value!=="string"||!/^([1-9]\d{2,3})x([1-9]\d{2,3})$/.test(value))return null;
 const [w,h]=value.split("x").map(Number);
 if(w<120||w>1600||h<110||h>1600)return null;
 // Never ask the backend to decode large rendered frames; only the aspect
 // ratio is needed. This matches the on-device 192px composition scorer.
 return {width:192,height:Math.max(85,Math.min(270,Math.round(192*h/w)))};
}
