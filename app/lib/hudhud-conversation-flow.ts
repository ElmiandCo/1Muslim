/**
 * HudHud's tiny conversation-turn policy. Pure, bounded and never reads user
 * data outside the current prompt. Future learning can tune this via evaluated
 * changes, not silent per-user model-training on private transcripts.
 */
export const HUDHUD_MAX_INPUT_WORDS=200;
export const HUDHUD_MAX_INPUT_CHARS=1600;
export const HUDHUD_ACK_DELAY_MS=800;
export const HUDHUD_COMPOSER_MIN_HEIGHT=44;
export const HUDHUD_COMPOSER_MAX_HEIGHT=320;

/** Grow naturally with typed, pasted, and dictated text. The iPhone keyboard
 * reduces visualViewport.height: never cover the whole readable screen. */
export function hudHudComposerHeight(contentHeight:number,visibleHeight:number):number{
 const viewport=Number.isFinite(visibleHeight)&&visibleHeight>0?visibleHeight:600;
 const limit=Math.min(HUDHUD_COMPOSER_MAX_HEIGHT,Math.max(132,Math.floor(viewport*.60)));
 const content=Number.isFinite(contentHeight)?contentHeight:HUDHUD_COMPOSER_MIN_HEIGHT;
 return Math.min(limit,Math.max(HUDHUD_COMPOSER_MIN_HEIGHT,Math.ceil(content)));
}


export function hudHudWordCount(text:string):number {
 return text.match(/\S+/gu)?.length||0;
}

export function limitHudHudInput(raw:string):string {
 // Hard cap protects server budgets even for pathological single-word input.
 const clipped=raw.slice(0,HUDHUD_MAX_INPUT_CHARS);
 const words=[...clipped.matchAll(/\S+/gu)];
 if(words.length<=HUDHUD_MAX_INPUT_WORDS)return clipped;
 return clipped.slice(0,words[HUDHUD_MAX_INPUT_WORDS].index).trimEnd();
}

/** A brief thoughtful-question acknowledgment is a tone choice, NOT an XP
 * award, reliability judgment, or score for a member. Never use it as a claim
 * of religious correctness. Deliberately rare to avoid patronizing users. */
export function hudHudThoughtfulQuestion(input:string):boolean{
 const question=input.trim();
 const words=question.match(/\S+/gu)?.length||0;
 return words>=9&&words<=200
  &&/\b(?:how|why|what if|compare|difference|explain|analy[sz]e|consider|evidence|reason|could|would)\b/i.test(question)
  &&/[?.!]|\b(?:whether|because|instead|impact|effect|change|context)\b/i.test(question);
}

const general=["Let's see.","One second.","Alright, looking into it.","Give me a moment."];
const religious=["Bismillah.","Let me check the source.","One moment.","Let's look into that."];

export function chooseHudHudThinkingAck(question:string,turn:number):string {
 // A religious expression is used contextually, not as a canned response to
 // every question. The actual answer must come from separate verified sources.
 const religiousContext=/\b(?:islam|islamic|qur['’]?an|quran|surah|ayah|hadith|sunnah|allah|prophet|muhammad|salah|salaat|prayer|dua|du'a)\b/i.test(question);
 if(hudHudThoughtfulQuestion(question))return religiousContext?"Bismillah. That's a thoughtful question.":"Good question. Let me consider that.";
 const phrases=religiousContext?religious:general;
 return phrases[Math.abs(Math.trunc(Number.isFinite(turn)?turn:0))%phrases.length];
}
