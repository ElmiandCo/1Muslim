import type {ImageSearchResult} from "./one-muslim-image-search";
import {hudHudMarvelScreenSubject} from "../../app/lib/hudhud-official-screen-visual.mjs";

/** Verified trailer-thumbnail previews, explicitly linked to the OFFICIAL
 * Marvel Entertainment YouTube channel. A video thumbnail is NOT a film
 * still or a licensed theatrical poster: leave the original upload title and
 * source link visible. Never download, copy or relabel it as studio poster art.
 * YouTube metadata and thumbnail remain at their original HTTPS hosts.
 */
const CHANNEL="UCvC4D8onUfXzvjTOM-dBfEA"; // YouTube's verified @marvel
type Result={
 id?:{videoId?:unknown};
 snippet?:{title?:unknown;channelId?:unknown;
  thumbnails?:{high?:{url?:unknown};medium?:{url?:unknown}}};
};
const safe=(raw:unknown):URL|null=>{
 if(typeof raw!=="string")return null;
 try{
  const url=new URL(raw);
  if(url.protocol!=="https:"||url.username||url.password)return null;
  return url;
 }catch{return null}
};
const badTitle=/\b(?:lego|minifigure|action[ -]?figure|toys?|funko|gameplay|gaming|rivals|comic(?:s)?|fan[ -]?(?:made|art|edit)|reaction|explained|review|podcast|ranking|how to make|model kit)\b/i;
const officialTrailer=/\b(?:official|trailer|teaser|clip|movie|film|marvel studios)\b/i;
const memo=new Map<string,{expires:number;results:ImageSearchResult[]}>();
export async function searchMarvelOfficialTrailerPreviews(
 query:string,request:typeof fetch=fetch,
 accessKey=process.env.YOUTUBE_DATA_API_KEY
):Promise<ImageSearchResult[]>{
 const subject=hudHudMarvelScreenSubject(query);
 // Bound the expensive 100-unit YouTube search to the two failing film topics.
 if(!subject||!["Iron Man","Avengers"].includes(subject)||!accessKey)return [];
 const cached=memo.get(subject);
 if(cached&&cached.expires>Date.now())return cached.results;
 let found:ImageSearchResult[]=[];
 try{
  const endpoint=new URL("https://www.googleapis.com/youtube/v3/search");
  endpoint.searchParams.set("part","snippet");
  endpoint.searchParams.set("type","video");
  endpoint.searchParams.set("channelId",CHANNEL);
  endpoint.searchParams.set("q",subject+" Marvel Studios official movie trailer");
  endpoint.searchParams.set("maxResults","8");
  endpoint.searchParams.set("safeSearch","strict");
  endpoint.searchParams.set("videoEmbeddable","true");
  endpoint.searchParams.set("key",accessKey);
  const response=await request(endpoint.href,{
   headers:{Accept:"application/json"},
   signal:AbortSignal.timeout(3600),cache:"no-store",redirect:"error"
  });
  if(!response.ok)return [];
  const json=await response.json() as {items?:Result[]};
  const matchSubject=subject.toLowerCase();
  const titles=new Set<string>();
  for(const item of Array.isArray(json.items)?json.items:[]){
   const videoId=item.id?.videoId;
   const snippet=item.snippet;
   if(snippet?.channelId!==CHANNEL||typeof videoId!=="string"||
    !/^[a-zA-Z0-9_-]{11}$/.test(videoId)||
    typeof snippet.title!=="string")continue;
   const title=snippet.title.replace(/&(?:amp|#38);/gi,"&")
    .replace(/&#(?:39|x27);/gi,"'").replace(/&quot;|&#34;/gi,'"')
    .trim().slice(0,130);
   // "Marvel's Iron Man | Official Reveal Trailer" may be a game
   // announcement, not the live-action film. Require a film marker.
   const ambiguousReveal=subject==="Iron Man"&&/\\breveal\\s+trailer\\b/i.test(title)&&
    !/\\b(?:marvel studios|movie|film|theatrical|2008|iron man [23])\\b/i.test(title);
   if(!title.toLowerCase().includes(matchSubject)||!officialTrailer.test(title)||
    badTitle.test(title)||ambiguousReveal||titles.has(title.toLowerCase()))continue;
   const image=safe(snippet.thumbnails?.high?.url||snippet.thumbnails?.medium?.url);
   if(!image||!/(?:^|\.)ytimg\.com$/i.test(image.hostname)||
    !image.pathname.includes("/"+videoId+"/"))continue;
   titles.add(title.toLowerCase());
   found.push({
    title,pageUrl:"https://www.youtube.com/watch?v="+videoId,
    imageUrl:image.href,thumbnailUrl:image.href,
    source:"Marvel Entertainment (official) · YouTube"
   });
   if(found.length>=4)break;
  }
 }catch{/* Fail closed: unavailable YouTube source is never a toy substitute. */}
 memo.set(subject,{expires:Date.now()+(found.length?6*60*60_000:5*60_000),results:found});
 return found;
}
