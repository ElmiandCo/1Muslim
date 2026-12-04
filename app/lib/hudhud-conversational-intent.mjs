/**
 * Deterministic, privacy-preserving *hint* for choosing HudHud's response lane.
 * Use only on a FINALIZED user turn. Never treats interim ASR as a command.
 *
 * The ambient slideshow is independent from a user-requested presentation:
 * this planner returns intent, never fetches media, changes layouts, plays
 * audio, publishes a source, or submits a search on its own.
 * A presentation lane still requires normal authorization and source checks.
 */
const filler = /^(?:(?:hey|hi|okay|ok|well|so|wow|whoa|woah|um|uh|hmm|hud\s?hud)\b[\s,!.-]*)+/i;
const visualRequest = /(?:\b(?:show me|show us|photos? of|pictures? of|images? of|videos? (?:of|about)|clips? of|play (?:me )?(?:a |the )?video|look up|search for|find me|find us)\b|^(?:please )?(?:show|display|find)\b)/i;
const knowledgeQuestion = /(?:\b(?:what(?:'s| is| are| happened| happened to| about)?|who|when|where|why|how|which|history|background|origin|story|culture|meaning|information|learn|understand|wonder|curious|deal with|what's up with|going on with|tell me about|explain|teach|compare|difference)\b|\?)/i;
const casualConversation = /^(?:(?:can|could) you (?:hear|understand) me|are you (?:there|listening)|thanks?(?: you)?|nice|awesome|cool|that's (?:amazing|interesting|nice|cool|great)|i (?:like|love) (?:this|that)|how are you)(?:[.!? ]*)$/i;
const conversationalOpinion = /\b(?:what do you think|how do you feel|do you like|isn't that|is that cool)\b/i;
const controlStop = /^(?:(?:okay|ok|alright|well)[, ]+)?(?:that's (?:enough|it)|stop(?: right there| the presentation)?|end (?:it|the presentation)|cancel(?: that)?)(?:[.! ]*)$/i;
const controlContinue = /^(?:continue|go on|keep going|resume|next (?:slide|point))(?:[.! ]*)$/i;
const privateTerms = /\b(?:my|our)\s+(?:password|home address|address|phone number|phone|email|bank account|bank|account|health|medical|ssn|security|private message|private|secret)|\b(?:api key|secret|confidential|medical record|private message|security code|bank account|social security)\b/i;
const hasReference = /\b(?:them|they|their|theirs|those|these|it|its|that|this)\b/i;
const pronouns = /\b(?:them|they|their|theirs|those|these|it|its|that|this)\b/gi;
const directPersonal = /\b(?:can you hear me|are you listening|how are you|what do you think about me)\b/i;
const maxTopicLength = 100;

/**
 * @param {{utterance:string, activeSubject?:string|null, subjectVerified?:boolean,
 *   privateContext?:boolean}} input
 * @returns {{mode:'presentation'|'conversation'|'clarify'|'control',
 *   visual:'storyboard'|'ambient'|'none', query:string|null,
 *   subject:string|null, control?:'stop'|'continue', reason:string}}
 */
export function planHudHudConversationalIntent(input) {
 const source = typeof input?.utterance === 'string' ? input.utterance.trim().replace(/\s+/gu,' ').slice(0,1600) : '';
 const raw = source.replace(filler,'').trim();
 const privacy = Boolean(input?.privateContext) || privateTerms.test(source);
 const eligibleSubject = input?.subjectVerified === true && !privacy &&
  typeof input?.activeSubject === 'string' && input.activeSubject.length <= maxTopicLength &&
  /^[\p{L}\p{N}][\p{L}\p{N} ’'()\-]{1,99}$/u.test(input.activeSubject.trim()) &&
  !privateTerms.test(input.activeSubject) ? input.activeSubject.trim() : null;
 const result=(mode,visual,query,reason,extras={})=>({mode,visual,query,subject:eligibleSubject,reason,...extras});
 if(!raw) return result('conversation','none',null,'empty-or-incomplete');
 if(controlStop.test(raw))return result('control','none',null,'explicit-stop',{control:'stop'});
 if(controlContinue.test(raw))return result('control','none',null,'explicit-continue',{control:'continue'});
 // Mic checks must never trigger random photography.
 if(casualConversation.test(raw)||directPersonal.test(raw))return result('conversation','none',null,'conversational-check');
 if(privacy)return result('conversation','none',source,'private-context-no-public-media');
 if(conversationalOpinion.test(raw))return result('conversation',eligibleSubject?'ambient':'none',source,'opinion-not-presentation');
 const reference=hasReference.test(raw);
 const asking=knowledgeQuestion.test(raw)||visualRequest.test(raw);
 if(reference&&asking&&!eligibleSubject&&!/\b(?:them|they|their|those|these|it|its|that|this)\b.{0,24}\b(?:is|are)\b/i.test(raw)){
  return result('clarify','none',null,'referent-not-established');
 }
 // Pronoun resolution is limited to a *verified current public subject*.
 // Never fabricate the referent from a screen pixel, old private chat, or photo.
 const resolved=reference&&eligibleSubject
  ?raw.replace(pronouns,word=>/^(?:their|its)$/i.test(word) ? eligibleSubject+(/s$/i.test(eligibleSubject)?"'":"'s") : eligibleSubject)
  :raw;
 if(asking){
  return result('presentation','storyboard',resolved,'inferred-information-or-media-request');
 }
 // Ordinary remarks stay in chat. A relevant ambient slideshow MAY change
 // only after the existing licensed/safety/source-matching pipeline validates it.
 return result('conversation',eligibleSubject?'ambient':'none',resolved,'informal-conversation');
}
