import {planHudHudConversationalIntent} from "./hudhud-conversational-intent.mjs";
import {hudHudVoiceApplySelectiveEdit} from "./hudhud-user-intent-typography.mjs";
/** HudHud's LOCAL, provisional voice-intent planner.
 * The search bar displays only a small topical label; the full recognized
 * request is kept separately in memory for the answer. No network calls,
 * transcript persistence, microphone activity or speculative AI searches.
 */
const incomplete=/\b(?:and|or|but|because|so|if|then|also|wait|actually|i mean|let me think|one second|hold on|um|uh|erm|hmm)\s*[,.!?]*$/i;
const unfinishedInquiry=/^(?:i\s+(?:wanna|want\s+to|would\s+like\s+to|need\s+to)\s+(?:know|learn|understand|find\s+out)|i(?:'m| am)\s+curious|i\s+(?:wonder|was\s+wondering)|(?:let'?s|let\s+us)\s+(?:see|check|find\s+out)|(?:do|does|did|are|is|was|were|can|could|what|why|how|where|when|who|which))\s*(?:(?:if|whether|about|how|why|what|where|when)\s*)?[.!?,]*$/i;
const greetings=/^(?:hi|hello|hey|salam|assalamu alaikum|okay|ok|yeah|yes|no|mm hmm|uh huh|thanks|thank you|hud\s?hud)[\s.!?]*$/i;
const privateContent=/\b(?:my (?:password|account|address|phone|email|bank|medical|health|ssn|social security)|our (?:account|password)|private|confidential|secret|medical records|personal information|security code|pin number)\b/i;
const privateOpening=/^(?:i(?:'m| am) (?:feeling|worried|scared|sad|lonely|anxious|stressed|struggling)|i feel |please listen to me|can (?:we|you) (?:talk|chat)|i have something personal)/i;
const latestRequest=/(?:\b(?:what i (?:really |actually )?(?:want|need) to (?:know|see|understand|learn|find out)(?:\s+is|\s+about)?|i (?:really )?(?:want|need) to (?:know|understand|learn|see|find out)(?:\s+whether|\s+if|\s+about|\s+why|\s+how)?|my (?:actual )?(?:question|search) is|can you (?:show|tell|explain|find)|could you (?:show|tell|explain|find)|would you (?:show|tell|explain)|please (?:show|tell|explain|find)|show me|tell me|explain|search for|find me|look up|how do|how did|why did|why do|what are|what is|do you know))\b/gi;
const requestAtStart=/^(?:(?:hey|hi|okay|ok)[,\s]+)?(?:hud\s?hud[,\s]+)?(?:show|tell|find|search|look up|explain|describe|compare|give|help|who|what|when|where|why|how|can|could|do|does|did|is|are|was|were|which|should|would|i (?:want|need|would like) to)\b/i;
const stopWords=new Set("a an the is are was were of for on in at to my our your we me i you can could would should do does did what why when where how which who want need like tell show give find explain understand know learn about regarding whether if really actually just please right now so well hey hi okay ok hud hudhud that they them there this those these it it's".split(" "));
/** A small, reversible title, not an LLM-generated reinterpretation. */
function compactTopic(value){
 let text=value.trim().replace(/^[\s,.:;!?-]+/,"")
  .replace(/^(?:(?:hey|hi|okay|ok)[\s,.:;!?]+)?(?:hud\s?hud[\s,.:;!?]+)?/i,"")
  .replace(/^(?:please\s+)?(?:show me|tell me|explain to me|explain|search for|look up|find me|find|describe|compare|give me|help me (?:understand|with)|i (?:want|need|would like) to (?:know|understand|learn about|see|find out)|what i (?:really |actually )?(?:want|need) to (?:know|see|understand)(?: is| about)?|my (?:actual )?(?:question|search) is|can you (?:tell me|show me|explain|find)|could you (?:tell me|show me|explain)|what (?:is|are)|how (?:do|did)|why (?:did|do))\s+/i,"");
 text=text.replace(/^(?:i\s+(?:wanna|want\s+to|would\s+like\s+to|need\s+to)\s+(?:know|learn|understand|find\s+out)|i(?:'m| am)\s+curious|i\s+(?:wonder|was\s+wondering)|(?:let'?s|let us)\s+(?:see|check|find\s+out))\s+(?:if|whether|why|how|what|where|when|about)\s+/i,"");
 text=text.replace(/\s+/g," ").replace(/[.!?]+$/,"").trim()
  .replace(/^(?:about|whether|if)\s+/i,"");
 if(!text)return "";
 const words=text.split(" ");
 if(words.length<=9&&text.length<=90)return text.slice(0,90);
 // Preserve terms from the user's explicit request; don't invent a topic.
 const informative=words.filter(w=>!stopWords.has(w.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"")));
 const topic=(informative.length?informative:words).slice(0,8).join(" ");
 return topic.slice(0,90).trim();
}

/**
 * An explicit correction REPLACES the earlier topic for the AI request, not
 * just its visible search label. This is different from spoken-history review:
 * the older words remain in the private, ephemeral UI, never leak into the
 * new question. Only an unmistakable new request can override a prior topic.
 *
 * E.g. "Can I see photos of a cat? Actually I wanna see Egypt" becomes
 * "show me photos of Egypt". Do not rewrite "did Egyptians actually worship
 * cats" (the word actually there is ordinary explanation, not a correction).
 */
const explicitVoiceCorrection=/(?:^|[\s,;.!?])(?:actually|no\s+wait|wait\s+no|i\s+mean|instead|on\s+second\s+thought)[\s,:;.!?]+(?=(?:i\s+(?:wanna|want\s+to|would\s+like\s+to|need\s+to)\s+(?:see|find|know|learn|look\s+at)|show\s+me|find\s+me|search\s+for|tell\s+me|photos?\s+of|pictures?\s+of|images?\s+of|(?:can|could|would)\s+(?:you|we)\s+(?:see|view|have|show)(?:\s+me)?)\b)/gi;
function hudHudLatestVoiceIntent(raw){
 // Apply ONLY explicit enumerated corrections ("forget the second thing")
 // before the existing conversational search planner sees the final request.
 // Uncertain speech and ordinary "never mind" remain untouched.
 const original=hudHudVoiceApplySelectiveEdit(raw).replace(/\s+/gu," ").trim().slice(0,1800);
 if(!original)return "";
 const matches=[...original.matchAll(explicitVoiceCorrection)];
 const last=matches.at(-1);
 if(!last||last.index===undefined)return original;
 const earlier=original.slice(0,last.index);
 let newest=original.slice(last.index+last[0].length).trim();
 newest=newest.replace(/^i\s+wanna\s+/i,"I want to ");
 // Carry ONLY the visual mode forward when the user corrects the subject
 // in the SAME breath; do not carry the cat, old answer, or other private text.
 const visualBefore=/\b(?:photos?|pictures?|images?)\s+(?:of|from)\b/i.test(earlier);
 const replacement=newest.match(/^i\s+(?:want\s+to|would\s+like\s+to|need\s+to)\s+see\s+(.+?)\s*[.!?]*$/i);
 if(visualBefore&&replacement&&!/\b(?:photos?|pictures?|images?)\b/i.test(replacement[1])){
  const subject=replacement[1].trim().replace(/[.!?]+$/,"").trim();
  if(subject&&subject.length<=85&&!/^(?:my|our|private|personal|secret|confidential)\b|\b(?:password|bank\s+account|medical\s+record|ssn|home\s+address|api\s+key)\b/i.test(subject)){
   newest="show me photos of "+subject;
  }
 }
 return newest||original;
}

function hudHudSmartSpeechPlan(raw,options={}){
 const context=hudHudLatestVoiceIntent(raw);
 const words=context.split(/\s+/u);
 const short=(kind="wait")=>({
  kind,topic:"",context,confidence:"low",autoSubmit:false,silenceMs:2200
 });
 if(context.length<3||greetings.test(context)||unfinishedInquiry.test(context))return short();
 // Never guess the end of a thought from a browser final-result flag alone.
 if(incomplete.test(context))return short();
 const privateChat=privateOpening.test(context)||privateContent.test(context);
 // Both existing guest/member consented recognizers already call this shared
 // finalized-turn planner. Reuse the new decision engine here without adding
 // a competing microphone, page listener or visual director. A verified
 // current PUBLIC topic can be passed by the caller when available.
 const conversational=planHudHudConversationalIntent({
  utterance:context,activeSubject:options.activeSubject,
  subjectVerified:options.subjectVerified===true,privateContext:privateChat
 });

 // A named, PUBLIC photo request may arrive as several ASR fragments:
 // "Egypt ... I'm interested in Egypt ... photos of Egypt". Recognition
 // finalization still belongs to the existing guest/member silence gate.
 // Do not mistake plain curiosity ("I'm interested in Egypt") for a photo
 // command, or let public media search receive sensitive personal subjects.
 const photoTail=context.match(/\b(?:photos?|pictures?|images?)\s+(?:of|from)\s+([\p{L}\p{N}][\p{L}\p{N}'’() -]{1,80})\s*[.!?]*$/iu);
 // A personal photo subject must not fall back into general search or chat
 // submission. This is a specific safety gate for public image intent.
 if(photoTail&&(privateChat||/^(?:my|our|private|personal|secret|confidential)\b|\b(?:password|passcode|address|bank|account|medical|ssn|api key)\b/i.test(photoTail[1])))return short();
 if(photoTail&&!privateChat){
  const prefix=context.slice(0,photoTail.index);
  const requested=!prefix.trim()||/\b(?:show|find|search|look|looking|want|need|interested|see|have|get|give)\b/i.test(prefix);
  const denied=/\b(?:don't|do not|no|not|never|without|avoid)\b.{0,45}\b(?:photos?|pictures?|images?)\b/i.test(context);
  const subject=photoTail[1].replace(/\s+/gu," ").trim();
  const privateSubject=/^(?:my|our|private|personal|secret|confidential)\b|\b(?:password|passcode|address|bank|account|medical|ssn|security code|api key)\b/i.test(subject);
  const incompleteSubject=/^(?:it|that|them|this|something|anything)$/i.test(subject);
  // A photo request for personal information must not fall through into
  // generic public search merely because its subject was rejected here.
  if(privateSubject||privateChat)return short();
  if(requested&&!denied&&!incompleteSubject&&subject.length<=85){
   const topic="images of "+subject;
   return {kind:"search",topic,context,confidence:"high",autoSubmit:true,
    silenceMs:words.length>=12?1750:1300};
  }
 }
 // Pronoun-only requests without verified public context are conversation,
 // not a fabricated topical image search. Let HudHud ask a clarification.
 if(conversational.mode==="clarify"&&/[?]\s*$/.test(context)&&
    /^(?:(?:hey|wow|okay|ok|hud\s?hud)[,\s]+)*(?:what(?:'s| is) (?:the )?(?:deal|story|history) (?:with|about|of)|what happened to|tell me about|who are|show me (?:photos|pictures|images) of|can you show me (?:photos|pictures|images) of)\s+(?:them|they|it|those|these|that|this)\s*\?$/i.test(context))
  return {kind:"chat",topic:"",context,confidence:"low",autoSubmit:true,silenceMs:1300};
 // Conversational information requests should work without the literal
 // "explain", "photo" or even a question mark. This chooses the existing
 // search/answer path; the existing authorized silence gate still commits.
 // A supplied verified subject is never persisted or inferred from images.
 if(conversational.mode==="presentation"&&conversational.query&&
    !privateChat&&!/\b(?:don't|do not|never|avoid|without)\b.{0,45}\b(?:images?|photos?|pictures?)\b/i.test(context)){
  const inferredQuestion=conversational.query.trim();
  const inferredTopic=compactTopic(inferredQuestion);
  if(inferredTopic&&inferredTopic.length>=2&&
     (conversational.subject||!/[?]\s*$/.test(context)||
      /\b(?:photos?|pictures?|images?)\s+(?:of|from)\s+(?:they|them|it|these|those|this|that)\b/i.test(context))){
   return {kind:"search",topic:inferredTopic,context:inferredQuestion,
    confidence:"high",autoSubmit:true,
    silenceMs:words.length>=12?1750:1300};
  }
 }
 const anchors=[...context.matchAll(latestRequest)];
 const last=anchors.at(-1);
 let intent=last?.index!==undefined?context.slice(last.index):context;
 // An incomplete introductory "I was wondering" is not authorization.
 const explicit=Boolean(last)||requestAtStart.test(context);
 if(!explicit&&!/[?]\s*$/.test(context))return short();
 // Do not submit the speaker's unrelated lead-in as a search topic.
 let topic=compactTopic(intent);
 // Preserve the named subject a speaker introduced before a long final
 // question. "Ancient Egypt ... they worshipped cats" must not search for
 // generic "they worshipped cats" without its earlier named context.
 if(last?.index!==undefined&&last.index>35&&
  /\b(?:they|them|their|there|it|its|that)\b/i.test(intent)){
  const before=context.slice(0,last.index);
  const proper=[...before.matchAll(/\b(?:ancient\s+|modern\s+|historical\s+)?[A-Z][a-z]{3,}(?:\s+[A-Z][a-z]{3,})?/g)]
   .map(hit=>hit[0]).filter(value=>!/^(?:HudHud|HoodHood|Hey|Hello|Yesterday|Today|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/i.test(value));
  const subject=proper.at(-1)||"";
  if(subject&&!topic.toLowerCase().includes(subject.toLowerCase()))
   topic=(subject+" "+topic).trim().slice(0,90);
 }
 if(!topic||topic.length<2)return short();
 const mode=privateChat?"chat":"search";
 // Long turns get a larger punctuation/silence grace window; their context
 // remains intact, and only the short topical label enters the search pill.
 return {kind:mode,topic:mode==="chat"?"":topic,context,
  confidence:"high",autoSubmit:true,
  silenceMs:words.length>=25?2200:words.length>=12?1750:1300};
}

// An explicit value export keeps Node's stripped-TypeScript test loader aligned
// with Next/SWC module exports across ESM and CommonJS package defaults.
export {hudHudSmartSpeechPlan,hudHudLatestVoiceIntent};
