import {NextRequest,NextResponse} from "next/server";
import {adminDb} from "../../../../lib/stripe-unlocked";

export const runtime="nodejs";
export const dynamic="force-dynamic";
type ApprovedVideo={videoId:string;title:string;source:"Approved DeepWatch";url:string;thumbnail:string};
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
  const {data,error}=await adminDb().from("islamic_video_registry")
   .select("video_id,title,categories").eq("status","approved")
   .ilike("title","%"+key.replace(/[%_]/g,"")+"%").limit(80);
  if(error)throw error;
  const videos=(data||[]).filter(row=>
   /^[A-Za-z0-9_-]{11}$/.test(row.video_id||"")&&typeof row.title==="string")
   .map(row=>{
    const title=clean(row.title);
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
  cache.set(q,{time:Date.now(),videos});
  if(cache.size>100)cache.delete(cache.keys().next().value!);
  return NextResponse.json({videos},{headers:{"Cache-Control":"public, max-age=0, s-maxage=60"}});
 }catch{
  return NextResponse.json({videos:[],error:"Approved videos unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
