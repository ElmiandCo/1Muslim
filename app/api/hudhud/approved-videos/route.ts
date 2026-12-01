import {NextRequest,NextResponse} from "next/server";
import {adminDb} from "../../../../lib/stripe-unlocked";

export const runtime="nodejs";
export const dynamic="force-dynamic";
type ApprovedVideo={videoId:string;title:string;source:"Approved DeepWatch"|"Brave Video Search";url:string;thumbnail:string};
const cache=new Map<string,{time:number;videos:ApprovedVideo[]}>();
const STOP=new Set(["video","videos","about","show","watch","footage","documentary","scene","film","clips","episode","please","from","the","and","that"]);
const clean=(s:string)=>s.toLowerCase().replace(/[^a-z0-9 -]/g," ").trim().slice(0,64);
export async function GET(request:NextRequest){
 const q=clean(request.nextUrl.searchParams.get("q")||"");
 const terms=q.split(/\s+/).filter(t=>t.length>=3&&!STOP.has(t)).slice(0,5);
 if(!terms.length)return NextResponse.json({videos:[]});
 const key=terms.sort((a,b)=>b.length-a.length)[0];
 const cached=cache.get(q);
 if(cached&&Date.now()-cached.time<120000)return NextResponse.json({videos:cached.videos});
 try{
  // This is a curated library; unapproved uploads never become AI media.
  let data:Array<{video_id:string|null;title:string|null}>=[];
  try{
   const result=await adminDb().from("islamic_video_registry")
    .select("video_id,title").eq("status","approved")
    .ilike("title","%"+key.replace(/[%_]/g,"")+"%").limit(80);
   if(!result.error)data=result.data||[];
  }catch{/* Continue with the public video provider when DeepWatch is unavailable. */}
  const videos:ApprovedVideo[]=data.filter(row=>
   /^[A-Za-z0-9_-]{11}$/.test(row.video_id||"")&&typeof row.title==="string")
   .map(row=>{
    const title=clean(row.title||"");
    const score=terms.reduce((total,t)=>total+(title.includes(t)?1:0),0);
    return {row,score};
   }).filter(item=>item.score>0)
    .sort((a,b)=>b.score-a.score)
    .slice(0,5)
    .map(({row})=>({
     videoId:row.video_id as string,
     title:(row.title as string).slice(0,150),
     source:"Approved DeepWatch" as const,
     url:"https://www.youtube.com/watch?v="+row.video_id,
     thumbnail:"https://i.ytimg.com/vi/"+row.video_id+"/hqdefault.jpg"
    }));
  // Only if the curated library has no topical match, use strict-SafeSearch
  // web video results. We embed a real, source-linked YouTube upload; no fake
  // footage, invented timestamp, or claim of DeepWatch approval.
  if(!videos.length&&process.env.BRAVE_SEARCH_API_KEY){
   try{
    const endpoint=new URL("https://api.search.brave.com/res/v1/videos/search");
    endpoint.searchParams.set("q",q+" site:youtube.com");
    endpoint.searchParams.set("count","12");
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
      const found=new Set<string>();
      for(const item of payload.results||[]){
       if(item.search_operators_fallback||item.video?.requires_subscription)continue;
       const title=typeof item.title==="string"?item.title.slice(0,150):"";
       const text=clean(title);
       if(!title||!terms.some(t=>text.includes(t)))continue;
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
       if(videos.length>=3)break;
      }
     }
    }
   }catch{/* Missing provider access must never block HudHud's text answer. */}
  }
  cache.set(q,{time:Date.now(),videos});
  if(cache.size>100)cache.delete(cache.keys().next().value!);
  return NextResponse.json({videos},{headers:{"Cache-Control":"public, max-age=0, s-maxage=60"}});
 }catch{
  return NextResponse.json({videos:[],error:"Approved videos unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
