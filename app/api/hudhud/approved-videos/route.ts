import {NextRequest,NextResponse} from "next/server";
import {adminDb} from "../../../../lib/stripe-unlocked";
import {videoRegistry} from "../../../components/videoRegistry";
import {hudHudPublicMediaSubject,hudHudMediaTitleMatchesCaption} from "../../../lib/hudhud-scene-topics";
import {hudHudVideoIsRelevant} from "../../../lib/hudhud-media-relevance";

export const runtime="nodejs";
export const dynamic="force-dynamic";
type ApprovedVideo={
 videoId:string;title:string;source:"Approved DeepWatch"|"Brave Video Search"|"YouTube Video Search";
 url:string;thumbnail:string;format?:"short"|"episode";
 clipStartSeconds?:number;clipEndSeconds?:number;
};
function curatedVideoMeta(id:string):Pick<ApprovedVideo,"format"|"clipStartSeconds"|"clipEndSeconds">{
 const item=videoRegistry.find(v=>v.videoId===id);
 if(!item)return {};
 const start=Math.max(0,Math.floor(item.startSeconds||0));
 const end=item.endSeconds;
 // Source-defined bounds do not independently verify the depicted event.
 const bounded=typeof end==="number"&&Number.isInteger(end)&&end>start+2&&end-start<=45;
 return {format:item.format==="phone"?"short":"episode",
  clipStartSeconds:start,...(bounded?{clipEndSeconds:end}:{})};
}
const cache=new Map<string,{time:number;videos:ApprovedVideo[]}>();
let exclusionCache:{time:number;ids:Set<string>}|null=null;
async function excludedDeepWatchIds():Promise<Set<string>|null>{
 if(exclusionCache&&Date.now()-exclusionCache.time<120000)return exclusionCache.ids;
 try{
  const {data,error}=await adminDb().from("admin_video_roster_exclusions")
   .select("item_id").eq("source","islamic_video_registry").limit(10000);
  if(error)return null;
  const ids=new Set((data||[]).map(row=>String(row.item_id)));
  exclusionCache={time:Date.now(),ids};
  return ids;
 }catch{return null}
}
/** Prophet-specific editorial matching: only approved registry entries or the
 * first-party curated DeepWatch registry can appear. A mention of Medina in an
 * unrelated political video is NOT a match for the Hijrah. */
const PROPHETS:Record<string,string[]>={
 muhammad:["muhammad","mohammed","messenger","seerah","sirah"],
 musa:["musa","moses"],ibrahim:["ibrahim","abraham"],
 yusuf:["yusuf","joseph"],nooh:["nooh","nuh","noah"],
 isa:["isa","jesus"],adam:["adam"],yunus:["yunus","jonah"],
 sulayman:["sulayman","solomon"],idris:["idris","idrees"],
 harun:["harun","aaron"],dawud:["dawud","david"],ayyub:["ayyub","ayub","job"],
 lut:["lut","lot"],shuayb:["shuayb","shuaib"],ismail:["ismail","ishmael"],
 ishaq:["ishaq","isaac"],yaqub:["yaqub","jacob"],
 zakariya:["zakariya","zakaria","zechariah"],yahya:["yahya","john the baptist"],
 ilyas:["ilyas","elijah"],alyasa:["al yasa","alyasa","elisha"],
 dhulkifl:["dhul kifl","dhulkifl","ezekiel"],hud:["hud"],salih:["salih","saleh"]
};
type VideoRow={video_id:string|null;title:string|null;channel_title?:string|null;description?:string|null;
 categories?:string[]|null;thumbnail_url?:string|null};
