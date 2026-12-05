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

/**
 * Web Speech may replay ALL earlier words after a silence break: for example
 * "Ice no can we look at photos of cars" -> [pause] "Can" -> the complete
 * "Ice no can we look at photos of cars Can you show me images of cars".
 * The first segment is already visible below. Never append it again.
 *
 * Only compare with the same speaker's uninterrupted stretch: a HudHud reply
 * terminates the user's turn, even when less than 1800ms has elapsed. Distinct
 * new sentences are never removed just because they share topic keywords.
 */
function hasWholeWordPrefix(text:string,prefix:string):boolean{
 return text.toLocaleLowerCase()===prefix.toLocaleLowerCase()||
  text.toLocaleLowerCase().startsWith(prefix.toLocaleLowerCase()+" ");
}
function stripCumulativeSpeechReplay(
 entries:readonly HudHudSpeechEntry[],sample:HudHudSpeechSample,original:string
):string{
 if(sample.mode!=="progressive"||entries.length<2)return original;
 const speaker=sample.speaker;
 let start=entries.length;
 while(start>0&&entries[start-1].speaker===speaker)start--;
 const stretch=entries.slice(start);
 if(stretch.length<2)return original;
 const newest=stretch.at(-1)?.text||"";
 for(let count=stretch.length-1;count>=1;count--){
  const already=clean(stretch.slice(0,count).map(entry=>entry.text).join(" "));
  if(!already||!hasWholeWordPrefix(original,already))continue;
  const extra=clean(original.slice(already.length));
  // The browser replayed ONLY the prior words, not a new question.
  if(!extra)return "";
  // Strip only when the remainder is demonstrably an ASR revision of the
  // current newest fragment. Preserve unrelated follow-up content intact.
  if(hasWholeWordPrefix(extra,newest)||hasWholeWordPrefix(newest,extra)||
     commonWordPrefix(extra,newest)>0)return extra;
 }
 return original;
}

export function hudHudSpeechReviewNext(
 current:readonly HudHudSpeechEntry[], sample:HudHudSpeechSample
):HudHudSpeechEntry[]{
 const raw=clean(sample.text),at=Number.isFinite(sample.at)?Math.max(0,sample.at):0;
 if(!raw)return [...current];
 const last=current.at(-1);
 const text=stripCumulativeSpeechReplay(current,sample,raw);
 if(!text)return [...current];
 // A completed ASR result often repeats its last interim words verbatim.
 if(last?.speaker===sample.speaker&&last.text===text&&at-last.updatedAt<HUDHUD_SPEECH_PAUSE_MS)return [...current];
 const gap=last?Math.max(0,at-last.updatedAt):0;
 // A late ASR rollback to the first word is not a fresh speech turn.
 // The existing complete sentence has already been archived.
 if(last?.speaker===sample.speaker&&sample.mode==="progressive"&&
    last.text!==text&&hasWholeWordPrefix(last.text,text))return [...current];
 // An incomplete one-word question lead ("Can...") still belongs to
 // the same interrupted sentence after a pause. Retain its original
 // pause label while replacing the placeholder with the finished thought.
 if(last?.speaker===sample.speaker&&sample.mode==="progressive"&&
    /^(?:can|could|would|should|what|how|why|when|where|is|are|do|does|did)$/i.test(last.text)&&
    hasWholeWordPrefix(text,last.text)&&gap<12000){
  return [...current.slice(0,-1),{...last,text,updatedAt:at}];
 }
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
