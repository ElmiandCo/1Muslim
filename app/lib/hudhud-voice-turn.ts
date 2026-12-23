import {hudHudStripWaitFromRequest} from "./hudhud-live-followup.ts";

/** A small, deterministic client-side intent filter. All speech remains in the
 * existing ephemeral Heard Review; only an actual query enters the composer.
 * These heuristics do not grant audio permission or submit a search themselves.
 */
const plain=(text:string)=>text.trim().toLowerCase().replace(/[.,!?;:]+/g," ").replace(/\s+/g," ").trim();
const withoutWake=(text:string)=>plain(text)
 .replace(/^(?:(?:hey\s+){1,3})?hud\s?hud(?:\s+|$)/,"")
 .replace(/^excuse\s+me\s+hud\s?hud(?:\s+|$)/,"").trim();

/** Silent, immediate TTS handoff. Do NOT synthesize "I'm listening". */
export function hudHudQuietInterrupt(raw:string):boolean{
 const whole=plain(raw);
 if(/^(?:يا هدهد )?(?:توقف|توقفي|انتظر|لحظة|توقف عن الكلام)$/u.test(whole.replace(/[؟،]/gu,"").trim()))return true;
 // A repeated wake or request for the floor stops playback immediately.
 // It is NOT itself a search or a new assistant reply.
 if(/^(?:(?:hey\s+){1,3})?hud\s?hud$/.test(whole)||
    /^(?:hey|wake\s+up|are\s+you\s+listening|stand\s*by(?:\s+mode)?)$/.test(withoutWake(raw))||
    /^(?:hey(?:\s+hey){1,3}|excuse\s+me(?:\s+hud\s?hud)?)$/.test(whole))return true;
 const value=withoutWake(raw);
 return /^(?:wait(?:\s+wait){0,4}|wait\s+a\s+minute|stop(?:\s+right\s+there|\s+talking)?|pause|hold\s+on|hold\s+up|hang\s+on(?:\s+a\s+sec(?:ond)?)?|one\s+sec(?:ond)?|listen|can\s+i\s+(?:jump\s+in|say\s+something)|i\s+need\s+to\s+interrupt)$/.test(value);
}

/** These controls move exactly one actual slide; they are not paid AI turns. */
export function hudHudVoiceSlideStep(raw:string):-1|1|null{
 const value=withoutWake(raw).replace(/^please\s+/,"");
 if(/^(?:go\s+back|back|previous(?:\s+slide)?|go\s+to\s+(?:the\s+)?(?:last|previous)\s+slide|(?:go\s+)?back\s+(?:one|a)\s+slide|rewind(?:\s+(?:one|a)\s+slide)?)$/.test(value))return -1;
 if(/^(?:next(?:\s+slide)?|forward|go\s+forward|go\s+to\s+(?:the\s+)?next\s+slide|(?:go\s+)?forward\s+(?:one|a)\s+slide)$/.test(value))return 1;
 return null;
}
const queryStart=/^(?:what|why|where|when|who|which|how|is|are|was|were|can|could|would|should|do|does|did|tell\s+me|show\s+me|find\s+me|find|search\s+for|look\s+up|explain|describe|compare|give\s+me|play|open|take\s+me|list|help\s+me|photos?\s+of|pictures?\s+of|videos?\s+of)\b/i;
const filler=/^(?:(?:and|so|well|but|okay|ok|uh|umm?|erm|actually|like|you\s+know|i\s+mean)[,;:.!?\s]+)+/i;
const conversational=/^(?:okay|ok|yes|no|yeah|yep|sure|right|mm\s?hmm|mhm|uh\s?huh|thanks|thank\s+you|i\s+am\s+listening|keep\s+talking)$/i;

/** Clear uncommitted transcript from the search box. Never send filler,
 * a mere wake word, an interruption or a slide command to AI/search.
 * When the user corrects a rambling sentence, select the LAST explicit
 * "what I want to see is ..." request. Leave ambiguous speech in Heard Review.
 */
