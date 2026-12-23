/**
 * Speech captions in the Home Messenger dock belong to TTS character progress.
 * Each word has an independent, bounded 4-second lifetime: recognition, photo
 * lookup, timing and the actual narration stream are never restarted here.
 */
export type HudHudFloatingSpeechWord=Readonly<{
 key:string;text:string;index:number;seenAt:number;ageMs:number;
}>;

export function hudHudMessengerSpokenWords(
 text:string,spokenChar:number,firstSeen:Map<string,number>,
 now:number,limit=9,lifetimeMs=4000
):HudHudFloatingSpeechWord[]{
 if(!Number.isFinite(spokenChar)||spokenChar<=0)return [];
 const words=[...String(text||"").matchAll(/\S+/gu)];
 const position=Math.min(text.length,Math.max(0,spokenChar));
 const visible:HudHudFloatingSpeechWord[]=[];
 words.forEach((match,index)=>{
  if((match.index??0)>=position)return; // Never render future TTS words.
  const key=index+":"+match[0];
  let born=firstSeen.get(key);
  if(born===undefined){born=now;firstSeen.set(key,born);}
  const age=Math.max(0,now-born);
  if(age<lifetimeMs)visible.push({key,text:match[0],index,seenAt:born,ageMs:age});
 });
 return visible.slice(-Math.max(1,Math.min(10,Math.floor(limit)||9)));
}
