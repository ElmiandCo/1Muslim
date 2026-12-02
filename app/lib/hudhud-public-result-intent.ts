/**
 * Search Home result intent & photographic evidence gates.
 * Only a whole conversational turn is a greeting; factual questions containing
 * "salaam" still get web results. No user identity, transcript, or audio stored.
 */
export function isHudHudSocialOnlyQuery(raw:string):boolean{
 const clean=raw.normalize("NFKC").toLowerCase().replace(/[’']/g,"")
  .replace(/[.,!?؟،:;…]+/g," ").replace(/[-–]/g," ").replace(/\s+/g," ").trim();
 if(/^(?:you|me|i|um|uh|hmm|yes|yeah|yep|no|nope|okay|ok|wait|pause|stop|alhamdulillah|ameen|amin)$/.test(clean))return true;
 return /^(?:(?:as ?salamu|assalamu|salaam|salam) (?:alaykum|alaikum)|wa ?alaykum (?:assalam|salam)|hello|hi|hey|good morning|good afternoon|good evening|thank you|thanks|how are you|are you listening|can you hear me)(?: (?:hudhud|hud hud|there))?$/.test(clean) ||
  /^(?:hudhud|hud hud) (?:hello|hi|are you listening|can you hear me)$/.test(clean);
}

const publicPlace=/\b(?:restaurants?|cafes?|coffee|chinese food|dining|hotel|museum|mosque|library|stadium|market|parks?|bakery|shops?|clinic|store|business)\b/i;
const excludeTokens=new Set(["the","mr","mrs","ms","dr","official","restaurant","restaurants","food","cafe","coffee","hotel","in","at","of","and","near","local","inc","llc","ca","us","usa","www","com","street","st","avenue","ave"]);
const namePart=(title:string)=>title.split(/\s+[|—–]\s+|\s*\|\s*/)[0]
 .replace(/\s+\d{3,}\s+.*$/,"").trim().slice(0,95);
const tokens=(value:string)=>[...new Set(value.toLowerCase().normalize("NFKD")
 .replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim().split(/\s+/)
 .filter(t=>t.length>2&&!excludeTokens.has(t)))].slice(0,7);

/** Never transmit a private free-form question to the image provider.
 * A narrowly described public place may be searched by its already public
 * search-result title, but ordinary chats, people and videos are excluded. */
export function publicPlaceImageQuery(title:string,kind:string):string|null{
 if(kind==="video"||!publicPlace.test(title))return null;
 const first=namePart(title);
 if(tokens(first).length<2)return null;
 return title.replace(/\s+/g," ").replace(/<[^>]+>/g,"").trim().slice(0,110);
}
export function publicPhotoMatchesResult(
 photoTitle:string,photoPageUrl:string,resultTitle:string,resultUrl:string
):boolean{
 const t=tokens(namePart(resultTitle));
 if(t.length<2)return false;
 const evidence=(photoTitle+" "+photoPageUrl).toLowerCase().normalize("NFKD")
  .replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ");
 const hits=t.filter(word=>(" "+evidence+" ").includes(" "+word+" ")).length;
 if(hits<Math.max(2,Math.ceil(t.length*.65)))return false;
 // When the result specifies a city, a photograph needs location evidence
 // or the same source page. Otherwise it could be another branch entirely.
 const city=resultTitle.match(/\bin\s+([a-z][a-z .-]{2,35}),\s*([A-Z]{2})\b/i)||
  resultTitle.match(/,\s*([a-z][a-z .-]{2,35}),\s*([A-Z]{2})\b/i);
 if(!city)return true;
 const cityTerms=tokens(city[1]);
 if(cityTerms.some(term=>(" "+evidence+" ").includes(" "+term+" ")))return true;
 try{
  const a=new URL(photoPageUrl),b=new URL(resultUrl);
  return a.protocol==="https:"&&b.protocol==="https:"&&a.hostname===b.hostname&&a.pathname===b.pathname;
 }catch{return false}
}
