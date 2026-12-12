/**
 * Search Home direction-stage selection. Keep it deterministic and local:
 * listening/typed text never goes to a new service to decide visual layout.
 * Qibla is shown only for prayer/Kaaba directions; other directions use the
 * same live compass hardware without inventing a destination bearing.
 */
export function hudHudDirectionScene(question="",narration=""){
 const q=String(question||"").trim();
 const speech=String(narration||"").trim();
 if(!q&&!speech)return null;
 const qiblaWord=/\b(?:qibla|qiblah|kaaba|kabah|ka'bah)\b/i;
 const prayerWord=/\b(?:pray|prayer|salah|salat)\b/i;
 const makkahWord=/\b(?:makkah|mecca)\b/i;
 const facingPrompt=/\b(?:direction|which way|face|facing|toward|towards|bearing|point|turn|orient)\b/i;
 const explicitKaabaStudy=/\b(?:kaaba|kabah|ka\x27bah)\b/i.test(q)&&!facingPrompt.test(q)&&!/\bqibla(?:h)?\b/i.test(q)&&/\b(?:tell me about|explain|history|significance|photos?|pictures?|images?|describe)\b/i.test(q);
 if(explicitKaabaStudy)return null;
 const narratedQibla=qiblaWord.test(speech)&&/\b(?:direction|face|facing|turn|north|bearing|compass)\b/i.test(speech);
 const compassRequest=/\b(?:compass|magnetic north|true north|cardinal directions?|bearings?|navigation compass)\b/i;
 // The user's explicit generic compass request beats stray Qibla references in
 // an AI narration. Qibla still wins when the user actually asks about prayer.
 const userAskedQibla=qiblaWord.test(q)||(prayerWord.test(q)&&facingPrompt.test(q))||
   (makkahWord.test(q)&&facingPrompt.test(q));
 if(compassRequest.test(q)&&!userAskedQibla)return "compass";
 if(userAskedQibla||narratedQibla)return "qibla";
 const directionalRequest=/\b(?:which|what|where|show|find|tell|give|open|see|display|explain|take|point|face|facing|turn|head|navigate|how)\b.{0,100}\b(?:directions?|north|south|east|west|left|right|orient(?:ation)?|way to|route|bearing)\b/i;
 const directionNarration=/\b(?:head|travel|move|go|point|turn|face|facing|orient|toward|towards|direction|bearing)\b.{0,65}\b(?:north|south|east|west|left|right|degrees|compass|direction|bearing)\b/i;
 if(compassRequest.test(q)||directionalRequest.test(q)||directionNarration.test(speech))return "compass";
 return null;
}

/** First-party app capabilities; no user's GPS or orientation is available to this model. */
export const HUDHUD_COMPASS_CAPABILITY=[
 "1Muslim.Live Search Home DOES have a built-in live compass and a Qibla navigator. Never falsely tell users the platform has no compass or cannot display one.",
 "When asked to see the compass or Qibla direction, the Home media stage automatically displays the real device-orientation compass, not a generic stock photo. The prominent KAABA badge is based on GPS location and a true-north bearing to Makkah.",
 "Tap the compass dial to enable device motion and refresh GPS. When needed, explain how to allow access on iPhone. The AI has no direct access to GPS, heading, calibration or permissions, so do not invent a location, Qibla angle, heading, alignment status, route, or authorization outcome.",
 "This native capability is independently verified by first-party application code, even if no search match exists. Do not invent street routes; ordinary informational compass questions can receive a normal educational answer."
].join(" ");
export function hudHudCompassFeatureReply(question=""){
 const q=String(question||"").trim().replace(/\s+/g," ").slice(0,400);
 if(!/(?:\bcompass\b|\bqibla(?:h)?\b|\bkaaba\b|\bka'bah\b|\b(?:what|which) direction (?:do|should|must) (?:i|we) (?:pray|face)\b|\bwhich way (?:should|do) (?:i|we) (?:pray|face)\b)/i.test(q))return null;
 if(!/(?:\b(?:can|could|will|would)\s+(?:you\s+)?(?:show|open|display|bring up|find)\b|\b(?:show|open|display|bring up|pull up|let me see|i want to see|where is|how do i open|can i see|can we see|do you have|does (?:this|1muslim|hudhud) have|is there|is it available|where do i find)\b|\b(?:what|which) direction (?:do|should|must) (?:i|we) (?:pray|face)\b|\bwhich way (?:should|do) (?:i|we) (?:pray|face)\b)/i.test(q))return null;
 if(/\b(?:kaaba|kabah|ka\x27bah)\b/i.test(q)&&/\b(?:photos?|pictures?|images?|history|significance)\b/i.test(q)&&!/\b(?:direction|compass|qibla|which way|face|facing)\b/i.test(q))return null;
 const prayer=/(?:\bqibla(?:h)?\b|\bkaaba\b|\bka'bah\b|\b(?:what|which) direction (?:do|should|must) (?:i|we) (?:pray|face)\b|\b(?:pray|prayer|salah)\b.{0,35}\b(?:face|direction|way)\b)/i.test(q);
 return prayer?"Yes, HudHud has a live Qibla compass. Muslims pray facing the Kaaba in Makkah. Tap the compass to allow motion and location access and see the direction to the Kaaba.":
  "Yes, 1Muslim.Live has a built-in live compass. It appears above in HudHud's media display. Tap the compass to enable motion and refresh your location. The Kaaba marker shows Makkah's direction after location access is allowed.";
}
