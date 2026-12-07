import {hudHudQuietInterrupt,hudHudVoiceSearchQuery,hudHudVoiceSlideStep} from "./hudhud-voice-turn.ts";
import {hudHudBriefSocialTurn} from "./hudhud-smart-speech.mjs";

export type HudHudSpeechDecision=
 |{kind:"end"|"pause"|"idle";query:""}
 |{kind:"slide";query:"";step:-1|1}
 |{kind:"search"|"chat";query:string};

/** Routing runs ONLY on a settled utterance, never on interim recognition.
 * It does not transmit raw speech or infer a personal question as a web search.
 */
export function hudHudSpeechDecision(raw:string):HudHudSpeechDecision{
 const speech=raw.replace(/\s+/gu," ").trim().slice(0,1200);
 if(!speech)return {kind:"idle",query:""};
 const simple=speech.toLocaleLowerCase().replace(/[.!?,;:]+/g," ").replace(/\s+/g," ").trim()
  .replace(/^(?:(?:hey|okay|ok)\s+)?hud\s?hud\s+/,"").trim();
 // "That's enough" is a COMPLETE reset — not an ordinary TTS pause.
 if(/^(?:(?:okay|ok|alright)\s+)?(?:that(?:'s| is)? enough|i(?:'ve| have) heard enough|we(?:'re| are) done|end (?:the |this )?(?:presentation|conversation)|stop (?:the |this )?presentation|stop explaining|you can stop now|that's all for now)(?:\s+(?:thank you|thanks|please))?$/.test(simple))
  return {kind:"end",query:""};
 const step=hudHudVoiceSlideStep(speech);
 if(step!==null)return {kind:"slide",query:"",step};
 if(hudHudQuietInterrupt(speech))return {kind:"pause",query:""};
 if(/^(?:ok(?:ay)?|yes|no|yeah|yep|right|mhm|mm hmm|uh huh|thanks|thank you|you know|uh|um|hmm|hello|hi|hey)(?:\s+(?:hud\s?hud))?$/.test(simple))
  return {kind:"idle",query:""};
 // A short completed social story belongs to chat, too. Single "mm-hmm",
 // "okay" and actual pause commands were already excluded above.
 if(hudHudBriefSocialTurn(simple))return {kind:"chat",query:speech.slice(0,900)};
 // Personal feelings, mentoring, and open-ended conversation belong to chat.
 // Do not rewrite "I'm worried about ..." into an impersonal search request.
 const personal=/^(?:i(?:'m| am) (?:feeling|scared|worried|stressed|sad|lonely|anxious|struggling|confused)|i feel\b|i (?:need|want) (?:someone|you) to (?:talk|listen)|can (?:we|you) (?:talk|chat)\b|talk (?:with|to) me\b|i don'?t know what to do\b|please (?:hear|listen to) me\b|i have something (?:personal|on my mind)\b)/i;
 if(personal.test(speech))return {kind:"chat",query:speech.slice(0,900)};
 const candidate=hudHudVoiceSearchQuery(speech);
 if(candidate){
  // Search requests preserve the intended question/topic, not the word-by-word
  // stream. Long reflective statements without a clear request remain chat.
  return {kind:"search",query:candidate.slice(0,900)};
 }
 // Complete substantive utterances are conversational, not dropped simply
 // because they are not structured as a question.
 const words=speech.split(/\s+/g).length;
 if(words>=5&&speech.length>=18&&!/\b(?:and|or|but|because|so|if|then|also|wait|actually|i mean)\s*$/i.test(speech))
  return {kind:"chat",query:speech.slice(0,900)};
 return {kind:"idle",query:""};
}
