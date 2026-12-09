/**
 * Local voice-to-search confirmation policy. No network calls, audio storage,
 * raw transcript persistence or new recognizer. A short named subject like
 * "The Avengers movie" stays in Search until the user approves the green arrow.
 */
const ACCEPT=/^(?:yes|yeah|yep|yup|correct|that's right|that is right|exactly|sure|please do|go ahead|okay|ok|do it|click (?:it|yes|the green (?:arrow|button))|submit(?: it| that)?|search (?:it|that|for it))(?:[.!?]+)?$/i;
const DECLINE=/^(?:no|nope|nah|not that|that's wrong|that is wrong|wrong)(?:[\s,!.?]|$)/i;
const DIRECT=/^(?:(?:hey|okay|ok)[\s,]+)?(?:i (?:want|wanna|would like|need) to (?:talk|hear|learn|know|search) about|let'?s talk about|can we talk about|please (?:search|find|tell me about)|search for)\s+(.{3,130})$/i;
const MEDIA_NOUN=/\b(?:movie|movies|film|films|show|shows|series|episode|episodes|trailer|trailers|actor|actors|actress|song|songs|album|albums|artist|artists|avengers)\b/i;
const UNSAFE=/\b(?:my|our)\s+(?:account|password|address|phone|email|health|medical|bank|secret|pin|record)|\b(?:private|confidential|ssn|api key|credit card|passcode)\b/i;
const FILLER=/^(?:yes|no|okay|ok|sure|um|uh|thanks|thank you|hello|hi|please|hud\s?hud|stop|wait|nevermind|never mind)$/i;
const PREF_PREFIX="1muslim:hudhud:voice-search-style:v1:";
const clean=value=>String(value||"").replace(/\s+/gu," ").trim().replace(/[.!?]+$/u,"").trim().slice(0,180);
const clamp=n=>Number.isFinite(n)?Math.max(0,Math.min(20,Math.floor(n))):0;

/** Save preference *counts only*, never transcripts or sensitive topics.
 * Guest sessions do not write a preference; members are scoped by ID.
 */
export function hudHudSearchPreferenceRead(storage,memberId){
 if(!storage||!memberId)return {confirmations:0,declines:0};
 try{
  if(storage.getItem("1muslim:hudhud:learn-search")==="off")return {confirmations:0,declines:0};
  const raw=storage.getItem(PREF_PREFIX+memberId);
  const data=raw?JSON.parse(raw):{};
  return {confirmations:clamp(data.confirmations),declines:clamp(data.declines)};
 }catch{return {confirmations:0,declines:0}}
}
export function hudHudSearchPreferenceRecord(storage,memberId,choice){
 const pref=hudHudSearchPreferenceRead(storage,memberId);
 if(!["confirm","decline"].includes(choice))return pref;
 const next={confirmations:clamp(pref.confirmations+(choice==="confirm"?1:0)),
  declines:clamp(pref.declines+(choice==="decline"?1:0))};
 if(!storage||!memberId)return next;
 try{
  // An explicit opt-out disables learning even for this browser session.
  if(storage.getItem("1muslim:hudhud:learn-search")==="off")return pref;
  storage.setItem(PREF_PREFIX+memberId,JSON.stringify(next));
 }catch{}
 return next;
}
export function hudHudVoiceSearchReview(raw,pendingQuery="",preference={confirmations:0,declines:0}){
 const spoken=clean(raw);
 const pending=clean(pendingQuery);
 if(!spoken)return {kind:"pass",query:""};
 if(pending){
  if(ACCEPT.test(spoken))return {kind:"submit",query:pending,confirmed:true};
  if(DECLINE.test(spoken))return {kind:"clear",query:"",confirmed:false};
  // A different full question replaces the offered draft through the
  // ordinary recognizer route; never auto-submit the stale previous query.
  return {kind:"pass",query:"",dismissPending:true};
 }
 if(UNSAFE.test(spoken)||FILLER.test(spoken)||DECLINE.test(spoken)||ACCEPT.test(spoken))
  return {kind:"pass",query:""};
 if(/\b(?:talk about (?:my|me)|how i feel|my day|my feelings|i feel)\b/i.test(spoken))return {kind:"pass",query:""};
 const direct=spoken.match(DIRECT);
 if(direct&&!UNSAFE.test(direct[1])&&!/\b(?:but|and|because|if|wait|um|uh)$/i.test(spoken))
  return {kind:"submit",query:spoken,confirmed:false};
 const tokens=spoken.split(/\s+/u);
 // Standalone public entertainment subjects are real candidates, not a
 // question HudHud should ignore or submit without first learning consent.
 const topicOnly=tokens.length>=2&&tokens.length<=7&&spoken.length<=85&&
  !/[?]/.test(spoken)&&MEDIA_NOUN.test(spoken)&&
  !/\b(?:don't|do not|not|never|without|hate|avoid)\b/i.test(spoken)&&
  !/^(?:i|you|we|they|what|why|how|when|where|who|is|are|can|could|should|would|did|do|does|tell|explain|search|find|show|let|please)\b/i.test(spoken);
 if(!topicOnly)return {kind:"pass",query:""};
 const accepted=clamp(preference.confirmations),declined=clamp(preference.declines);
 if(accepted>=2&&accepted>=declined+2)
  return {kind:"submit",query:spoken,confirmed:false,learned:true};
 return {kind:"confirm",query:spoken};
}
export function hudHudSearchReviewPrompt(query){
 const title=clean(query).slice(0,85);
 return "I put "+title+" in Search. Should I press the green arrow for you? Say yes or no.";
}
