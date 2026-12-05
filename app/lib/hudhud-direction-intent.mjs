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
 const prayerFacing=/\b(?:(?:which|what|where|find|show|tell|give|explain|point|face|facing|turn|look)\b.{0,75}\b(?:pray|prayer|salah|salat)|(?:pray|prayer|salah|salat)\b.{0,75}\b(?:direction|face|facing|toward|towards|which way)|(?:makkah|mecca)\b.{0,55}\b(?:direction|bearing|facing|toward|towards))\b/i;
 const prayerDirection=/\b(?:what|which|where)\s+(?:is\s+the\s+)?(?:direction|way)\b.{0,65}\b(?:pray|prayer|salah|salat)\b/i;
 if(qiblaWord.test(q)||prayerFacing.test(q)||prayerDirection.test(q)||
    (qiblaWord.test(speech)&&/\b(?:direction|face|facing|turn|north|bearing|compass)\b/i.test(speech)))return "qibla";
 const compassRequest=/\b(?:compass|magnetic north|true north|cardinal directions?|bearings?|navigation compass)\b/i;
 const directionalRequest=/\b(?:which|what|where|show|find|tell|give|open|see|display|explain|take|point|face|facing|turn|head|navigate|how)\b.{0,100}\b(?:direction|north|south|east|west|left|right|orient(?:ation)?|way to|route|bearing)\b/i;
 const directionNarration=/\b(?:head|travel|move|go|point|turn|face|facing|orient|toward|towards|direction|bearing)\b.{0,65}\b(?:north|south|east|west|left|right|degrees|compass|direction|bearing)\b/i;
 if(compassRequest.test(q)||directionalRequest.test(q)||directionNarration.test(speech))return "compass";
 return null;
}
