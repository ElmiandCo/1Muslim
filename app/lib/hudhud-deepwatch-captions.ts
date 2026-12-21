/** Cautious timestamp suggestions from indexed source captions, never visual
 * recognition or historical verification. A word match means "maybe".
 */
export type HudHudCaptionWord={word:string;start_seconds:number;end_seconds:number};
const ignored=new Set([
 "the","and","then","that","this","there","where","when","which","what","did","was",
 "were","with","from","have","has","had","does","him","her","they","you","for",
 "before","after","about","that","some","these","those","into","something",
 "prophet","messenger","muhammad","peace","himself","really","specific","thing",
 "scene","episode","story","video","clip","please","show","play","said","says",
]);
function norm(value:string):string{
 return value.toLowerCase().normalize("NFKD")
  .replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"")
  .replace(/(?:ies)$/,"y").replace(/s$/,"");
}
/** Require 3 distinct meaningful matching words inside 22 seconds, in order.
 * A timecode with no matching transcript must never be supplied. Returns
 * null on generic event questions or insufficient source captions.
 */
export function suggestedDeepWatchCaptionMoment(
 hint:string,words:HudHudCaptionWord[]
):{startSeconds:number;endSeconds:number;matchedWords:string[]}|null{
 if(typeof hint!=="string"||hint.length>160||!Array.isArray(words)||words.length>6000)return null;
 const keys=[...new Set(hint.split(/\s+/).map(norm).filter(k=>k.length>=4&&!ignored.has(k)))];
 if(keys.length<3)return null;
 const usable=words.flatMap(item=>{
  if(!item||typeof item.word!=="string"||item.word.length>55
    ||typeof item.start_seconds!=="number"||!Number.isFinite(item.start_seconds)
    ||typeof item.end_seconds!=="number"||!Number.isFinite(item.end_seconds)
    ||item.start_seconds<0||item.end_seconds<item.start_seconds||item.end_seconds>43200)return [];
  return [{word:norm(item.word),start:item.start_seconds,end:item.end_seconds}];
 });
 const threshold=Math.max(3,Math.ceil(keys.length*.75));
 let best:{startSeconds:number;endSeconds:number;matchedWords:string[]}|null=null;
 let bestScore=0;
 for(let i=0;i<usable.length;i++){
  if(!keys.includes(usable[i].word))continue;
  const matched=new Set<string>();
  const start=usable[i].start;
  for(let j=i;j<usable.length&&usable[j].start-start<=22;j++){
   if(keys.includes(usable[j].word))matched.add(usable[j].word);
   if(matched.size>=threshold){
    const score=matched.size/(1+usable[j].start-start);
    if(score>bestScore){
     bestScore=score;
     const seek=Math.max(0,Math.floor(start)-2);
     best={startSeconds:seek,endSeconds:seek+Math.max(9,Math.min(20,Math.ceil(usable[j].end-start)+6)),
      matchedWords:[...matched]};
    }
    break;
   }
  }
 }
 return best;
}
