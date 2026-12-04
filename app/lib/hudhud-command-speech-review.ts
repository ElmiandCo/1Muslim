/**
 * Ephemeral Command Center speech review, shared by blue user speech and green
 * HudHud narration. No storage, audio recording, network calls or AI requests.
 * Browsers send cumulative/revised ASR text; TTS sends overlapping word pairs.
 * Keep the complete bounded text for manual review while the live view displays
 * only the last short phrase.
 */
export type HudHudSpeechSpeaker="user"|"hudhud";
export type HudHudSpeechEntry=Readonly<{
 id:number;
 speaker:HudHudSpeechSpeaker;
 text:string;
 at:number;
 updatedAt:number;
 pauseBeforeMs:number;
}>;
export type HudHudSpeechSample=Readonly<{
 speaker:HudHudSpeechSpeaker;
 text:string;
 at:number;
 mode:"progressive"|"chunk";
}>;

export const HUDHUD_SPEECH_PAUSE_MS=1800;
const MAX_ENTRIES=40;
const MAX_ENTRY_CHARS=1800;

function words(text:string):string[]{
 return text.trim().replace(/\s+/gu," ").slice(0,MAX_ENTRY_CHARS).split(" ").filter(Boolean);
}
function clean(text:string):string{
 return words(text).join(" ");
}
function commonWordPrefix(a:string,b:string):number{
 const left=words(a),right=words(b);
 let i=0;while(i<left.length&&i<right.length&&left[i]===right[i])i++;
 return i;
}
function appendChunk(before:string,incoming:string):string{
 if(before===incoming||before.endsWith(" "+incoming)||before.endsWith(incoming))return before;
 const a=words(before),b=words(incoming);
 for(let len=Math.min(a.length,b.length);len>0;len--){
  if(a.slice(-len).join(" ")===b.slice(0,len).join(" ")){
   const tail=b.slice(len).join(" ");
   return tail?clean((before+" "+tail).slice(-MAX_ENTRY_CHARS)):before;
  }
 }
 return clean((before+" "+incoming).slice(-MAX_ENTRY_CHARS));
}
export function hudHudSpeechReviewNext(
 current:readonly HudHudSpeechEntry[], sample:HudHudSpeechSample
):HudHudSpeechEntry[]{
 const text=clean(sample.text),at=Number.isFinite(sample.at)?Math.max(0,sample.at):0;
 if(!text)return [...current];
 const last=current.at(-1);
 // A completed ASR result often repeats its last interim words verbatim.
 if(last?.speaker===sample.speaker&&last.text===text&&at-last.updatedAt<HUDHUD_SPEECH_PAUSE_MS)return [...current];
 const gap=last?Math.max(0,at-last.updatedAt):0;
 const continuation=last?.speaker===sample.speaker&&gap<HUDHUD_SPEECH_PAUSE_MS;
 if(continuation&&last){
  let updated="";
  if(sample.mode==="chunk")updated=appendChunk(last.text,text);
  else if(text.startsWith(last.text)||commonWordPrefix(last.text,text)>=1){
   // A revision to interim ASR replaces only its own current utterance.
   updated=text;
  }else if(last.text.startsWith(text))return [...current];
  if(updated){
   if(updated===last.text)return [...current];
   return [...current.slice(0,-1),{...last,text:updated,updatedAt:at}];
  }
 }
 // A long pause starts a new visible group. Strip repeated ASR prefix when
 // the browser reports the entire cumulative sentence after a quiet gap.
 let nextText=text;
 if(last?.speaker===sample.speaker&&sample.mode==="progressive"&&gap>=HUDHUD_SPEECH_PAUSE_MS&&text!==last.text&&text.startsWith(last.text)){
  nextText=clean(text.slice(last.text.length));
  if(!nextText)return [...current];
 }
 const entry:HudHudSpeechEntry={id:(last?.id??0)+1,speaker:sample.speaker,
  text:nextText,at,updatedAt:at,pauseBeforeMs:gap>=HUDHUD_SPEECH_PAUSE_MS?gap:0};
 return [...current.slice(-MAX_ENTRIES+1),entry];
}
export function hudHudLatestSpeechWords(text:string,maxWords=9):string{
 const tokens=words(text);
 return tokens.slice(-Math.max(1,Math.min(18,Math.floor(maxWords)||9))).join(" ");
}
export function hudHudSpeechPauseLabel(ms:number):string{
 if(ms<HUDHUD_SPEECH_PAUSE_MS)return "";
 const seconds=Math.max(2,Math.round(ms/1000));
 return "Pause · "+(seconds>=60?Math.round(seconds/60)+" min":seconds+" sec");
}

/**
 * Top speech is ephemeral, unlike the separate bounded history archive.
 * Keep a first-seen clock even AFTER expiration: late cumulative Web Speech
 * corrections cannot resurrect already faded text. No browser or I/O access.
 */
export function hudHudUnexpiredTopWords<T extends {key:string}>(
 current:readonly T[],firstSeen:Map<string,number>,now:number,lifetimeMs=5000
):T[]{
 const time=Number.isFinite(now)?Math.max(0,now):0;
 const ttl=Number.isFinite(lifetimeMs)?Math.max(0,lifetimeMs):5000;
 for(const item of current)if(!firstSeen.has(item.key))firstSeen.set(item.key,time);
 return current.filter(item=>time-(firstSeen.get(item.key)??time)<ttl);
}