const unwanted=/greater israel|destruction of medina|politics|geopolitic|israel palestine|war news/i;
const prophetLookup=async(q:string,hidden:Set<string>):Promise<ApprovedVideo[]|null>=>{
 const label=/^prophet (muhammad|musa|ibrahim|yusuf|nooh|isa|adam|yunus|sulayman|idris|harun|dawud|ayyub|lut|shuayb|ismail|ishaq|yaqub|zakariya|yahya|ilyas|alyasa|dhulkifl|hud|salih)\b/.exec(q);
 if(!label)return null;
 const name=label[1],aliases=PROPHETS[name],hijrah=/\bhijrah\b/.test(q);
 const registryTitle=name==="muhammad"?
  "title.ilike.%messenger%,title.ilike.%muhammad%,title.ilike.%prophet%,channel_title.ilike.%eternity%":
  aliases.map(alias=>"title.ilike.%"+alias+"%").join(",");
 let approved:VideoRow[]=[];
 try{
  const res=await adminDb().from("islamic_video_registry")
   .select("video_id,title,channel_title,description,categories,thumbnail_url")
   .eq("status","approved").or(registryTitle).limit(160);
  if(!res.error)approved=res.data||[];
 }catch{/* The independent first-party curated DeepWatch seed remains available. */}
 const curated=videoRegistry.filter(v=>!hidden.has(v.videoId)).map(v=>({
  video_id:v.videoId,title:v.title,channel_title:"DeepWatch curated",
  description:"",categories:v.categories||[v.category],thumbnail_url:null
 }));
 const seen=new Set<string>();
 const ranked=[...approved,...curated].filter(row=>!hidden.has(row.video_id||"")).flatMap(row=>{
  const title=String(row.title||"").trim(),id=String(row.video_id||"");
  if(!/^[A-Za-z0-9_-]{11}$/.test(id)||!title||unwanted.test(title))return [];
  const low=title.toLowerCase(),desc=String(row.description||"").toLowerCase().slice(0,1800);
  const topicMatch=name==="muhammad"?
   /\bo messenger\b|\bprophet muhammad\b|\blife of (?:the )?prophet\b|\bseerah\b|\bsirah\b/.test(low):
   aliases.some(alias=>new RegExp("\\b"+alias+"\\b","i").test(title));
  if(!topicMatch||seen.has(id))return [];
  seen.add(id);
  const episode=/\b(?:ep\.?|episode|part)\s*\d+/i.test(title)?7:0;
  const specificity=aliases.some(alias=>low.includes(alias))?15:0;
  const channel=/beyond eternity|towards eternity/i.test(String(row.channel_title||""))?18:0;
  const stage=hijrah&&/hijrah|hijra|migration|abu bakr|cave|madinah|medina/i.test(title+" "+desc)?30:0;
  const curatedScore=row.channel_title==="DeepWatch curated"?3:10;
  const score=30+episode+specificity+channel+stage+curatedScore;
  return [{id,title,score,thumbnail:row.thumbnail_url}];
 }).sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title)).slice(0,5);
 // No unrelated Brave fallback for sacred biographies or named Prophets.
 return ranked.map(v=>({
  videoId:v.id,title:v.title,source:"Approved DeepWatch" as const,
  url:"https://www.youtube.com/watch?v="+v.id,
  thumbnail:typeof v.thumbnail==="string"&&/^https:\/\//.test(v.thumbnail)?
   v.thumbnail:"https://i.ytimg.com/vi/"+v.id+"/hqdefault.jpg",
   ...curatedVideoMeta(v.id)
 }));
};