export function hudHudVoiceSearchQuery(raw:string):string{
 if(hudHudQuietInterrupt(raw)||hudHudVoiceSlideStep(raw)!==null)return "";
 let spoken=hudHudStripWaitFromRequest(raw.replace(/\s+/gu," ").trim().slice(0,1200));
 if(!spoken||hudHudQuietInterrupt(spoken)||hudHudVoiceSlideStep(spoken)!==null)return "";
 // Repeated "hey" is a barge-in wake, not part of the user's query.
 // Process a new request in the SAME utterance after the wake.
 spoken=spoken.replace(/^(?:hey[\s,.:!?]+){2,4}/i,"").trim();
 spoken=spoken.replace(/^excuse\s+me[\s,.:!?]+(?=hud\s?hud\b|(?:show|tell|find|search|explain|what|why|how|switch)\b)/i,"").trim();
 spoken=spoken.replace(/^(?:hey\s+)?hud\s?hud[\s,.:!?]+/i,"").trim();
 // An explicit send prefix with content means "send THE FOLLOWING query".
 // A bare "submit this" cannot be resolved without an actual pending query.
 spoken=spoken.replace(/^(?:submit|send)(?:\s+(?:this|it|that))?(?:\s*[:.,!?-]\s*|\s+(?=(?:show|tell|find|search|what|why|how|explain|photos?|pictures?|images?|videos?)\b))(?=\S)/i,"").trim();
 if(/^(?:(?:submit|send|search)(?:\s+(?:this|it|that|now|my\s+(?:question|query)))?)$/i.test(spoken))return "";
 // Explicitly switching away from an old topic resets its interpretation,
 // including cases where the user names a longer subject rather than asks
 // a grammatical question. Do not treat arbitrary rambling as a topic.
 const subjectSwitch=/^(?:(?:let'?s\s+)?(?:move|moving)\s+on\s+to\s+|(?:switch|change)\s+(?:the\s+)?(?:topic|subject)\s+to\s+|switch\s+to\s+|new\s+topic(?:\s+is)?[:\s]+)/i;
 const switchedSubject=subjectSwitch.test(spoken);
 // Abandon the previous subject when a user explicitly says they moved on.
 spoken=spoken.replace(/^(?:(?:forget\s+(?:that|it|the\s+(?:last|old|previous)\s+topic|[^.!?]{2,80})|i(?:'m|\s+am)\s+done\s+with\s+[^.!?]{2,80})[.!?,;:\s]+|(?:let'?s\s+)?(?:move|moving)\s+on\s+to\s+|(?:switch|change)\s+(?:the\s+)?(?:topic|subject)\s+to\s+|switch\s+to\s+|new\s+topic(?:\s+is)?[:\s]+|now[,\s]+)+/i,"").trim();
 spoken=spoken.replace(/^now[,\s]+(?=(?:show|tell|explain|search|find|what|why|how|photos?|pictures?|images?)\b)/i,"").trim();
 if(!spoken)return "";
 const anchors=[
  /\bwhat\s+i\s+(?:really\s+|actually\s+)?want\s+to\s+(?:see|know|find|look\s+up|search\s+for)(?:\s+right\s+now)?\s+is\b/gi,
  /\b(?:my\s+(?:actual\s+)?(?:question|search)\s+is|what\s+i\s+(?:really\s+)?mean(?:t)?\s+is|what\s+i(?:'m|\s+am)\s+(?:really\s+)?asking\s+is)\b/gi
 ];
 let at=-1;
 for(const anchor of anchors){
  for(const hit of spoken.matchAll(anchor)){
   if(hit.index!==undefined&&hit.index+hit[0].length>at)at=hit.index+hit[0].length;
  }
 }
 const explicitlyCorrected=at>=0;
 if(explicitlyCorrected)spoken=spoken.slice(at).trim();
 else spoken=spoken.replace(/^\s*(?:but\s+)?actually[,;:\s]+(?=(?:what|how|why|where|who|when|tell|show|find|search|explain)\b)/i,"").trim();
 spoken=spoken.replace(filler,"").replace(/^[,;:.!?\s]+|[,;:.!?\s]+$/g,"").trim();
 if(!spoken||hudHudQuietInterrupt(spoken)||hudHudVoiceSlideStep(spoken)!==null||conversational.test(spoken))return "";
 // An incomplete opinion is not a question until the context-aware resolver
 // can turn it into a specific historical follow-up.
 if(/^(?:i\s+(?:thought|think|assumed|believed|heard|was told)|i\s+was\s+under\s+the\s+impression)\b/i.test(spoken))return "";
 if(/\b(?:and|but|because|also|so|if|then|or)\s*$/i.test(spoken))return "";
 // The user may deliberately dictate just a topic ("gorillas") or a Yes/No
 // to the existing explicit confirmation flow. Long unstructured narration
 // belongs in the Heard Review, not in the live search bar.
 const words=spoken.match(/\S+/gu)?.length||0;
 if(!explicitlyCorrected&&!queryStart.test(spoken)&&words>3){
  const pictureWish=spoken.match(/^i\s+(?:want|would\s+like|need)\s+(photos?|pictures?|images?|videos?)\s+of\s+(.+)$/i);
  const shortIntent=/^(?:i\s+(?:want|would\s+like|need)\s+to\s+(?:see|find|know|learn\s+about|search\s+for)\s+)/i;
  if(pictureWish)spoken="show me "+pictureWish[1]+" of "+pictureWish[2];
  else if(shortIntent.test(spoken))spoken=spoken.replace(shortIntent,"").trim();
  else if(switchedSubject&&words<=14&&!/\b(?:my\s+(?:password|address|email|account)|pin\s+number|security\s+code)\b/i.test(spoken))
   spoken="tell me about "+spoken;
  else return "";
 }
 if(!spoken||spoken.length>900)return "";
 return spoken;
}

/** The existing mic/search owner supplies the in-memory pending draft.
 * "Submit this" never becomes an AI question, and never replays a previous
 * completed turn. No raw audio, history or private draft is stored here.
 */
export function hudHudVoiceCommitPending(raw:string,pendingQuestion:string):string{
 const directive=withoutWake(raw);
 if(!/^(?:submit|send|search)(?:\s+(?:this|it|that|now|my\s+(?:question|query)))?$/.test(directive))return "";
 const candidate=hudHudVoiceSearchQuery(pendingQuestion);
 return candidate&&!hudHudQuietInterrupt(candidate)?candidate:"";
}
