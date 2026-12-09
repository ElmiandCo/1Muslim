import {publicPortraitName,publicPortraitRole} from "../../app/lib/hudhud-person-timeline.ts";
import {parseCommonsImageResults} from "./one-muslim-commons-images.ts";
import {moderateHudHudPublicImages} from "./hudhud-family-image-moderation.ts";
import type {ImageSearchResponse} from "./one-muslim-image-search";

type Claim={rank?:string;mainsnak?:{datavalue?:{value?:unknown}}};
type Entity={id?:string;labels?:{en?:{value?:string};mul?:{value?:string}};descriptions?:{en?:{value?:string}};
 claims?:Record<string,Claim[]>};
const values=(item:Entity,key:string)=>(item.claims?.[key]||[]).filter(c=>c.rank!=="deprecated")
 .map(c=>c.mainsnak?.datavalue?.value);
const normalize=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[.’']/g,"").trim();

// Only an exact human entry's own image claim is eligible. Never search
// Commons by loose name tokens, guess a disambiguation page, or use a logo.
export function portraitFile(item:Entity,name:string,role:string){
 if(!/^Q\d+$/.test(item.id||"")||normalize(item.labels?.en?.value||item.labels?.mul?.value||"")!==normalize(name)||
  !values(item,"P31").some(v=>(v as {id?:string})?.id==="Q5"))return null;
 const bio=item.descriptions?.en?.value||"";
 if(!bio||/\b(?:prophet|fictional|disambiguation)\b/i.test(bio))return null;
 if(role&&(!publicPortraitRole(role)||!new RegExp("\\b"+role+"\\b","i").test(bio)))return null;
 const file=values(item,"P18")[0];
 return typeof file==="string"&&file.length<=220&&/^[^|{}<>\r\n]+\.(?:jpe?g|png|webp)$/i.test(file)&&
  !/\b(?:collage|montage|statue|family|group|signature|grave|monument|memorial|caricature|cartoon|logo)\b/i.test(file.replaceAll("_"," "))?file:null;
}

async function lookup(host:"www.wikidata.org"|"commons.wikimedia.org",args:Record<string,string>){
 const url=new URL("https://"+host+"/w/api.php");
 url.search=new URLSearchParams({...args,format:"json",formatversion:"2"}).toString();
 const res=await fetch(url,{headers:{"User-Agent":"1MuslimLive-HudHud/1.0 (https://1muslim.live; licensed portrait lookup)"},
  redirect:"error",cache:"no-store",signal:AbortSignal.timeout(3800)});
 if(!res.ok)throw new Error("Portrait provider unavailable");
 return res.json();
}

// Reuse the existing image route's quota, request deduplication and moderation.
export async function publicPortraitSearch(query:string):Promise<ImageSearchResponse>{
 const empty={query,results:[],total:0,provider:"No verified portrait"};
 const [,role,name,extra]=query.split(":");
 if(extra!==undefined||!name||!publicPortraitName(name)||!publicPortraitRole(role))return empty;
 try{
  const data=await lookup("www.wikidata.org",{action:"wbgetentities",sites:"enwiki",titles:name,
   languages:"en|mul",props:"labels|descriptions|claims"});
  const entities=Object.values<Entity>(data?.entities||{});
  if(entities.length!==1)return empty;
  const file=portraitFile(entities[0],name,role);
  if(!file)return empty;
  const metadata=await lookup("commons.wikimedia.org",{action:"query",titles:"File:"+file,
   prop:"imageinfo",iiprop:"url|size|mime|extmetadata",iiurlwidth:"960"});
  const pages=metadata?.query?.pages;
  if(!Array.isArray(pages)||pages.length!==1||pages[0]?.title?.replaceAll("_"," ")!=="File:"+file.replaceAll("_"," "))return empty;
  const [image]=parseCommonsImageResults(metadata);
  if(!image||!image.license||!image.width||!image.height||image.width>image.height*1.35)return empty;
  // Moderate the same rendition we display. The Commons page carries the
  // full credit and links to the applicable license.
  const results=await moderateHudHudPublicImages([{...image,imageUrl:image.thumbnailUrl}]);
  if(!results.length)return empty;
  return {query,results:[{...results[0],title:name}],total:1,provider:"Wikidata / Wikimedia Commons"};
 }catch{return empty}
}
