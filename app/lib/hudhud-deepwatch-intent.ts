/** HudHud -> DeepWatch: explicit spoken/typed video scene intent only.
 * Never hallucinate an event location in an episode without reviewed indexing.
 */
export type HudHudDeepWatchIntent={
 series:string;episode:number|null;moment:string|null;
 requestedSecond:number|null;durationSeconds:number;
};
const normalize=(value:string)=>value.toLowerCase().normalize("NFKD")
 .replace(/[\u0300-\u036f]/g,"").replace(/[’']/g,"")
 .replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ");
export function parseHudHudDeepWatchIntent(input:string):HudHudDeepWatchIntent|null{
 if(typeof input!=="string"||input.length>300)return null;
 const clean=input.trim().replace(/^(?:hey|okay|ok|hi)[,\s]+/i,"")
  .replace(/^hud\s*[- ]?hud[,\s:]*/i,"")
  .replace(/^(?:please\s+)?(?:can|could|would|will)\s+you\s+/i,"")
  .replace(/^please\s+/i,"");
 if(!/^(?:play|show(?:\s+me)?|find|pull\s+up|take\s+me\s+to)\s+/i.test(clean))return null;
 if(!/\b(?:deepwatch|episode|ep\.?\s*\d+|scene|clip|part\s+of|moment\s+from|video)\b/i.test(clean))return null;
 const withoutVerb=clean.replace(/^(?:play|show(?:\s+me)?|find|pull\s+up|take\s+me\s+to)\s+/i,"")
  .replace(/^(?:that|the|a)\s+(?:scene|clip|moment|part|video)\s+(?:from|of|in)\s+/i,"")
  .replace(/^deepwatch\s+(?:scene|video|episode|clip)?\s*(?:from|of|in)?\s*/i,"");
 const time=/\b(?:at|from|starting\s+at)\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\b/i.exec(withoutVerb);
 const requestedSecond=time?time[3]!==undefined?
  Number(time[1])*3600+Number(time[2])*60+Number(time[3]):
  Number(time[1])*60+Number(time[2]):null;
 if(requestedSecond!==null&&(requestedSecond<0||requestedSecond>43199
  ||Number(time![2])>59||time![3]!==undefined&&Number(time![3])>59))return null;
 const duration=/\b(?:for|lasting)\s+(\d{1,2})\s*(?:s|sec|seconds?)\b/i.exec(withoutVerb);
 const durationSeconds=Math.max(3,Math.min(30,duration?Number(duration[1]):12));
 const episodeMatch=/\b(?:episode|ep\.?)\s*#?\s*(\d{1,3})\b/i.exec(withoutVerb);
 const episode=episodeMatch?Number(episodeMatch[1]):null;
 if(episode!==null&&(episode<1||episode>999))return null;
 const momentMatch=/\b(?:where|when|in\s+which)\s+(.{4,140})$/i.exec(withoutVerb);
 const moment=momentMatch?momentMatch[1].replace(/[.!?]+$/,"").trim():null;
 let series=withoutVerb
  .replace(/\b(?:at|from|starting\s+at)\s+\d{1,2}:\d{2}(?::\d{2})?/gi," ")
  .replace(/\b(?:for|lasting)\s+\d{1,2}\s*(?:s|sec|seconds?)\b/gi," ")
  .replace(/\b(?:where|when|in\s+which)\s+.+$/i," ")
  .replace(/\b(?:episode|ep\.?)\s*#?\s*\d{1,3}\b/gi," ")
  .replace(/\b(?:in|from|of|on)\s+the\s+\b/gi," ")
  .replace(/\b(?:scene|clip|part|video|the|that|a|an|deepwatch)\b/gi," ")
  .replace(/\s+/g," ").trim().slice(0,90);
 // O Messenger, Messengers, and title fragments are preserved for ranking.
 if(!series||normalize(series).length<3)return null;
 return {series,episode,moment,requestedSecond,durationSeconds};
}
export type DeepWatchCandidate={
 videoId:string;title:string;episode:number|null;durationSeconds:number|null;
 origin:"registry"|"approved-catalog";
};
export function rankDeepWatchCandidates(intent:HudHudDeepWatchIntent,candidates:DeepWatchCandidate[]):DeepWatchCandidate[]{
 const words=normalize(intent.series).split(" ").filter(w=>w.length>2).map(w=>w.replace(/s$/,""));
 if(!words.length)return [];
 const ranked=candidates.filter(x=>/^[\w-]{11}$/.test(x.videoId))
  .map(candidate=>{
   const title=normalize(candidate.title),parts=title.split(" ");
   const matching=words.filter(word=>parts.some(part=>part===word||part.replace(/s$/,"")===word)).length;
   const episodeMatch=intent.episode===null?true:candidate.episode===intent.episode;
   const isSeriesMatch=matching===words.length;
   return {candidate,score:(isSeriesMatch?50:0)+matching*12+(episodeMatch&&intent.episode!==null?60:0)
     +(candidate.origin==="approved-catalog"?8:0)+(title.startsWith(normalize(intent.series))?10:0),
     match:isSeriesMatch};
  }).filter(x=>x.match).sort((a,b)=>b.score-a.score);
 return ranked.slice(0,6).map(x=>x.candidate);
}
export function episodeFromTitle(title:string):number|null{
 const match=/\b(?:ep(?:isode)?\.?\s*#?\s*|\bep)(\d{1,3})\b/i.exec(title);
 return match?Number(match[1]):null;
}
