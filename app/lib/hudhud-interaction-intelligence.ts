/**
 * Bounded client/server cues for a human-paced HudHud conversation.
 * These heuristics are presentation decisions, not judgments of a person's worth
 * or proof of a fact/religious ruling. Never trust these for access control.
 */
export type HudHudTone="warm"|"reflective"|"celebratory"|"spiritual"|"focused";
export type HudHudStyle="playful"|"professional"|"gentle"|"spiritual";
export type HudHudXpTier=0|5000|10000;
export const HUDHUD_XP_MAX_PER_DAY=3;

export function hudHudPresentationTone(text:string):HudHudTone{
 const input=text.toLowerCase().slice(0,1100);
 if(/\b(qur['’]?an|allah|hadith|du['’]?a|shahada|salah|prayer|sunnah|bismillah)\b/.test(input))return "spiritual";
 if(/\b(congratulations|celebrate|excited|amazing|won|achievement|milestone|good news)\b/.test(input))return "celebratory";
 if(/\b(why|what if|compare|evidence|reason|analysis|investigate|explain|consider)\b/.test(input))return "reflective";
 if(/\b(budget|work|business|technical|code|error|fix|project|plan)\b/.test(input))return "focused";
 return "warm";
}
export function hudHudExplicitStyle(text:string):HudHudStyle|null{
 const input=text.trim().replace(/^(?:hey\s+)?(?:hud\s?hud)[,.:!\s]*/i,"");
 // Only honor explicit user instructions; casual use of "girl" or
 // theological terms is NOT consent to persist a preference.
 const explicit=/^(?:please\\s+)?(?:(?:remember\\s+to|from\\s+now\\s+on|always|i\\s+(?:want|prefer)\\s+you\\s+to)\\s+)?(?:speak|talk|respond|answer|be)\\s+/i.test(input)
  ||/^(?:set|change)\\s+(?:your\\s+)?(?:tone|style)\\s+to\\s+/i.test(input);
 if(!explicit)return null;
 if(/\b(playful|casual|friendly|fun|witty)\b/i.test(input))return "playful";
 if(/\b(professional(?:ly)?|formal(?:ly)?|businesslike)\b/i.test(input))return "professional";
 if(/\b(gentle|quiet|calm|soft|shorter)\b/i.test(input))return "gentle";
 if(/\b(spiritual|islamic|faithful|qur['’]?an\s+first)\b/i.test(input))return "spiritual";
 return null;
}
export function hudHudRevisionIntent(text:string):boolean{
 const input=text.trim().replace(/^(?:hey\s+)?(?:hud\s?hud)[,.:!\s]*/i,"");
 return /^(?:also\s+(?:add|consider|include|look\s+at)|but\s+(?:also|what\s+if|you\s+forgot)|actually\s+(?:correct|change|that)|no[,]?\s+(?:that'?s\s+not|correct|i\s+meant)|wait[,]?\s+(?:actually\s+)?(?:consider|add|correct|change|what\s+about)|add\s+(?:this|one\s+more|the)|include\s+the|one\s+more\s+(?:thing|factor)|let'?s\s+(?:also\s+)?(?:add|consider|change)|what\s+about\s+the|can\s+(?:you|we)\s+(?:also\s+)?(?:add|include|change|correct))/i.test(input);
}
export function hudHudQuestionXpTier(raw:string):HudHudXpTier{
 const text=raw.trim().replace(/\s+/g," ").slice(0,1600);
 const words=text.split(" ").filter(Boolean);
 if(words.length<11||words.length>180)return 0;
 if(!/[?]|\b(?:how|why|explain|compare|analyze|analyse|consider|could|would|what if)\b/i.test(text))return 0;
 // Avoid turning copied, spammy, insulting or sensitive personal content into
 // giant rewards. A server-side ledger imposes the actual one-question/day caps.
 if(/(?:https?:\/\/|[\w.-]+@[\w.-]+\.[a-z]{2,}|\b(?:password|api key|credit card|social security|ssn|cvv)\b)/i.test(text))return 0;
 if(/\b(?:hate|kill|attack|hurt|harass)\b/i.test(text))return 0;
 const unique=new Set(words.map(w=>w.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"")).filter(Boolean));
 if(unique.size<9||unique.size/words.length<.48)return 0;
 const reasoning=/(?:\b(?:because|evidence|compare|difference|instead|impact|effect|context|factor|reason|source|assumption|premise|contradict|alternative|consider|scenario|interpret)\b)/ig;
 const factors=new Set((text.match(reasoning)||[]).map(x=>x.toLowerCase()));
 if(factors.size===0)return 0;
 const deep=words.length>=23&&factors.size>=3
   &&/\b(?:but|however|while|whereas|if|what\s+if|also|versus|vs\.?|compared|between|instead)\b/i.test(text);
 return deep?10000:5000;
}
/** A small interim progress cue, never itself proof speech recognition is on. */
export function hudHudBackchannelCue(words:number,elapsedMs:number,lastCueMs:number,nowMs:number):"mm-hmm"|"right"|null{
 if(words<18||elapsedMs<4000||nowMs-lastCueMs<8500)return null;
 return words>=38?"right":"mm-hmm";
}
