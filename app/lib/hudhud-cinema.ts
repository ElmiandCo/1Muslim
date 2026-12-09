/** Commands are evaluated only on an explicit submission or a final voice result. */
export type CinemaKind="movie"|"documentary"|"series"|"education";
export type CinemaQuery={terms:string[];kind?:CinemaKind};
type Command={type:"close"|"pause"|"resume"|"similar"|"more"|"previous"}|
 {type:"play"|"describe";index:number}|{type:"discover";text:string;more:boolean};

const formats:Record<CinemaKind,RegExp>={
 documentary:/\b(?:documentar(?:y|ies)|docuseries)\b/,
 movie:/\b(?:movies?|films?)\b/,
 series:/\b(?:series|episodes?|tv shows?|seasons?)\b|\bep\s?\d+/,
 education:/\b(?:educational|education|lessons?|lectures?|learn|explained|tutorials?)\b/
};
const clean=(text:string)=>text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"")
 .replace(/['’]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim()
 .replace(/\bdeep watch\b/g,"deepwatch");
// Recognition may give us "Hey, show me movies from Deep Watch" without
// a wake name. Strip the same lead-in for routing and catalog matching.
const requestText=(text:string)=>clean(text)
 .replace(/^(?:(?:hey|hi|hello|hud ?hud|please|could you|can you|would you) )+/,"")
 .replace(/ please$/,"");
export function cinemaCommand(words:string):Command|null{
 const s=requestText(words);
 if(/^(?:close (?:deepwatch|the player|the movie)|go back(?: to (?:our|the) conversation)?|continue explaining|hide (?:the )?recommendations|dismiss deepwatch)$/.test(s))return {type:"close"};
 if(/^(?:pause|stop) (?:the |this )?(?:movie|film|episode|video|documentary|player)$/.test(s))return {type:"pause"};
 if(/^(?:resume|play) (?:the |this )?(?:movie|film|episode|video|documentary)$/.test(s))return {type:"resume"};
 if(/^(?:recommend|show me|find) something similar$|^(?:show me )?more like (?:this|that)$/.test(s))return {type:"similar"};
 if(/^(?:(?:show me |see )?more|next (?:page|recommendations))$/.test(s))return {type:"more"};
 if(/^previous (?:page|recommendations)$/.test(s))return {type:"previous"};
 const choice=/^(play|watch|start|what is|whats|tell me about|describe) (?:the )?(first|second|third|fourth|1st|2nd|3rd|4th|[1-4])(?: (?:one|movie|film|video|episode|documentary|show|poster|title))?(?: about)?$/.exec(s);
 if(choice){
  const n=["first","second","third","fourth"].indexOf(choice[2]);
  return {type:/^(play|watch|start)$/.test(choice[1])?"play":"describe",index:n<0?parseInt(choice[2],10)-1:n};
 }
 // Keep explicit app navigation, photos of posters, and general movie questions intact.
 if(/\b(?:trailers?|posters?|photos?|images?|pictures?|no videos?|without videos?|dont|never|music)\b/.test(s))return null;
 const media=/\b(?:deepwatch|movies?|films?|videos?|documentar(?:y|ies)|series|episodes?|tv shows?|recommendations?)\b/;
 if(media.test(s)&&(/^(?:show(?: me| us)?|recommend|suggest|find|search for|give me|watch|play|list|i (?:want|would like) (?:to watch |to see )?|do you have|are there|what (?:movies|films|videos|documentaries|series)|any)\b/.test(s)||
  /^(?:deepwatch |movies? (?:on|about) |documentar(?:y|ies) |videos? (?:on|about) )/.test(s)||
  /^(?:deepwatch|movies|films|videos|documentaries|educational videos|series)$/.test(s))&&
  (!/\brecommendations?\b/.test(s)||/\b(?:deepwatch|movie|video|film|documentary)\b/.test(s)))
  return {type:"discover",text:words,more:/\bmore\b/.test(s)};
 return null;
}

const noise=new Set(("a an the is are was were of in about on for by with to from and or at that this it there those these our their me my i us you we how when where why who what tell explain give learn want would like see do does have some any more related similar something available best top good great new popular most recommended recommend recommendations recommendation suggest find show search list play watch deepwatch please can could should movie movies films film videos video episode episodes season series tv documentary documentaries docuseries education educational content today now life story stories also watchable").split(" "));
const synonyms:Record<string,string[]>={
 ibrahim:["ibrahim","abraham"],musa:["musa","moses"],yusuf:["yusuf","joseph"],
 yunus:["yunus","jonah"],sulayman:["sulayman","solomon"],isa:["isa","jesus"],
 nuh:["nuh","nooh","noah"],muhammad:["muhammad","mohammed","mohammad"],
 prophet:["prophet","prophets","messenger"],islam:["islamic","islam","muslim","muslims"],
 history:["history","historical","civilization","civilizations","seerah","sirah"],
 salah:["salah","prayer","salat"],judgment:["judgement","judgment"],kids:["children","kids","kid"]
};
export const variants=(term:string)=>Object.hasOwn(synonyms,term)?synonyms[term]:[term];
const canonical=new Map(Object.entries(synonyms).flatMap(([key,list])=>list.map(s=>[s,key] as const)));
const tokens=(s:string)=>clean(s).split(" ").map(t=>canonical.get(t)||t);
export function cinemaQuery(text:string,context?:CinemaQuery):CinemaQuery|null{
 if(!text||text.length>200||/@|\d{6}|\b(password|private|confidential|address|phone|account|diagnosis|medical|passcode|email)\b/i.test(text))return null;
 const s=requestText(text);
 const kind=(Object.keys(formats) as CinemaKind[]).find(k=>formats[k].test(s));
 const terms=[...new Set(tokens(s).filter(t=>t.length>1&&!noise.has(t)))];
 if(terms.length>7||terms.some(t=>t.length>40))return null; // Never match a fragment of a long, unrelated utterance.
 if(!terms.length&&context)return {terms:context.terms,kind:kind||context.kind};
 if(terms.length||kind)return {terms,kind};
 // A broad browse is valid only for an explicit media request. Preserve
 // the privacy and length checks above and never broaden a named subject.
 return /\b(?:videos?|deepwatch)\b/.test(s)&&cinemaCommand(text)?.type==="discover"?{terms:[]}:null;
}

export type CinemaTitle={
 videoId:string;title:string;tags:string[];poster:string;kind:string;source:"Approved DeepWatch";
 url:string;startSeconds:number;endSeconds:number|null;curated:boolean;duration?:number;
};
export function rankCinema(items:CinemaTitle[],query:CinemaQuery,hidden:Set<string>,like?:CinemaTitle){
 const seen=new Set<string>();
 const context=like?new Set(tokens(like.title).filter(t=>!noise.has(t)&&t.length>2)):null;
 return items.flatMap(item=>{
  const {videoId:id,title,tags}=item;
  if(!/^[\w-]{11}$/.test(id)||!title.trim()||seen.has(id)||hidden.has(id)||id===like?.videoId||
     item.source!=="Approved DeepWatch"||item.url!=="https://www.youtube.com/watch?v="+id)return [];
  const name=clean(title),meta=clean([...tags,item.kind].join(" "));
  const all=name+" "+meta;
  if(/\b(?:shorts?|livestream|live stream|scary|trailer|teaser|explicit|age restricted)\b/.test(all)||
   /^(?:video|episode|movie|short) \d+$/.test(name))return [];
  if(query.kind&&!formats[query.kind].test(all))return [];
  const titleWords=new Set(tokens(title.replace(/one islam productions|theislamiccinema/ig,""))),tagWords=new Set(tokens(meta.replace(/one islam productions/g,"")));
  if(tagWords.has("prophet")||titleWords.has("prophet"))tagWords.add("islam");
  // Require the entire subject, even if another title shares one popular word.
  // A publisher's name alone is not evidence of subject matter.
  if(!query.terms.every(t=>titleWords.has(t)||tagWords.has(t)))return [];
  if(query.terms.includes("history")&&!titleWords.has("history")&&
    !/\b(?:seerah|sirah|islamic history|islamic civilization)\b/.test(all))return [];
  if(query.terms.length&&!query.terms.some(t=>titleWords.has(t))&&
   !query.terms.every(t=>["education","kids","islam","history","prophet"].includes(t)))return [];
  if(query.terms.includes("prophet")&&!/\b(?:prophets?|messenger|seerah|sirah)\b/.test(all))return [];
  const shared=context?[...titleWords].filter(w=>context.has(w)&&!["full","part","english","animated","official","episode","one","productions"].includes(w)).length:0;
  const common=like?tags.filter(tag=>like.tags.includes(tag)&&!formats.movie.test(clean(tag))&&!formats.series.test(clean(tag))).length:0;
  if(like&&!shared&&!common&&!query.terms.length)return [];
  seen.add(id);
  const score=query.terms.reduce((n,t)=>n+(titleWords.has(t)?10:2),0)+
   (query.kind&&formats[query.kind].test(name)?4:0)+shared*4+common*2+(item.curated?1:0);
  return [{item,score}];
 }).sort((a,b)=>b.score-a.score||a.item.title.localeCompare(b.item.title,undefined,{numeric:true}))
   .map(({item})=>item).slice(0,24);
}

export function cinemaSummary(item:CinemaTitle,description?:string){
 const intro=description?.split(/(?:https?:\/\/|\n|#|\bsubscribe\b)/i)[0]?.replace(/<[^>]*>/g,"").trim();
 const summary=intro&&intro.length>28&&!/[@]|\b(?:donate|click|follow us|join us|support us)\b/i.test(intro)?
  (intro.length>240?intro.slice(0,240).replace(/\s+\S*$/,"")+"…":intro):"";
 const detail=summary&&summary!==item.title?summary:item.tags.slice(0,3).join(" · ");
 return [item.title,detail,item.duration?Math.ceil(item.duration/60)+" min":""].filter(Boolean).join(" — ");
}

/** Search Home already allows public excerpts. Full DeepWatch is a member route. */
export function cinemaPlayback(item:CinemaTitle,verifiedMember:boolean){
 const startSeconds=Math.max(0,item.startSeconds);
 const endSeconds=verifiedMember?item.endSeconds:Math.min(startSeconds+15,item.endSeconds??Infinity);
 return {videoId:item.videoId,title:item.title,sourceUrl:item.url,startSeconds,endSeconds,
  format:"episode" as const,provenance:verifiedMember?"full" as const:"preview" as const};
}
