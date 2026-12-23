/** Search Home should never leak a private conversation into stock-video
 * lookup or decorate a confidential answer with a public GIF. This check
 * applies to typed and live-voice questions before deriving public topics. */
// Moving imagery is optional editorial decoration, not evidence. Serious or
// sacred conversation keeps the existing source-backed still/answer instead.
// Check the whole settled question, not just a derived image search keyword.
const seriousOrSacred=/\b(?:death|deaths|dead|died|dying|killed|killing|funeral|mourning|grief|suicid(?:e|al)|self[- ]harm|abuse|assault|rape|war|bomb(?:ing|s)?|terror(?:ism|ist)|genocide|tragedy|disaster|earthquake|famine|emergency|diagnos(?:is|ed)|cancer|victims?|hostages?|election|qur['’]?an|koran|ayah|ayat|surah|hadith|prophets?|rasulullah|revelation|shahada[h]?|sunnah|salah|salat|allah|mosque|masjid|ramadan|hajj|umrah)\b|(?:القرآن|قرآن|الله|حديث|صلاة|النبي)/iu;
export function hudHudMayPresentPublicMotion(question:string):boolean{
 const q=question.normalize("NFKC").replace(/[’‘]/g,"'").trim();
 if(!q)return true; // Idle curated Home media is public.
 return !seriousOrSacred.test(q)&&!/@/.test(q)&&
  !/\b(?:my|mine|our|ours|private|confidential|password|passcode|secret|ssn|address|phone\s+number|account|medical|patient|diagnosis|personal|email|login|child|children|daughter|son|family|friend|relative)\b/i.test(q)&&
  !/\b(?:no\s+(?:images?|photos?|pictures?|videos?|gifs?|memes?|motion)|without\s+(?:images?|photos?|pictures?|videos?|gifs?|memes?|motion)|text[- ]only|just\s+text|still\s+(?:photos?|images?)\s+only|don't\s+(?:animate|show\s+(?:gifs?|memes?|videos?)))\b/i.test(q);
}
