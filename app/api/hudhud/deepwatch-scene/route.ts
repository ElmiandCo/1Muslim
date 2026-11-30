import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {videoRegistry} from "../../../components/videoRegistry";
import {parseHudHudDeepWatchIntent,episodeFromTitle,rankDeepWatchCandidates,type DeepWatchCandidate}
 from "../../../lib/hudhud-deepwatch-intent";
import {approvedHudHudVideoClip} from "../../../lib/hudhud-video-scene";
import {suggestedDeepWatchCaptionMoment} from "../../../lib/hudhud-deepwatch-captions";

export const dynamic="force-dynamic";
const noCache={"Cache-Control":"private, no-store"};

type CatalogRow={
 video_id:string;title:string;canonical_title?:string|null;episode_number?:number|null;
 duration_seconds?:number|null;status?:string;
};
function safeQueryTerm(value:string):string{
 return (value.toLowerCase().match(/[a-z0-9]{4,}/g)||[]).sort((a,b)=>b.length-a.length)[0]?.slice(0,45)||"";
}
function sourceCandidate(videoId:string,title:string,episode:number|null,durationSeconds:number|null,
 origin:DeepWatchCandidate["origin"]):DeepWatchCandidate{
 return {videoId,title,episode,durationSeconds,origin};
}
/** No model, page data or user-selected source URL may impersonate a reviewed
 * clip. Only public approved DeepWatch catalog rows and local curated registry
 * may be offered. Timestamp clips require the viewer's *explicit* time.
 */
