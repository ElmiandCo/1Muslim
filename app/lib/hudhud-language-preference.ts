"use client";

/** Device-local setting shared by guest and signed-in Home. No raw recordings stored. */
export type HudHudLanguage="en"|"ar"|"auto";
export const HUDHUD_LANGUAGE_KEY="1muslim:hudhud:language";
export const HUDHUD_LANGUAGE_EVENT="1muslim:hudhud-language-changed";
export const HUDHUD_ARABIC_ACK="نعم، أستطيع التحدث بالعربية. كيف يمكنني مساعدتك؟";
export const HUDHUD_ENGLISH_ACK="Yes, I can speak English. How can I help?";
export const HUDHUD_AUTO_ACK="I'll respond in English or Modern Standard Arabic, depending on your question.";

export function hudHudLanguage():HudHudLanguage{
 if(typeof window==="undefined")return "auto";
 try{const value=localStorage.getItem(HUDHUD_LANGUAGE_KEY);
  return value==="en"||value==="ar"||value==="auto"?value:"auto";
 }catch{return "auto"}
}
export function setHudHudLanguage(value:HudHudLanguage):void{
 if(typeof window==="undefined")return;
 try{localStorage.setItem(HUDHUD_LANGUAGE_KEY,value)}catch{}
 window.dispatchEvent(new CustomEvent(HUDHUD_LANGUAGE_EVENT,{detail:{language:value}}));
}
/** Web Speech recognition has one locale per session; automatic starts in English.
 * A completed Arabic transcript can still be answered in Arabic by the AI. */
export function hudHudRecognitionLang():string{return hudHudLanguage()==="ar"?"ar-SA":"en-US"}
export function hudHudResponseLanguage():HudHudLanguage{return hudHudLanguage()}
export function hudHudLanguageAck(value:HudHudLanguage):string{
 return value==="ar"?HUDHUD_ARABIC_ACK:value==="en"?HUDHUD_ENGLISH_ACK:HUDHUD_AUTO_ACK;
}
const norm=(input:string)=>input.normalize("NFKC").toLowerCase()
 .replace(/[\u064b-\u065f\u0670]/gu,"").replace(/[!?.,;:؟،]+/gu," ")
 .replace(/\s+/gu," ").trim().slice(0,220);
export function hudHudLanguageCommand(input:string):HudHudLanguage|null{
 const t=norm(input).replace(/^(?:(?:hey|hi|okay|ok|please|hudhud|hud hud)\s+){1,3}/u,"").trim();
 if(/^(?:(?:switch|change|set)\s+(?:my |the |your )?(?:language|voice)\s+(?:to|into)\s+)(arabic|english)(?: please)?$/u.test(t))
  return t.includes("arabic")?"ar":"en";
 // Explicit conversational recovery must work without opening Settings.
 // Do not interpret normal questions *about* English/Arabic as commands.
 const quick=t.match(/^(?:(?:please\\s+)?(?:switch|change|go|come|return|revert|move|turn|speak|talk|respond|reply|answer|use)(?:\\s+(?:back|over))?(?:\\s+(?:to|into|in))?|(?:back|switch)\\s+to)\\s+(english|arabic)(?:\\s+(?:please|now|again|instead|from now on))?$/u);
 if(quick)return quick[1]==="arabic"?"ar":"en";
 const cooperativeEnglish=t.match(/^(?:(?:let['’]s|let us|can we|could we)\\s+(?:switch|change|go|come|return|go back|switch back)\\s+(?:back\\s+)?(?:to|into|in)\\s+)(english|arabic)(?:\\s+please)?$/u);
 if(cooperativeEnglish)return cooperativeEnglish[1]==="arabic"?"ar":"en";
 const english=/^(?:(?:can|could|would|will) you (?:please )?(?:speak|talk|respond|reply|answer)|do you (?:know how to |actually )?(?:speak|talk|understand)|(?:let's|let us|we can) (?:speak|talk)|(?:please )?(?:speak|talk|respond|reply|answer|switch|change|go back|return|use|say it))\s+(?:(?:to|in|into|the|back to)\s+)?(arabic|english)(?:\s+(?:please|now|instead|from now on))?$/u;
 const cooperative=t.match(/^(?:(?:let\x27s|let us|can we|could we|why don\x27t we)\s+(?:go back|switch|change|speak|talk|return)\s+(?:to|in)?\s*|i want (?:you|hudhud) to (?:speak|talk)\s+(?:in\s+)?)(arabic|english)(?:\s+please)?$/u);
 const m=t.match(english)||t.match(/^(arabic|english)\s*(?:please|mode)?$/u)||cooperative;
 if(m)return m[1]==="arabic"?"ar":"en";
 if(/^(?:turn on|enable|switch to|set)\s+(?:(?:the )?(?:automatic|auto)(?: language| detection| mode)?|(?:automatic|auto) language mode)(?: please)?$/u.test(t))return "auto";
 const ar=t.replace(/[أإآ]/gu,"ا").replace(/ة/gu,"ه");
 // Everyday Arabic, including immediate reversal after an Arabic answer.
 const casual=ar.match(/^(?:(?:خلينا|يلا|لو سمحت|من فضلك|ممكن)\\s+)?(?:ارجع|نرجع|رجع|حول|حولها|غير|بدل|خلينا نحكي|تكلم|اتكلم|تحدث|رد|جاوب|استخدم)(?:\\s+(?:الكلام|الرد|اللغه|الصوت))?\\s+(?:الى|ل|ب|بال|لل|في)?\\s*(انجليزي|الانجليزي|الانجليزيه|انكلش|انجلش|عربي|العربي|العربيه)(?:\\s+(?:لو سمحت|دلوقتي|من فضلك|الحين|الان))?$/u);
 if(casual)return /انجليزي|انكلش|انجلش/.test(casual[1])?"en":"ar";
 if(/(?:انجليزي|الانجليزيه|بالانجليزيه|للانجليزيه|english)/u.test(ar)&&
   /^(?:هل|ممكن|ارجع|عد|عود|تكلم|تحدث|تقدر|تستطيع|غير|حول|بدل|اختار|استخدم|الانجليزيه|بالانجليزيه)/u.test(ar))return "en";
 if(/(?:العربيه|بالعربيه|للعربيه|عربي|arabic)/u.test(ar)&&
   /^(?:هل|ممكن|تكلم|تحدث|تقدر|تستطيع|غير|حول|بدل|اختار|استخدم|العربيه|بالعربيه)/u.test(ar))return "ar";
 return null;
}
