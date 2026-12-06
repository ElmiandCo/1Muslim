import {hudHudSmartSpeechPlan,hudHudLatestVoiceIntent} from "./hudhud-smart-speech.mjs";

/** The search pill is the *same* live, corrected user text; not a speculative
 * AI summary or a second transcript store. It stays local until the actual
 * end-of-turn silence gate commits a query.
 */
export function hudHudVoiceLiveDraft(raw){
 const corrected=hudHudLatestVoiceIntent(String(raw||"")).replace(/\s+/gu," ").trim();
 return corrected.slice(0,900);
}

/** Safari restarts its cumulative recognizer mid-sentence. Only dedupe
 * across distinct sessions, never repeated words said in one session.
 */
export function hudHudVoiceMergeRestart(previous,next){
 const a=String(previous||"").trim(),b=String(next||"").trim();
 if(!a)return b;
 if(!b||a===b)return a;
 if(b.startsWith(a+" "))return b;
 if(a.endsWith(" "+b))return a;
 const left=a.split(/\s+/u),right=b.split(/\s+/u);
 const normalized=w=>w.toLocaleLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,"");
 let overlap=0;
 for(let n=Math.min(left.length,right.length);n>=2;n--){
  if(left.slice(-n).every((w,i)=>normalized(w)===normalized(right[i]))){overlap=n;break}
 }
 return (a+" "+right.slice(overlap).join(" ")).trim();
}

const openEnding=/\b(?:and|or|but|because|so|if|then|also|wait|actually|i mean|um|uh|erm|hmm|hold on|one second)\s*[,.!?]*$/i;
const requestCue=/\b(?:who|whose|whom|what|what's|where|where's|when|why|how|which|can|could|would|should|do|does|did|is|are|was|were|please|search|find|show|explain|tell|help|answer|question|screen|look up)\b/i;
/** An unfinished thought is never searched just because iOS marked a chunk
 * final. A clear conversational request with >=5 words may receive a chat
 * answer after quiet, even without a literal question mark.
 */
export function hudHudVoiceSettledPlan(raw){
 const plan=hudHudSmartSpeechPlan(raw);
 if(plan.autoSubmit)return plan;
 const text=hudHudVoiceLiveDraft(raw);
 const words=text.split(/\s+/u).filter(Boolean);
 if(words.length<5||text.length<18||openEnding.test(text)||
    !requestCue.test(text)||/^(?:hello|hi|salam|yes|no|okay|ok)\s*[.!?]*$/i.test(text))
  return plan;
 return {...plan,kind:"chat",topic:"",context:text,confidence:"medium",
  autoSubmit:true,silenceMs:Math.max(1850,plan.silenceMs||1850)};
}
