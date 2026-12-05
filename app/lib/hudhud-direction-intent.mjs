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
