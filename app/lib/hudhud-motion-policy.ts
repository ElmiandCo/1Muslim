/** Search Home should never leak a private conversation into stock-video
 * lookup or decorate a confidential answer with a public GIF. This check
 * applies to typed and live-voice questions before deriving public topics. */
export function hudHudMayPresentPublicMotion(question:string):boolean{
 const q=question.trim();
 if(!q)return true; // Idle curated Home media is public.
 return !/@/.test(q)&&
  !/\b(?:my|mine|our|ours|private|confidential|password|passcode|secret|ssn|address|phone\s+number|account|medical|patient|diagnosis|personal|email|login|child|children|daughter|son|family|friend|relative)\b/i.test(q)&&
  !/\b(?:no\s+(?:images?|photos?|pictures?|videos?|gifs?|motion)|without\s+(?:images?|photos?|pictures?|videos?|gifs?|motion)|text[- ]only|just\s+text|still\s+photos?\s+only|don't\s+animate)\b/i.test(q);
}
