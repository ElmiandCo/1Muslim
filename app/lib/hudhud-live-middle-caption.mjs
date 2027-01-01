/**
 * Display-only HudHud middle-pane captions and source-link hygiene.
 * The storyboard/voice engine supplies the actual spoken-character cursor;
 * this module does not start, pause, or synthesize speech.
 */
export function hudHudMiddleLiveCaption(raw,activeChar=0){
 const text=typeof raw==="string"?raw:"";
 const words=[...text.matchAll(/\S+/gu)];
 if(!words.length)return "";
 const cursor=Number.isFinite(activeChar)?Math.max(0,Math.min(text.length,Math.trunc(activeChar))):0;
 const match=words.findIndex(word=>(word.index??0)+word[0].length>=cursor);
 const focus=match<0?words.length-1:match;
 return words.slice(Math.max(0,focus-8),Math.min(words.length,focus+7))
  .map(word=>word[0]).join(" ").slice(0,180);
}

/** Show up to three actual, distinct source publishers (no idle defaults). */
export function hudHudUniquePresentationLinks(links,limit=3){
 const results=[],seenUrls=new Set(),seenTitles=new Set(),seenPublishers=new Set();
 if(!Array.isArray(links))return results;
 for(const link of links){
  const title=typeof link?.title==="string"?link.title.trim().replace(/\s+/g," "):"";
  const url=typeof link?.url==="string"?link.url.trim():"";
  if(!title||!url||!/^https:\/\//i.test(url)&&!(url.startsWith("/")&&!url.startsWith("//")))continue;
  let normalized,publisher;
  try{
   const parsed=new URL(url,"https://1muslim.live");
   if(parsed.protocol!=="https:"||parsed.username||parsed.password)continue;
   parsed.hash="";
   normalized=parsed.href.replace(/\/$/,"").toLowerCase();
   const host=parsed.hostname.replace(/^www\./,"").toLowerCase().split(".");
   publisher=host.slice(host.length>=3&&host.at(-2)==="co"?-3:-2).join(".");
  }catch{continue}
  const name=title.toLowerCase();
  if(seenUrls.has(normalized)||seenTitles.has(name)||seenPublishers.has(publisher))continue;
  results.push({title,url});
  seenUrls.add(normalized);seenTitles.add(name);seenPublishers.add(publisher);
  if(results.length>=limit)break;
 }
 return results;
}
