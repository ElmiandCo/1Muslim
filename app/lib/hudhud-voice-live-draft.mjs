import {hudHudShoppingIntent} from "./hudhud-shopping-intent.ts";
import {hudHudQuickGreeting} from "./hudhud-quick-greeting.ts";
import {hudHudRequestedVerseKey} from "./hudhud-quran-request.ts";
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
/** Explicitly conversational, settled requests use the existing answer-only
 * lane, even when the general planner inferred a topical presentation.
 * Keep mixed requests for media, current research and real app actions on
 * their existing paths. This classifier never starts the mic or a provider. */
export function hudHudDirectConversation(raw){
 const text=String(raw||"").trim().replace(/[’‘]/g,"'").replace(/\s+/gu," ")
  .replace(/^(?:(?:hey|hi|okay|ok|well|so|um|uh|listen|hud\s?hud)\b[\s,!.-]*)+/i,"").trim();
 if(!text||text.length>420||
    /\b(?:show (?:me|us)|look up|search for|find (?:me|us)|photos? of|pictures? of|images? of|videos? (?:of|about)|play (?:me |the |a )?video|presentation|slideshow|open (?:the |a )?|navigate to|take me to|recite|read surah|buy|order|book)\b/i.test(text))return false;
 if(/\b(?:and|or|but|because|if|then|to|about|of|with|my|our|the|a|an|actually|um|uh|let me think)\s*[,.!?]*$/i.test(text))return false;
 return /^(?:what (?:do you think|are your thoughts)(?:\b|$)|what(?:'s| is) your (?:take|opinion)\b|how do you feel(?: about\b|[?.! ]*$)|do you (?:like|prefer|enjoy|agree|think)\b|would you rather\b|(?:can|could|may) we (?:just )?(?:talk|chat|have a conversation|role[ -]?play)\b|let(?:'s| us) (?:just )?(?:talk|chat|have a conversation|role[ -]?play|play a little role[ -]?play)\b|(?:pretend|imagine) (?:that )?we(?:'re| are)\b)/i.test(text);
}

export function hudHudVoiceSettledPlan(raw){
 const plan=hudHudSmartSpeechPlan(raw);
 const settled=hudHudVoiceLiveDraft(raw);
 // Keep a complete greeting local. A greeting followed by a request still
 // uses the ordinary search, correction and unfinished-speech checks.
 if(hudHudQuickGreeting(settled))
  return {...plan,kind:"chat",autoSubmit:true,context:settled,topic:"",silenceMs:1100};
 if(/\b(?:i want to see|i (?:was wondering|wonder) if (?:you|we) (?:can|could)|can you show me|please show me|a presentation on)\s*[.!?]*$/i.test(settled)||
    openEnding.test(settled)||/\b(?:to|the|a|an|of|for|about|with|my|our)\s*[,.!?]*$/i.test(settled.replace(/\bqur[’']an\b/gi,"quran")))
  return {...plan,kind:"wait",autoSubmit:false,topic:""};
 const shopping=hudHudShoppingIntent(settled);
 if(shopping)return {...plan,kind:"search",autoSubmit:true,context:settled,topic:shopping,silenceMs:1250};
 // The actual guest/member Home consumers already honor kind="chat" and
 // do not launch the web-image storyboard. Preserve the complete question.
 if(hudHudDirectConversation(settled))return {...plan,kind:"chat",autoSubmit:true,context:settled,topic:"",confidence:"high",silenceMs:700};
 // "Surah 114 verse 4" is a complete request even without a question verb.
 // Resolve the same verified reference as typed input, after the unfinished
 // thought guard. Both recognizers still require their normal quiet window.
 if(!plan.autoSubmit&&/^(?:(?:hey\s+)?hud\s?hud[ ,]+)?(?:(?:please|read|recite|open|show me|the)\s+)*(?:qur['’]?an|koran|surah?|sura|(?:اقرأ |اقرا |اعرض )?سورة)\s/iu.test(settled)&&
   /(?:[0-9٠-٩۰-۹]|\bone)[.!?؟]*$/iu.test(settled)&&
   !/\b(?:my|our|private|secret|account|password|medical|address|phone|email|bank|confidential|not|never|don['’]t|and|or)\b|[@/\\]|\bto\s+\d+\s*$|[0-9٠-٩۰-۹]\s*[-–]\s*\d/iu.test(settled)){
  const verse=hudHudRequestedVerseKey(settled);
  if(verse)return {...plan,kind:"search",autoSubmit:true,context:settled,topic:"Qur’an "+verse,silenceMs:1450};
 }
 if(/^(?:(?:hey )?(?:hud ?hud,? )?(?:can you hear me|are you listening|how are you(?: doing)?|how do you feel)|(?:i want to|can we|let['’]s) talk about (?:me|my .+)|thanks(?: so much)?|thank you(?: so much)?|that makes sense|got it|i understand|i (?:feel|am feeling|had a|have been feeling) .+|i['’]m (?:sad|tired|excited|worried|happy|anxious|lonely))\s*[.!?]*$/i.test(settled))
  return {...plan,kind:"chat",autoSubmit:true,context:settled,topic:"",silenceMs:1250};
 if(/^(?:please )?(?:give me a presentation (?:on|about)|present|open|navigate to|take me to|play (?:me )?(?:a )?video (?:on|about|of)) .+/i.test(settled)&&!plan.autoSubmit&&!/\b(?:private|password|account|bank|medical|secret)\b/i.test(settled))
  return {...plan,kind:"search",autoSubmit:true,context:settled,topic:settled.slice(0,70),silenceMs:1350};
 if(plan.autoSubmit)return plan;
 const text=hudHudVoiceLiveDraft(raw);
 const words=text.split(/\s+/u).filter(Boolean);
 if(words.length<5||text.length<18||openEnding.test(text)||
    !requestCue.test(text)||/^(?:hello|hi|salam|yes|no|okay|ok)\s*[.!?]*$/i.test(text))
  return plan;
 return {...plan,kind:"chat",topic:"",context:text,confidence:"medium",
  autoSubmit:true,silenceMs:Math.max(1850,plan.silenceMs||1850)};
}
