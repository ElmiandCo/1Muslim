import {createClient} from "../../utils/supabase/client";
import {deepwatchCatalog} from "../deepwatch/catalog";
import {approvedPlayback} from "../lib/hudhud-approved-playback";
import {rankCinema,variants,type CinemaQuery,type CinemaTitle} from "../lib/hudhud-cinema";

type Row={
 video_id:string;title:string;categories:string[]|null;genres:string[]|null;content_type:string|null;
 thumbnail_url:string|null;cover_url:string|null;duration_seconds:number|null;
};
export const posterFor=(id:string)=>"https://i.ytimg.com/vi/"+id+"/hqdefault.jpg";
function artwork(row:Row){
 for(const value of [row.cover_url,row.thumbnail_url]){
  if(!value)continue;
  try{
   const image=new URL(value);
   if(image.protocol==="https:"&&(
    (/^(?:i\d?\.ytimg\.com|img\.youtube\.com)$/.test(image.hostname)&&image.pathname.split("/")[2]===row.video_id)||
    (image.origin===process.env.NEXT_PUBLIC_SUPABASE_URL&&image.pathname.startsWith("/storage/v1/object/public/"))
   ))return image.href;
  }catch{/* Use this title's own provider thumbnail. */}
 }
 return posterFor(row.video_id);
}
const source=(videoId:string)=>({source:"Approved DeepWatch" as const,videoId,url:"https://www.youtube.com/watch?v="+videoId});
async function exclusions(signal:AbortSignal){
 const response=await fetch("/api/deepwatch/exclusions",{signal,cache:"no-store"});
 if(!response.ok)throw Error("Exclusions unavailable");
 const rows=await response.json();
 if(!Array.isArray(rows))throw Error("Unverified exclusions");
 return new Set<string>(rows.map(row=>row.item_id));
}

// Only normalized topic tokens or fixed category filters leave the device.
// The public registry uses the same approval policy as the DeepWatch hub.
function criteria({terms,kind}:CinemaQuery){
 if(terms.length){
  const anchor=[...terms].sort((a,b)=>b.length-a.length).find(t=>!["islam","prophet","history"].includes(t))||terms[0];
  const clauses=variants(anchor).map(t=>"title.ilike.%"+t+"%");
  if(terms.includes("history"))clauses.push("categories.cs.{Historical series}","categories.cs.{Seerah}","title.ilike.%history%");
  if(terms.includes("kids"))clauses.push("content_type.eq.kids");
  return clauses.join(",");
 }
 switch(kind){
  case "documentary":return "content_type.eq.documentary,title.ilike.%documentar%,categories.cs.{Documentaries}";
  case "movie":return "content_type.eq.movie,title.ilike.%movie%,title.ilike.%film%,categories.cs.{Movies}";
  case "series":return "content_type.in.(episode,series),title.ilike.%episode%,categories.cs.{Series}";
  case "education":return "content_type.eq.education,categories.cs.{education},title.ilike.%lesson%";
 }
}
export async function recommendations(query:CinemaQuery,signal:AbortSignal,like?:CinemaTitle){
 const filter=criteria(query);
 const approved=createClient().from("islamic_video_registry")
  .select("video_id,title,categories,genres,content_type,thumbnail_url,cover_url,duration_seconds")
  .eq("status","approved").eq("format","full");
 const [hidden,registry]=await Promise.all([
  exclusions(signal),
  (filter?approved.or(filter):approved).limit(120).abortSignal(signal)
 ]);
 signal.throwIfAborted();
 const curated:CinemaTitle[]=deepwatchCatalog.filter(v=>v.category!=="Live").map(v=>({
  ...source(v.videoId),title:v.title,tags:v.categories||[v.category],kind:v.category,
  poster:posterFor(v.videoId),startSeconds:v.startSeconds,endSeconds:v.endSeconds,curated:true
 }));
 const rows:CinemaTitle[]=((registry.data||[]) as Row[]).map(row=>({
  ...source(row.video_id),title:row.title||"",tags:[...row.categories||[],...row.genres||[]],
  kind:row.content_type||"",poster:artwork(row),duration:row.duration_seconds||undefined,
  startSeconds:0,endSeconds:null,curated:false
 }));
 const results=rankCinema([...curated,...rows],query,hidden,like);
 if(!results.length&&registry.error)throw Error("Catalog unavailable");
 return results;
}

// Refresh approval on every selection. A cached poster cannot authorize a player.
async function canPlay(title:CinemaTitle,signal:AbortSignal){
 if(!approvedPlayback(title)||(await exclusions(signal)).has(title.videoId))return false;
 if(title.curated)return deepwatchCatalog.some(v=>v.videoId===title.videoId);
 const {data}=await createClient().from("islamic_video_registry").select("video_id")
  .eq("status","approved").eq("format","full").eq("video_id",title.videoId).abortSignal(signal).maybeSingle();
 return data?.video_id===title.videoId;
}
export async function catalogDescription(id:string,signal:AbortSignal){
 const {data}=await createClient().from("islamic_video_registry").select("description")
  .eq("status","approved").eq("video_id",id).abortSignal(signal).maybeSingle();
 return data?.description as string|undefined;
}

export async function playbackAccess(item:CinemaTitle,signal:AbortSignal){
 const [allowed,member]=await Promise.all([
  canPlay(item,signal),
  createClient().auth.getUser().then(({data,error})=>!error&&!!data.user).catch(()=>false)
 ]);
 return allowed?{member}:null;
}