export async function POST(request:NextRequest){
 let raw:unknown;
 try{raw=await request.json()}catch{
  return NextResponse.json({error:"Invalid request"},{status:400,headers:noCache});
 }
 const message=(raw&&typeof raw==="object"&&"message" in raw&&(raw as {message:unknown}).message);
 if(typeof message!=="string"||message.length>300)
  return NextResponse.json({error:"Request too long"},{status:400,headers:noCache});
 const intent=parseHudHudDeepWatchIntent(message);
 if(!intent)return NextResponse.json({error:"Please ask HudHud to play a DeepWatch scene or episode."},{status:400,headers:noCache});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return NextResponse.json({error:"DeepWatch catalog is not available."},{status:503,headers:noCache});
 const term=safeQueryTerm(intent.series);
 if(!term)return NextResponse.json({error:"Give the name of the series."},{status:400,headers:noCache});
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const results=await Promise.all([
  db.from("islamic_video_registry")
   .select("video_id,title,canonical_title,episode_number,duration_seconds,status")
   .eq("status","approved").or("title.ilike.%"+term+"%,canonical_title.ilike.%"+term+"%")
   .limit(100),
  db.from("admin_video_roster_exclusions").select("item_id")
   .eq("source","islamic_video_registry").limit(10000)
 ]);
 if(results.some(result=>result.error)){
  return NextResponse.json({error:"Could not safely verify approved DeepWatch videos."},
   {status:503,headers:noCache});
 }
 const hidden=new Set((results[1].data||[]).map(x=>String(x.item_id)));
 const curated=videoRegistry.filter(v=>v.format==="desktop"&&!hidden.has(v.videoId))
  .map(v=>sourceCandidate(v.videoId,v.title,episodeFromTitle(v.title),null,"registry"));
 const catalog=(results[0].data||[]) as CatalogRow[];
 const approved=catalog.filter(v=>v.status==="approved"&&!hidden.has(v.video_id))
  .map(v=>sourceCandidate(v.video_id,
   v.canonical_title&&v.episode_number?
    v.canonical_title+" · Episode "+v.episode_number+" — "+v.title:v.title,
   v.episode_number??episodeFromTitle(v.title),v.duration_seconds??null,"approved-catalog"));
 const byId=new Map<string,DeepWatchCandidate>();
 for(const video of [...curated,...approved])byId.set(video.videoId,video);
 const ranked=rankDeepWatchCandidates(intent,[...byId.values()]);
 const exact=intent.episode===null?ranked:
  ranked.filter(row=>row.episode===intent.episode);
 const items=(exact.length?exact:ranked).slice(0,4).map(video=>({
  title:video.title,videoId:video.videoId,episode:video.episode,
  href:"/deepwatch?video="+encodeURIComponent(video.videoId)
 }));
 const unavailableTitle=intent.episode===null?"": " episode "+intent.episode;
 const target=exact.length===1?exact[0]:null;
 const timestamp=intent.requestedSecond;
 if(target&&timestamp!==null){
  const duration=target.durationSeconds;
  if(duration!==null&&timestamp+3>=duration){
   return NextResponse.json({status:"needs-time",candidates:items,
    reply:"That timestamp is beyond the approved DeepWatch episode. Choose an earlier time."},
    {headers:noCache});
  }
  const end=Math.min(timestamp+intent.durationSeconds,duration!==null?duration:43200);
  const clip=approvedHudHudVideoClip({
   videoId:target.videoId,title:target.title,
   sourceUrl:"https://www.youtube.com/watch?v="+encodeURIComponent(target.videoId),
   startSeconds:timestamp,endSeconds:end,editorialReviewed:false,viewerTimestamp:true,
   caption:"This is the time you selected, not an independently verified event match."
  });
  if(!clip)return NextResponse.json({error:"Invalid clip interval"},{status:422,headers:noCache});
  return NextResponse.json({status:"clip",clip,candidates:items,
   reply:"I found the DeepWatch episode and will play the exact time you chose. Was that the scene you meant?"},
   {headers:noCache});
 }
 // Optional caption-search hints use ONLY timestamps of words already
 // stored against this approved DeepWatch video. Captions alone cannot
 // establish which historical event a picture depicts: display uncertainty.
 if(target&&timestamp===null&&intent.moment){
  const {data:words,error:captionError}=await db.from("video_word_captions")
   .select("word,start_seconds,end_seconds").eq("video_id",target.videoId)
   .order("word_index",{ascending:true}).limit(5000);
  if(!captionError&&Array.isArray(words)&&words.length>0){
   const suggested=suggestedDeepWatchCaptionMoment(intent.moment,words);
   const max=target.durationSeconds??43200;
   if(suggested&&suggested.startSeconds+3<max){
    const end=Math.min(suggested.endSeconds,max);
    const clip=approvedHudHudVideoClip({
     videoId:target.videoId,title:target.title,
     sourceUrl:"https://www.youtube.com/watch?v="+encodeURIComponent(target.videoId),
     startSeconds:suggested.startSeconds,endSeconds:end,
     editorialReviewed:false,captionMatched:true,
     caption:"Possible match based on source captions. The depicted event has not been independently checked."
    });
    if(clip){
     return NextResponse.json({status:"clip",clip,candidates:items,
      reply:"These approved DeepWatch captions suggest a possible moment. I will play a short excerpt, then ask you to confirm whether it was the right scene."},
      {headers:noCache});
    }
   }
  }
 }
 let reply:string;
 if(intent.episode!==null&&!exact.length){
  reply="I couldn't confirm "+intent.series+unavailableTitle+" in approved DeepWatch. I won't substitute another episode. Check these related titles or give the exact video.";
 }else if(exact.length===0){
  reply="I couldn't find that series in approved DeepWatch. Try the exact show title.";
 }else if(exact.length>1){
  reply="I found multiple matching DeepWatch episodes. Choose one by its title or number so I don't play the wrong scene.";
 }else if(intent.moment){
  reply="I found "+target!.title+", but I don't have a verified timestamp for that specific event. Please tell me the time, for example 12:40, and I'll play a short section and ask if it was correct.";
 }else{
  reply="I found "+target!.title+". Tell me a timestamp like 12:40 for a short clip, or open the full episode in DeepWatch.";
 }
 return NextResponse.json({status:exact.length===1?"needs-time":"choices",reply,candidates:items},
  {headers:noCache});
}
