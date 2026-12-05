/**
 * HudHud 2.1: deterministic, text-grounded directions for the existing
 * server-side OpenAI voice. These are performance cues, not spoken content.
 * No client-controlled voice instructions, extra words, voice cloning,
 * new microphone permission, or changes to billing/auth/quotas.
 */
export type HudHudVoiceMood="gentle"|"reverent"|"celebratory"|"conversational";

const GENTLE_EN= /\b(?:shahada|griev(?:e|ed|ing)|mourning|funeral|bereavement|trauma|abuse|panic|suicid(?:e|al)|depression|depressed|anxiety|anxious|miscarriage|terminal|diagnosis|died|death|passed away|loss of (?:a|my|our|the)\s+(?:parent|child|friend|loved one)|sorry for your loss)\b/i;
const GENTLE_AR= /(?:إنا لله|إنّا لله|وفاة|توفي|الشهادة)/u;
const ISLAMIC_EN= /\b(?:allah|islam(?:ic)?|muslim|qur['’]?an|quran|sura[h]?|ayah|verse|prophets?|messenger|muhammad|hadith|salah|shahada|ramadan|sunnah|du['’]?a|sahaba|assalamu|salaam|salam|alaykum|bismillah|inshallah|mashaallah|subhanallah)\b/i;
const ISLAMIC_AR= /(?:الله|القرآن|قرآن|محمد|رسول|النبي|سورة|آية|الحمد لله)/u;
const CELEBRATION_EN= /\b(?:congratulations|congrats|well done|wonderful news|great news|celebrat(?:e|ion|ing)|achievement|milestone|you did it|mabrook|mubarak)\b/i;
const EXACT_WORDS=" Read the supplied words exactly as written. Never add a greeting, sentence, explanatory commentary, imitation, music, sound effects, or omitted words.";
export function hudHudVoiceMood(spokenText:string):HudHudVoiceMood{
 const text=spokenText.slice(0,1800);
 // Sensitive passages always override celebratory or religious excitement.
 if(GENTLE_EN.test(text)||GENTLE_AR.test(text))return "gentle";
 if(ISLAMIC_EN.test(text)||ISLAMIC_AR.test(text))return "reverent";
 if(CELEBRATION_EN.test(text))return "celebratory";
 return "conversational";
}
export function hudHudVoiceDirection(spokenText:string):string{
 // Distinct native-sounding MSA pronunciation for Arabic utterances.
 const arabicLetters=(spokenText.match(/[\u0600-\u06ff]/gu)||[]).length;
 if(arabicLetters>spokenText.length*.3)return "Speak fluent, naturally pronounced Modern Standard Arabic with a warm, clear feminine voice and expressive but restrained conversational pauses."+EXACT_WORDS;
 const mood=hudHudVoiceMood(spokenText);
 const direction=mood==="gentle"
  ?"Speak gently, with reassuring warmth and unhurried, natural pauses. Keep the emotion sincere, quiet and dignified. This may concern a Shahada, grief or another sensitive moment: never sound gleeful, playful or theatrical. Pronounce Arabic and Islamic terms with care."
  :mood==="reverent"
  ?"Speak with engaged, genuinely warm interest and subtle emotional variation. Convey respectful wonder about Allah, Islam, the Qur'an and the prophets, without preaching, shouting, singing or exaggerating certainty. Give meaningful words soft emphasis and pronounce Arabic names and terms carefully."
  :mood==="celebratory"
  ?"Speak with natural delight and encouraging energy, smiling through the phrasing but never shouting, laughing at the user or sounding synthetic. Use expressive yet believable pitch changes and sentence-level pauses."
  :"Warm, clear North American feminine speech with exceptionally natural conversational rhythm. Sound responsive, interested and approachable, with lightly varied pitch, meaningful pauses, and emphasis matching the words. Never sound like a scripted corporate announcer.";
 return direction+EXACT_WORDS;
}
