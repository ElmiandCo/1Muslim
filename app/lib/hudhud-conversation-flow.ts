/**
 * HudHud's tiny conversation-turn policy. Pure, bounded and never reads user
 * data outside the current prompt. Future learning can tune this via evaluated
 * changes, not silent per-user model-training on private transcripts.
 */
export const HUDHUD_MAX_INPUT_WORDS=200;
export const HUDHUD_MAX_INPUT_CHARS=1600;
export const HUDHUD_ACK_DELAY_MS=800;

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

const general=["Let's see.","One second.","Alright, looking into it.","Give me a moment."];
const religious=["Bismillah.","Let me check the source.","One moment.","Let's look into that."];

export function chooseHudHudThinkingAck(question:string,turn:number):string {
 // A religious expression is used contextually, not as a canned response to
 // every question. The actual answer must come from separate verified sources.
 const religiousContext=/\b(?:islam|islamic|qur['’]?an|quran|surah|ayah|hadith|sunnah|allah|prophet|muhammad|salah|salaat|prayer|dua|du'a)\b/i.test(question);
 const phrases=religiousContext?religious:general;
 return phrases[Math.abs(Math.trunc(Number.isFinite(turn)?turn:0))%phrases.length];
}
