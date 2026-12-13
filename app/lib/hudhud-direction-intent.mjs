/** Direction selection is local. A whole answer is not a visual cue:
 * a prayer lesson must show its current spoken step, not the compass from
 * a later sentence. */
const QIBLA=/\b(?:qiblah?|kaaba|kabah|ka['’]bah)\b/i;
const MAKKAH=/\b(?:makkah|mecca)\b/i;
const PRAYER=/\b(?:pray(?:er|ing)?|salah|salat|namaz)\b/i;
const FACING=/\b(?:direction|which way|face|facing|toward|towards|bearing|point|turn|orient)\b/i;
const COMPASS=/\b(?:compass|magnetic north|true north|cardinal directions?|bearings?|navigation compass)\b/i;
const CARDINAL=/\b(?:north(?:east|west)?|south(?:east|west)?|east|west|degrees?|bearings?)\b/i;
const LESSON=/\b(?:step.by.step|steps (?:of|for|to)|(?:teach|guide) me (?:how to|through)|how (?:do|should|can) (?:i|we) (?:pray|perform (?:the )?(?:prayer|salah|salat|wudu)|make wudu))\b/i;
const STUDY=/\b(?:history|significance|definition|meaning|photos?|pictures?|images?|why|what (?:is|are|does))\b/i;
const POSTURE=/\b(?:wudu|ablution|takb(?:ir|eer)|ruku|suj(?:oo|u)d|prostrat\w*|bowing|al.fatihah|tashahhud|raise (?:your|the) hands|wash (?:your|the))\b/i;
const DIRECT=/\b(?:show|open|display|bring up|pull up|find|let me see|see|where|which way|which direction|what direction|which bearing|what bearing|point|navigate|face)\b/i;
export function hudHudDirectionRequest(question=""){
 const q=String(question||"").trim();
 if(!q||/\b(?:don't|do not|never|close|hide|dismiss|without)\b/i.test(q))return null;
 if(LESSON.test(q))return null;
 const qiblaTarget=QIBLA.test(q)||(MAKKAH.test(q)&&FACING.test(q));
 const directQibla=/^(?:(?:hey|hi)\s+)?(?:hud\s*hud[, ]+)?(?:the\s+)?qiblah?(?:\s+(?:compass|direction|navigator))?[.!? ]*$/i.test(q);
 if(directQibla)return "qibla";
 // Mentioning the Kaaba, prayer or the Qibla in an educational question
 // is not permission to replace the visual story with a live compass.
 const asksDirection=FACING.test(q)&&DIRECT.test(q);
 const explicitCompass=COMPASS.test(q)&&DIRECT.test(q)&&!STUDY.test(q);
 const asksPrayerDirection=PRAYER.test(q)&&asksDirection;
 if((qiblaTarget&&(asksDirection||explicitCompass||(/\bqiblah?\b/i.test(q)&&DIRECT.test(q)&&!STUDY.test(q))))||asksPrayerDirection)return "qibla";
 if(qiblaTarget&&STUDY.test(q))return null;
 if((COMPASS.test(q)&&!LESSON.test(q)&&!STUDY.test(q)&&(!POSTURE.test(q)||DIRECT.test(q)))||
  /^(?:what|which) direction is (?:north|south|east|west)\b/i.test(q)||
  (DIRECT.test(q)&&/\b(?:directions? to|navigate (?:to|north|south|east|west)|way to)\b/i.test(q)&&!POSTURE.test(q)))return "compass";
 return null;
}
/** The current spoken clause, not the answer, the entire list or a future
 * narration anchor. A missing word boundary means the first clause only. */
export function hudHudDirectionBeat(narration="",activeChar=-1){
 const text=String(narration||"");
 if(!text.trim())return null;
 const parts=[];
 // Split ordinary sentences and list/paragraph boundaries. Keep a numbered
 // heading with the next clause, e.g. "2. Face the Qibla".
 const pattern=/[.!?;]+(?=\s|$)|\n+/g;
 let start=0;
 for(const match of text.matchAll(pattern)){
  const end=match.index+match[0].length;
  if(/^\s*(?:\d+|[A-Z])\.\s*$/i.test(text.slice(start,end)))continue;
  const value=text.slice(start,end).trim();
  if(value)parts.push({start,end,text:value});
  start=end;
 }
 if(text.slice(start).trim())parts.push({start,end:text.length,text:text.slice(start).trim()});
 if(!parts.length)return null;
 const at=Number.isFinite(activeChar)&&activeChar>=0?Math.min(text.length-1,activeChar):0;
 const part=parts.find(p=>at<p.end)||parts[parts.length-1];
 const speech=part.text;
 if(/\b(?:don't|do not|without)\s+(?:face|turn|use|open|show)\b/i.test(speech))return null;
 const qiblaCue=(QIBLA.test(speech)||MAKKAH.test(speech))&&FACING.test(speech);
 if(qiblaCue){
  // The clause may contain multiple steps joined by "then" or "and".
  // Do not preview a subsequent Qibla action while the earlier Wudu or
  // Takbir instruction is still being spoken.
  const pieces=speech.split(/\b(?:then|next|after that|and then)\b/i);
  if(pieces.length>1&&POSTURE.test(speech)){
   const local=Math.max(0,at-part.start);
   let offset=0;
   for(const piece of pieces){
    const index=speech.indexOf(piece,offset);
    if(local<index+piece.length||piece===pieces.at(-1)){
     if(!((QIBLA.test(piece)||MAKKAH.test(piece))&&FACING.test(piece)))return null;
     return {mode:"qibla",start:part.start+index,end:part.start+index+piece.length};
    }
    offset=index+piece.length;
   }
  }
  return {mode:"qibla",start:part.start,end:part.end};
 }
 if(POSTURE.test(speech))return null;
 if(CARDINAL.test(speech)&&/\b(?:head|travel|move|go|point|turn|face|facing|orient|toward|towards|direction|bearing|compass)\b/i.test(speech))
  return {mode:"compass",start:part.start,end:part.end};
 return null;
}
export function hudHudDirectionScene(question="",narration=""){
 return hudHudDirectionRequest(question)||hudHudDirectionBeat(narration)?.mode||null;
}
export const HUDHUD_DIRECTION_PREVIEW_MS=10_000;

/** First-party app capabilities; no user's GPS or orientation is available to this model. */
export const HUDHUD_COMPASS_CAPABILITY=[
 "1Muslim.Live Search Home DOES have a built-in live compass and a Qibla navigator. Never falsely tell users the platform has no compass or cannot display one.",
 "When asked to see the compass or Qibla direction, the Home media stage displays the real device-orientation compass, not a generic stock photo. The KAABA badge uses GPS and a true-north bearing to Makkah. In a prayer lesson, reserve the compass for the actual facing-direction step, not Wudu, Takbir, recitation, bowing or prostration. Continue the lesson normally.",
 "Tap the compass dial to enable device motion and refresh GPS. When needed, explain how to allow access on iPhone. The AI has no direct access to GPS, heading, calibration or permissions, so do not invent a location, Qibla angle, heading, alignment status, route, or authorization outcome.",
 "This native capability is independently verified by first-party application code, even if no search match exists. Do not invent street routes; ordinary informational compass questions can receive a normal educational answer."
].join(" ");
export function hudHudCompassFeatureReply(question=""){
 const q=String(question||"").trim().replace(/\s+/g," ").slice(0,400);
 if(!hudHudDirectionRequest(q))return null;
 if(!/(?:\bcompass\b|\bqibla(?:h)?\b|\bkaaba\b|\bka'bah\b|\b(?:what|which) direction (?:do|should|must) (?:i|we) (?:pray|face)\b|\bwhich way (?:should|do) (?:i|we) (?:pray|face)\b)/i.test(q))return null;
 if(!/(?:\b(?:can|could|will|would)\s+(?:you\s+)?(?:show|open|display|bring up|find)\b|\b(?:show|open|display|bring up|pull up|let me see|i want to see|where is|how do i open|can i see|can we see|do you have|does (?:this|1muslim|hudhud) have|is there|is it available|where do i find)\b|\b(?:what|which) direction (?:do|should|must) (?:i|we) (?:pray|face)\b|\bwhich way (?:should|do) (?:i|we) (?:pray|face)\b)/i.test(q))return null;
 if(/\b(?:kaaba|kabah|ka\x27bah)\b/i.test(q)&&/\b(?:photos?|pictures?|images?|history|significance)\b/i.test(q)&&!/\b(?:direction|compass|qibla|which way|face|facing)\b/i.test(q))return null;
 const prayer=/(?:\bqibla(?:h)?\b|\bkaaba\b|\bka'bah\b|\b(?:what|which) direction (?:do|should|must) (?:i|we) (?:pray|face)\b|\b(?:pray|prayer|salah)\b.{0,35}\b(?:face|direction|way)\b)/i.test(q);
 return prayer?"Yes, HudHud has a live Qibla compass. Muslims pray facing the Kaaba in Makkah. Tap the compass to allow motion and location access and see the direction to the Kaaba.":
  "Yes, 1Muslim.Live has a built-in live compass. It appears above in HudHud's media display. Tap the compass to enable motion and refresh your location. The Kaaba marker shows Makkah's direction after location access is allowed.";
}
