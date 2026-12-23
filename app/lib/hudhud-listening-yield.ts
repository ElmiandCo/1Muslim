/**
 * A conservative, in-memory handoff from HudHud's TTS floor to real ASR.
 * These hints do not start a microphone, send a transcript, or persist audio.
 * Browser consent and the existing recognizer remain the only speech source.
 */
export function hudHudMeaningfulInterim(text:string):boolean{
 const value=text.replace(/\s+/gu," ").trim();
 // Ordinary fillers are not proof of a new user turn; explicit stop/wait are.
 return value.length>=2&&!/^(?:um+|uh+|erm|hmm+|mm+|mhm|mm[- ]?hmm|uh[- ]?huh)[.!?\s]*$/i.test(value);
}

export type HudHudAckContext={
 quietMs:number;voiceEnabled:boolean;alreadyAcknowledged:boolean;visible:boolean;
};

/** A single tiny affirmation after a real pause, NEVER while new words arrive.
 * A static cue (not the user's words) is the only TTS payload for a backchannel.
 */
export function hudHudListeningCue(text:string,context:HudHudAckContext):string|null{
 if(!context.voiceEnabled||!context.visible||context.alreadyAcknowledged||context.quietMs<620)return null;
 const speech=text.replace(/\s+/gu," ").trim();
 const words=speech.match(/\S+/gu)?.length||0;
 if(words<3||words>200||speech.length>1300)return null;
 // No extra voice for urgent commands, unfinished clauses, or a bare consent check.
 if(/^(?:hey\s+)?(?:hud\s?hud[, ]+)?(?:stop|wait|pause|hold on|cancel|enough)\b/i.test(speech)||
    /\b(?:and|or|but|because|if|so|then|to|about|a|an|the)\s*[.!?]*$/i.test(speech))return null;
 // Short, punctuation-led phrasing leaves room for the next clause.
 if(/\b(?:worried|hard day|overwhelmed|struggling|anxious|upset)\b/i.test(speech))return "I hear you.";
 if(/\b(?:finally|excited|passed|proud|celebrating)\b/i.test(speech))return "Oh, nice.";
 if(words>=18)return "Mm… go on.";
 // Rotate only between quiet, noncommittal listening cues; never imply facts.
 return words>=13?"I'm listening.":words>=7?"Uh-huh.":"Mm-hmm.";
}
