/**
 * The existing HudHud microphone, answer provider and premium voice player
 * already own all speech. This policy only distinguishes a request to EXPLAIN
 * from a deliberately quiet photo/gallery request.
 * It never enables audio when the user has chosen Voice off.
 */
export function hudHudExplanationPrompt(value:string):boolean{
 const text=value.trim().toLowerCase();
 if(!text)return false;
 return /\b(explain|why|how|tell me about|teach me|describe|what is|what are|what was|what happened|history|origin|became|become|domesticat|meaning|difference|compare|understand|because|reason|story|summari[sz]e)\b/i.test(text);
}
/** Photos may remain visual-only. A request that actually asks for an
 * explanation retains spoken narration even when it also mentions photos. */
export function hudHudPhotoOnlyPrompt(value:string):boolean{
 const text=value.trim().toLowerCase();
 if(hudHudExplanationPrompt(text))return false;
 return /\b(?:photos?|pictures?|images?|gallery)\b/.test(text)&&
  /\b(?:show|see|find|display|look at|give me|bring up|pull up|browse)\b/.test(text);
}
/** A genuinely spoken or submitted explanatory question is a fresh user
 * interaction, NOT the unsolicited first-visit welcome audio. With Voice on,
 * don't leave it muted behind the intro choreography. Platform audio autoplay
 * rules still apply; UI offers the existing explicit "Tap to hear" fallback. */
export function hudHudReleaseIntroForAnswer(text:string,voiceEnabled:boolean):boolean{
 // Any deliberately submitted question with Voice enabled should speak,
 // not just questions containing a handful of explanation keywords. Pure
 // photo/gallery browsing is the only quiet exception.
 return Boolean(voiceEnabled&&text.trim()&&!hudHudPhotoOnlyPrompt(text));
}
/** A completed question must submit at most once. One-word Yes/No remains
 * user-confirmed and can never silently spend a turn. */
export function hudHudCommitRecognizedQuestion(value:string,initial:string):"submit"|"choice"|"none"{
 const question=value.trim();
 if(question.length<=1||question===initial.trim())return "none";
 if(/^(?:yes|no|yeah|nope|okay|ok|sure)[.!?]?$/i.test(question))return "choice";
 return "submit";
}