const STOP=new Set(["video","videos","about","show","watch","footage","documentary","scene","film","clips","episode","please","from","the","and","that"]);
const clean=(s:string)=>s.toLowerCase().replace(/[^a-z0-9 -]/g," ").trim().slice(0,64);
export async function GET(request:NextRequest){
 const rawQuery=request.nextUrl.searchParams.get("q")||"";
 // This endpoint is exclusively for short PUBLIC media subjects; never relay
 // private speech, email addresses, secrets or medical/account data to providers.
 if(rawQuery.length>120||/[ @][^ ]+@/.test(rawQuery)||/@|\b\d{6,}\b/.test(rawQuery)||
  /\b(?:password|passcode|private|confidential|medical|diagnosis|my address|my phone|account number)\b/i.test(rawQuery))
  return NextResponse.json({videos:[]},{headers:{"Cache-Control":"no-store"}});
 const q=clean(rawQuery);
 const namedPublicTitle=hudHudPublicMediaSubject(rawQuery);
 const sourceTitleMatches=(title:string)=>namedPublicTitle?
  hudHudMediaTitleMatchesCaption(title,namedPublicTitle):hudHudVideoIsRelevant(title,q,null);
 const expanded=request.nextUrl.searchParams.get("expand")==="1";
 const cacheKey=q+"|"+(expanded?"expanded":"standard");
 // Recheck exclusions BEFORE returning any cached results; moderators can
 // remove a video after its source preview was first discovered.
 const hidden=await excludedDeepWatchIds();
 if(!hidden)return NextResponse.json({videos:[],error:"Approved video roster unavailable"},
  {status:503,headers:{"Cache-Control":"private, no-store"}});
 const recent=cache.get(cacheKey);
 if(recent&&Date.now()-recent.time<120000)
  return NextResponse.json({videos:recent.videos.filter(video=>!hidden.has(video.videoId))});
 const prophetVideos=await prophetLookup(q,hidden);
 if(prophetVideos){
  cache.set(cacheKey,{time:Date.now(),videos:prophetVideos});
  return NextResponse.json({videos:prophetVideos},{headers:{"Cache-Control":"public, max-age=0, s-maxage=60"}});
 }
 const terms=q.split(/\s+/).filter(t=>t.length>=3&&!STOP.has(t)).slice(0,5);
 if(!terms.length)return NextResponse.json({videos:[]});
 const key=terms.sort((a,b)=>b.length-a.length)[0];
 const onlyShorts=/^(?:youtube\s+)?shorts?$/i.test(q);
 try{
  // This is a curated library; unapproved uploads never become AI media.
  let data:Array<{video_id:string|null;title:string|null;categories?:string[]|null;format?:string|null}>=[];
  try{
   const query=adminDb().from("islamic_video_registry")
    .select("video_id,title,categories,format").eq("status","approved");
   const result=onlyShorts?
    await query.in("format",["phone","short","shorts"]).limit(80):
    await query.ilike("title","%"+key.replace(/[%_]/g,"")+"%").limit(80);
   if(!result.error)data=result.data||[];
  }catch{/* Continue with the public video provider when DeepWatch is unavailable. */}
  // Include first-party curated DeepWatch phone-format Shorts too. Preserve
  // title-grounded matching; only an explicit general "Shorts" request
  // should return a title-agnostic catalog of short-form uploads.
  const verifiedCurated:ApprovedVideo[]=videoRegistry
   .filter(item=>!hidden.has(item.videoId)&&(onlyShorts?item.format==="phone":sourceTitleMatches(item.title)))
   .slice(0,5).map(item=>({
    videoId:item.videoId,title:item.title,source:"Approved DeepWatch",
    url:"https://www.youtube.com/watch?v="+item.videoId,
    thumbnail:"https://i.ytimg.com/vi/"+item.videoId+"/hqdefault.jpg",
    ...curatedVideoMeta(item.videoId)
   }));
  const dbVideos:ApprovedVideo[]=data.filter(row=>!hidden.has(row.video_id||"")).filter(row=>
   /^[A-Za-z0-9_-]{11}$/.test(row.video_id||"")&&typeof row.title==="string")
   .map(row=>{
    const title=clean(row.title||"");
    const score=terms.reduce((total,t)=>total+(title.includes(t)?1:0),0);
    return {row,score};
   }).filter(item=>onlyShorts?true:item.score>0&&sourceTitleMatches(item.row.title||""))
    .sort((a,b)=>b.score-a.score)
    .slice(0,5)
    .map(({row})=>({
     videoId:row.video_id as string,
     title:(row.title as string).slice(0,150),
     source:"Approved DeepWatch" as const,
     url:"https://www.youtube.com/watch?v="+row.video_id,
     thumbnail:"https://i.ytimg.com/vi/"+row.video_id+"/hqdefault.jpg",
     ...curatedVideoMeta(row.video_id as string),
     ...(row.format==="phone"||row.format==="short"||row.format==="shorts"||row.categories?.some(value=>/\bshorts?\b/i.test(value))||
      /#shorts?\b/i.test(row.title||"")?{format:"short" as const}:{})
    }));
  // Only if the curated library has no topical match, use strict-SafeSearch
  // web video results. We embed a real, source-linked YouTube upload; no fake
  // footage, invented timestamp, or claim of DeepWatch approval.
  const seenVerified=new Set<string>();
  const videos:ApprovedVideo[]=[...verifiedCurated,...dbVideos].filter(item=>{
   if(seenVerified.has(item.videoId))return false;
   seenVerified.add(item.videoId);return true;
  }).slice(0,5);
  const found=new Set(videos.map(video=>video.videoId));
  if(videos.length<5&&process.env.BRAVE_SEARCH_API_KEY){
   try{
    const endpoint=new URL("https://api.search.brave.com/res/v1/videos/search");
    endpoint.searchParams.set("q",q+" site:youtube.com");
    endpoint.searchParams.set("count","20");
    endpoint.searchParams.set("safesearch","strict");
    const response=await fetch(endpoint.toString(),{
     headers:{"Accept":"application/json","X-Subscription-Token":process.env.BRAVE_SEARCH_API_KEY},
     signal:AbortSignal.timeout(7000),cache:"no-store"
    });
    if(response.ok){
     const payload=await response.json() as {extra?:{might_be_offensive?:boolean};results?:Array<{
      title?:string;url?:string;search_operators_fallback?:boolean;
      video?:{requires_subscription?:boolean}
     }>};
     if(!payload.extra?.might_be_offensive){
      for(const item of payload.results||[]){
       if(item.search_operators_fallback||item.video?.requires_subscription)continue;
       const title=typeof item.title==="string"?item.title.slice(0,150):"";
       const text=clean(title);
       if(!title||!terms.some(t=>text.includes(t))||!sourceTitleMatches(title))continue;
       let videoId="";
       try{
        const parsed=new URL(item.url||"");
        if(!["youtube.com","www.youtube.com","m.youtube.com","youtu.be"].includes(parsed.hostname))continue;
        videoId=parsed.hostname==="youtu.be"?parsed.pathname.slice(1):
         parsed.searchParams.get("v")||parsed.pathname.match(/^\/(?:shorts|embed)\/([\w-]{11})/)?.[1]||"";
       }catch{continue}
       if(!/^[A-Za-z0-9_-]{11}$/.test(videoId)||found.has(videoId))continue;
       found.add(videoId);
       videos.push({
        videoId,title,source:"Brave Video Search",
        url:"https://www.youtube.com/watch?v="+videoId,
        thumbnail:"https://i.ytimg.com/vi/"+videoId+"/hqdefault.jpg"
       });
       if(videos.length>=5)break;
      }
     }
    }
   }catch{/* Missing provider access must never block HudHud's text answer. */}
  }

  // Secondary, opt-in search provider. YouTube's Data API quota is significant:
  // only use it for explicit video requests when relevant Brave/DeepWatch
  // matches are insufficient, never for automatic named-character previews.
  if(expanded&&videos.length<3&&process.env.YOUTUBE_DATA_API_KEY){
   try{
    const endpoint=new URL("https://www.googleapis.com/youtube/v3/search");
    endpoint.searchParams.set("part","snippet");
    endpoint.searchParams.set("type","video");
    endpoint.searchParams.set("q",rawQuery.trim().slice(0,100));
    endpoint.searchParams.set("maxResults","12");
    endpoint.searchParams.set("safeSearch","strict");
    endpoint.searchParams.set("videoEmbeddable","true");
    endpoint.searchParams.set("order","relevance");
    endpoint.searchParams.set("key",process.env.YOUTUBE_DATA_API_KEY);
    const response=await fetch(endpoint.toString(),{
     headers:{"Accept":"application/json"},cache:"no-store",
     signal:AbortSignal.timeout(6000)
    });
    if(response.ok){
     const payload=await response.json() as {items?:Array<{
      id?:{videoId?:string};snippet?:{title?:string;thumbnails?:{high?:{url?:string}}}
     }>};
     for(const entry of payload.items||[]){
      const videoId=entry.id?.videoId||"";
      const title=(entry.snippet?.title||"").replace(/&amp;/gi,"&").slice(0,150);
      if(!/^[A-Za-z0-9_-]{11}$/.test(videoId)||found.has(videoId)||
       !title||!sourceTitleMatches(title))continue;
      const thumb=entry.snippet?.thumbnails?.high?.url;
      found.add(videoId);
      videos.push({
       videoId,title,source:"YouTube Video Search",
       url:"https://www.youtube.com/watch?v="+videoId,
       thumbnail:typeof thumb==="string"&&/^https:\/\/i.ytimg.com\//.test(thumb)?
        thumb:"https://i.ytimg.com/vi/"+videoId+"/hqdefault.jpg"
      });
      if(videos.length>=5)break;
     }
    }
   }catch{/* Optional provider outage never blocks narration or other videos. */}
  }
  cache.set(cacheKey,{time:Date.now(),videos});
  if(cache.size>100)cache.delete(cache.keys().next().value!);
  return NextResponse.json({videos},{headers:{"Cache-Control":"public, max-age=0, s-maxage=60"}});
 }catch{
  return NextResponse.json({videos:[],error:"Approved videos unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
