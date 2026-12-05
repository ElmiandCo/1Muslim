/**
 * Opt-in fast photo lane: exact public subject from incomplete voice text.
 * Pure parser; never submits a search, starts the microphone or stores audio.
 */
const request=/(?:^|[.!?]\s*)(?:(?:hey|hello|okay|ok|um|uh|hudhud|hud hud)[,\s]+)*(?:(?:please\s+)?show(?:\s+me|\s+us)?|(?:can|could|would)\s+you\s+(?:please\s+)?show\s+me|i\s+(?:want|would\s+like)\s+to\s+see)\s+(?:(?:some|a\s+few|the|more)\s+)?(?:photos?|pictures?|images?|photographs?)\s+(?:of|for)\s+/gi;
const unsafe=/\b(?:my|mine|our|ours|private|personal|password|passcode|login|profile|account|address|email|phone number|medical|diagnosis|bank|credit|ssn|social security|secret|confidential|school record|private message)\b|@|https?:\/\//i;
const correction=/\b(?:no\s+wait|wait\s+no|actually|i\s+mean|instead|make\s+that|rather)\b\s*[,.:;]?\s*/gi;
/** @returns {string|null} Only the public subject, never transcript text. */
export function hudHudLivePhotoSubject(raw){
 const speech=String(raw||"").replace(/\s+/gu," ").trim().slice(0,500);
 if(!speech)return null;
 const hits=[...speech.matchAll(request)],last=hits.at(-1);
 if(!last||last.index===undefined)return null;
 let subject=speech.slice(last.index+last[0].length).trim();
 const revisions=[...subject.matchAll(correction)];
 if(revisions.length){
  const rev=revisions.at(-1);
  subject=subject.slice(rev.index+rev[0].length).trim()
   .replace(/^(?:(?:please\s+)?show\s+me\s+)?(?:photos?|pictures?|images?)\s+(?:of|for)\s+/i,"");
 }
 subject=subject.replace(/^(?:a|an|the|some)\s+/i,"").replace(/[.!?,;:]+$/g,"").replace(/\s+/g," ").trim();
 if(!subject||unsafe.test(subject)||subject.length<2||subject.length>95||
  subject.split(" ").length>10||
  /\b(?:and|or|but|of|for|with|to|a|an|the|uh|um|actually|instead|wait)\s*$/i.test(subject)||
  !/^[\p{L}\p{N}][\p{L}\p{N}\s'.()&-]*$/u.test(subject))return null;
 return subject;
}
export const HUDHUD_FAST_PHOTO_MIN_VIEW_MS=2100;

/** Remaining minimum display time for the LAST image actually seen. */
export function hudHudPhotoHoldRemaining(shownAt,now=Date.now()){
 if(!Number.isFinite(shownAt)||shownAt<=0)return 0;
 return Math.max(0,HUDHUD_FAST_PHOTO_MIN_VIEW_MS-Math.max(0,now-shownAt));
}
