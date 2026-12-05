import type {ImageSearchResult} from "./one-muslim-image-search";
import {hudHudMarvelScreenSubject} from "../../app/lib/hudhud-official-screen-visual.mjs";

/** Live first-party studio metadata fallback, only for KNOWN film landing pages.
 * The artwork remains © its studio. Linking, hotlinking and labeling the
 * source are not a commercial reuse license. A separately approved right to
 * display it is still required. Never fabricate an image or treat fan art
 * as an official poster.
 */
const OFFICIAL_MOVIE_PAGES:Record<string,string>={
 "Iron Man":"https://www.marvel.com/movies/iron-man",
 "Avengers":"https://www.marvel.com/movies/the-avengers",
};
const memo=new Map<string,{expires:number;photos:ImageSearchResult[]}>();
const decode=(v:string)=>v.replace(/&(?:amp|quot|#39|#x27|#34|lt|gt);/gi,match=>{
 const key=match.toLowerCase();
 return key==="&amp;"?"&":key==="&quot;"||key==="&#34;"?"\"":
  key==="&#39;"||key==="&#x27;"?"'":key==="&lt;"?"<":key==="&gt;"?">":match;
});
const meta=(html:string,key:string):string=>{
 for(const tag of html.match(/<meta\s+[^>]*>/gi)||[]){
  const marker=new RegExp('(?:property|name)\\s*=\\s*["\\\']'+key+'["\\\']',"i");
  if(!marker.test(tag))continue;
  const value=/\bcontent\s*=\s*(?:"([^"]+)"|'([^']+)')/i.exec(tag);
  if(value)return decode((value[1]||value[2]).trim());
 }
 return "";
};
const https=(raw:string):URL|null=>{
 try{
  const u=new URL(raw);
  if(u.protocol!=="https:"||u.username||u.password)return null;
  return u;
 }catch{return null}
};
const normalized=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
/** Optional fetch injection allows a full deterministic test without external requests. */
export async function searchOfficialMarvelArtwork(
 subjectQuery:string,request:typeof fetch=fetch
):Promise<ImageSearchResult[]>{
 const subject=hudHudMarvelScreenSubject(subjectQuery);
 const pageUrl=subject?OFFICIAL_MOVIE_PAGES[subject]:null;
 if(!pageUrl)return [];
 const cached=memo.get(subject!);
 if(cached&&cached.expires>Date.now())return cached.photos;
 let images:ImageSearchResult[]=[];
 try{
  const response=await request(pageUrl,{
   headers:{"Accept":"text/html"},
   cache:"no-store",signal:AbortSignal.timeout(3600),redirect:"error"
  });
  if(!response.ok){
   console.info("[HudHud official studio] Marvel.com status",response.status);
   return [];
  }
  const html=(await response.text()).slice(0,900_000);
  const title=meta(html,"og:title")||meta(html,"twitter:title");
  const image=meta(html,"og:image")||meta(html,"twitter:image");
  const imageUrl=https(image);
  console.info("[HudHud official studio] metadata",{
   correctTitle:normalized(title).includes(normalized(subject!)),
   imageHost:imageUrl?.hostname||"none"
  });
  if(title&&imageUrl&&normalized(title).includes(normalized(subject!))&&
   /(?:^|\.)(?:marvel\.com|marvelstudios\.com)$/i.test(imageUrl.hostname)&&
   !/\b(?:logo|placeholder|icon|comics?|toy|lego|merch)\b/i.test(imageUrl.pathname.replace(/[\/_-]/g," "))){
   images=[{
    title:"Marvel Studios "+subject+" official movie artwork",
    pageUrl,imageUrl:imageUrl.href,thumbnailUrl:imageUrl.href,
    source:"Marvel.com · © Marvel Studios",
   }];
  }
 }catch{/* Source unavailable; do not replace with unrelated artwork. */}
 memo.set(subject!,{expires:Date.now()+(images.length?60*60_000:30_000),photos:images});
 return images;
}
