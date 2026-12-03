import {searchCommonsImages,isPublicCommonsImageQuery} from "./one-muslim-commons-images";
import {rankHudHudImageResults} from "./hudhud-image-rank";
import { normalizeQuery, SearchProviderError } from "./one-muslim-web-search";

export type ImageSearchResult={title:string;pageUrl:string;imageUrl:string;thumbnailUrl:string;source:string;width?:number;height?:number;license?:string;licenseUrl?:string;attribution?:string};
export type ImageSearchResponse={query:string;results:ImageSearchResult[];total:number;provider:"Brave Search"|"Wikimedia Commons"|"Brave Search + Wikimedia Commons"};
type BraveImageResult={title?:unknown;url?:unknown;thumbnail?:{src?:unknown};properties?:{url?:unknown;width?:unknown;height?:unknown};meta_url?:{hostname?:unknown}};
const cache=new Map<string,{expires:number;response:ImageSearchResponse}>();
/** Cached public Brave results are safe to reuse across visitors on the same
 * warm serverless instance. A cache hit must not spend a scarce external
 * provider quota claim just to return the SAME already-sourced images. */
export function cachedSearchImages(query:string):ImageSearchResponse|null{
 const normalized=normalizeQuery(query);
 if(normalized.length<2)return null;
 const hit=cache.get(normalized.toLowerCase());
 return hit&&hit.expires>Date.now()?hit.response:null;
}

const httpsUrl=(value:unknown):string|null=>{
  if(typeof value!=="string")return null;
  try{const parsed=new URL(value);return parsed.protocol==="https:"?parsed.href:null;}catch{return null;}
};
const sourceUrl=(value:unknown):string|null=>{
  if(typeof value!=="string")return null;
  try{const parsed=new URL(value);return ["http:","https:"].includes(parsed.protocol)?parsed.href:null;}catch{return null;}
};
export async function searchImages(query:string):Promise<ImageSearchResponse>{
 const normalized=normalizeQuery(query);
 if(normalized.length<2)throw new SearchProviderError("Enter at least 2 characters.",400);
 const cacheKey=normalized.toLowerCase();
 const previous=cache.get(cacheKey);
 if(previous&&previous.expires>Date.now())return previous.response;
 const key=process.env.BRAVE_SEARCH_API_KEY;
 let brave:ImageSearchResult[]=[];
 let braveFailure:SearchProviderError|null=null;
 if(key){
  const url=new URL("https://api.search.brave.com/res/v1/images/search");
  url.searchParams.set("q",normalized);
  url.searchParams.set("count","24");
  url.searchParams.set("safesearch","strict");
  let response:Response|undefined;
  try{
   response=await fetch(url.toString(),{
    headers:{"Accept":"application/json","X-Subscription-Token":key},
    cache:"no-store",signal:AbortSignal.timeout(9000)
   });
  }catch{braveFailure=new SearchProviderError("Image search provider did not respond. Try again.",503);}
  if(response?.status===429)braveFailure=new SearchProviderError("Image search is busy. Try again shortly.",429);
  else if(response&&!response.ok)braveFailure=new SearchProviderError("Image search is temporarily unavailable.",503);
  else if(response){
   try{
    const json=await response.json() as {results?:BraveImageResult[]};
    const seen=new Set<string>();
    for(const item of Array.isArray(json.results)?json.results:[]){
     const thumbnailUrl=httpsUrl(item.thumbnail?.src);
     const imageUrl=httpsUrl(item.properties?.url)||thumbnailUrl;
     const pageUrl=sourceUrl(item.url);
     if(!thumbnailUrl||!imageUrl||!pageUrl||seen.has(pageUrl+"|"+imageUrl))continue;
     const host=new URL(pageUrl).hostname.replace(/^www\./,"");
     seen.add(pageUrl+"|"+imageUrl);
     brave.push({
      title:typeof item.title==="string"?item.title.replace(/<[^>]*>/g,"").slice(0,160):"Image result",
      pageUrl,imageUrl,thumbnailUrl,source:host,
      ...(typeof item.properties?.width==="number"?{width:item.properties.width}:{}),
      ...(typeof item.properties?.height==="number"?{height:item.properties.height}:{})
     });
    }
   }catch{braveFailure=new SearchProviderError("Image search result decoding failed.",503);}
  }
 }else braveFailure=new SearchProviderError("Image search is awaiting its Brave Search API key.",503);
 // Preserve Brave's fast first answer. Only consult the independent Commons
 // source when Brave has insufficient images or is unavailable. No full answer,
 // history, profile or microphone data is ever sent to Commons.
 // Provider volume is NOT source relevance: 24 unrelated images must not
 // prevent a second independent Commons lookup for the real public title.
 const relevantBrave=brave.length?rankHudHudImageResults(brave,normalized).length:0;
 const commons=relevantBrave<6&&isPublicCommonsImageQuery(normalized)?
  await searchCommonsImages(normalized):[];
 const seen=new Set<string>();
 const results=[...brave,...commons].filter(item=>{
  const unique=item.pageUrl+"|"+item.imageUrl;
  if(seen.has(unique))return false;
  seen.add(unique);return true;
 }).slice(0,32);
 if(!results.length&&braveFailure)throw braveFailure;
 const provider:ImageSearchResponse["provider"]=brave.length&&commons.length?
  "Brave Search + Wikimedia Commons":commons.length?"Wikimedia Commons":"Brave Search";
 const result:ImageSearchResponse={query:normalized,results,total:results.length,provider};
 if(isPublicCommonsImageQuery(normalized)){
  if(cache.size>100)cache.clear();
  cache.set(cacheKey,{expires:Date.now()+180_000,response:result});
 }
 return result;
}
