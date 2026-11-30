/** Safe, editorially reviewed YouTube segments for HudHud story scenes.
 * Never infer clips from AI prose or accept an arbitrary embedding URL.
 * The upstream first-party editor must verify the quoted segment, rights,
 * content suitability, timing, and any associated Qur'an/hadith citations.
 */
/** Review of a source video is distinct from review of a *particular scene*.
 * Viewer-specified timestamps are permitted only from a first-party,
 * approved DeepWatch lookup and must not be represented as editorial fact. */
export type HudHudVideoClip={
 videoId:string;title:string;sourceUrl:string;startSeconds:number;endSeconds:number;
 caption?:string;
} & ({editorialReviewed:true;viewerTimestamp?:never}
 | {editorialReviewed:false;viewerTimestamp:true;captionMatched?:never}
 | {editorialReviewed:false;captionMatched:true;viewerTimestamp?:never});


export function approvedHudHudVideoClip(value:unknown):HudHudVideoClip|null{
 if(!value||typeof value!=="object")return null;
 // Validate untrusted API JSON against a flat candidate shape *before*
 // returning the mutually exclusive discriminated union.
 const clip=value as {videoId?:string;title?:string;sourceUrl?:string;
  startSeconds?:number;endSeconds?:number;editorialReviewed?:boolean;
  viewerTimestamp?:boolean;captionMatched?:boolean;caption?:string};
 const reviewed=clip.editorialReviewed===true&&clip.viewerTimestamp!==true&&clip.captionMatched!==true;
 const viewer=clip.editorialReviewed===false&&clip.viewerTimestamp===true&&clip.captionMatched!==true;
 const caption=clip.editorialReviewed===false&&clip.captionMatched===true&&clip.viewerTimestamp!==true;
 if(!(reviewed||viewer||caption)||typeof clip.videoId!=="string"
  ||!/^[A-Za-z0-9_-]{11}$/.test(clip.videoId))return null;
 if(typeof clip.title!=="string"||!clip.title.trim()||clip.title.length>150
  ||typeof clip.sourceUrl!=="string"||clip.sourceUrl.length>512)return null;
 if(typeof clip.startSeconds!=="number"||!Number.isFinite(clip.startSeconds)
  ||typeof clip.endSeconds!=="number"||!Number.isFinite(clip.endSeconds))return null;
 const start=clip.startSeconds,end=clip.endSeconds;
 if(start<0||!Number.isInteger(start)||!Number.isInteger(end)
  ||end<=start||end-start<2||end-start>45||end>43200)return null;
 try{
  const u=new URL(clip.sourceUrl);
  if(u.protocol!=="https:"||u.username||u.password||u.port)return null;
  const host=u.hostname.toLowerCase();
  const videoId=host==="youtu.be"?u.pathname.slice(1):
   host==="youtube.com"||host==="www.youtube.com"?
    u.pathname==="/watch"?u.searchParams.get("v"):
    u.pathname.startsWith("/shorts/")?u.pathname.split("/")[2]:null:null;
  if(videoId!==clip.videoId)return null;
 }catch{return null}
 if(clip.caption!==undefined&&(typeof clip.caption!=="string"||clip.caption.length>220))return null;
 return {videoId:clip.videoId,title:clip.title.trim(),sourceUrl:clip.sourceUrl,
  startSeconds:start,endSeconds:end,...(clip.editorialReviewed===true?{editorialReviewed:true as const}:{editorialReviewed:false as const,...(clip.viewerTimestamp===true?{viewerTimestamp:true as const}:{captionMatched:true as const})}),
  ...(clip.caption!==undefined?{caption:clip.caption}:{})};
}
