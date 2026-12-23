import {NextRequest,NextResponse} from "next/server";
import {adminDb} from "../../../../lib/stripe-unlocked";
import {videoRegistry} from "../../../components/videoRegistry";
import {suggestedDeepWatchCaptionMoment} from "../../../lib/hudhud-deepwatch-captions";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const noCache={"Cache-Control":"private, no-store"};
type MomentReply={
 status:"clip"|"unmatched";videoId?:string;title?:string;
 startSeconds?:number;endSeconds?:number;source?: "caption"|"viewer"|"catalog";
 note?:string;
};
const respond=(value:MomentReply,status=200)=>NextResponse.json(value,{status,headers:noCache});
const sensitive=/@|\b(?:password|passcode|private|confidential|medical|diagnosis|account|email|phone|credit card|my address|my family)\b/i;
/**
 * Only look for a short excerpt INSIDE a confirmed first-party approved
 * DeepWatch video. Never invent a timestamp or ask YouTube to "find a moment".
 * Transcript evidence is speech evidence, NOT verification of filmed events.
 */
export async function POST(req:NextRequest){
 let raw:unknown;
 try{raw=await req.json()}catch{return respond({status:"unmatched"},400)}
 if(!raw||typeof raw!=="object")return respond({status:"unmatched"},400);
 const body=raw as {videoId?:unknown;hint?:unknown;manualStartSeconds?:unknown};
 const id=body.videoId;
 if(typeof id!=="string"||!/^[A-Za-z0-9_-]{11}$/.test(id))
  return respond({status:"unmatched"},400);
 const hint=typeof body.hint==="string"?body.hint.trim():"";
 if(hint.length>160||sensitive.test(hint))return respond({status:"unmatched"},400);
 const item=videoRegistry.find(video=>video.videoId===id);
 let catalog:{video_id:string;title:string;duration_seconds?:number|null}|null=null;
 try{
  const db=adminDb();
  const [rows,hidden]=await Promise.all([
   db.from("islamic_video_registry")
    .select("video_id,title,duration_seconds")
    .eq("video_id",id).eq("status","approved").limit(1),
   db.from("admin_video_roster_exclusions")
    .select("item_id").eq("source","islamic_video_registry").eq("item_id",id).limit(1)
  ]);
  // An exclusion check failure must not expose an administratively hidden
  // video, even if its title appears in the static curated registry.
  if(hidden.error)return respond({status:"unmatched"},503);
  if((hidden.data||[]).length)return respond({status:"unmatched"});
  if(!rows.error)catalog=(rows.data||[])[0]||null;
 }catch{return respond({status:"unmatched"},503)}
 if(!item&&!catalog)return respond({status:"unmatched"});
 const title=(catalog?.title||item?.title||"Approved DeepWatch source").slice(0,150);
 const duration=typeof catalog?.duration_seconds==="number"&&
  Number.isFinite(catalog.duration_seconds)?catalog.duration_seconds:null;
 const manual=body.manualStartSeconds;
 if(manual!==undefined){
  if(typeof manual!=="number"||!Number.isInteger(manual)||manual<0||manual>43169||
   duration!==null&&manual+15>duration)return respond({status:"unmatched"},400);
  return respond({status:"clip",videoId:id,title,startSeconds:manual,
   endSeconds:manual+15,source:"viewer",
   note:"This excerpt starts at the time you selected. The scene itself has not been editorially verified."});
 }
 // Use an explicitly saved curated window only as its source-defined preview.
 // This does not assert that the window illustrates any specific narration.
 const start=Math.floor(item?.startSeconds||0);
 const end=item?.endSeconds;
 if(!hint&&typeof end==="number"&&Number.isInteger(end)&&end-start>=3&&end-start<=45)
  return respond({status:"clip",videoId:id,title,startSeconds:start,
   endSeconds:end,source:"catalog",
   note:"DeepWatch-curated preview window; no claim that it depicts the requested scene."});
 if(hint.split(/\s+/).length<3)return respond({status:"unmatched",videoId:id,title});
 try{
  const {data,error}=await adminDb().from("video_word_captions")
   .select("word,start_seconds,end_seconds")
   .eq("video_id",id).order("word_index",{ascending:true}).limit(5000);
  if(error||!Array.isArray(data)||!data.length)return respond({status:"unmatched",videoId:id,title});
  const matched=suggestedDeepWatchCaptionMoment(hint,data);
  if(!matched||duration!==null&&matched.endSeconds>duration)
   return respond({status:"unmatched",videoId:id,title});
  return respond({status:"clip",videoId:id,title,
   startSeconds:matched.startSeconds,endSeconds:matched.endSeconds,
   source:"caption",
   note:"Possible match in approved DeepWatch speech captions. The filmed event has not been independently verified."});
 }catch{return respond({status:"unmatched",videoId:id,title})}
}
