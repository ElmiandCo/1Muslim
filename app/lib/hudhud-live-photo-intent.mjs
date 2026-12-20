/**
 * Opt-in fast photo lane: exact public subject from incomplete voice text.
 * Pure parser; never submits a search, starts the microphone or stores audio.
 */
const request=/(?:^|[.!?]\s*)(?:(?:hey|hello|okay|ok|um|uh|hudhud|hud hud)[,\s]+)*(?:(?:please\s+)?show(?:\s+me|\s+us)?|(?:can|could|would)\s+you\s+(?:please\s+)?show\s+me|i\s+(?:want|would\s+like)\s+to\s+see)\s+/gi;
const unsafe=/\b(?:my|mine|our|ours|private|personal|password|passcode|login|profile|account|address|email|phone number|medical|diagnosis|bank|credit|ssn|social security|secret|confidential|school record|private message)\b|@|https?:\/\//i;
const correction=/\b(?:no\s+wait|wait\s+no|actually|i\s+mean|instead|make\s+that|rather)\b\s*[,.:;]?\s*/gi;
// A dependent pronoun is not a standalone public entity. Wait for a settled
// conversation resolver; never send it (or a guessed name) to a photo source.
// Explicit named film titles remain eligible, e.g. "the movie Her".
function unresolvedSubject(raw){
 const subject=String(raw||"").replace(/^[\s"“]+|[\s"”.,!?;:]+$/g,"").replace(/\s+/g," ").trim();
 return /^(?:he|him|she|her|they|them|it|this|that|these|those)(?:$|\s+(?:please|again|too|both|all|for me|for us|in|on|with|at|from|standing|sitting)\b)/i.test(subject)||
  /^(?:his|her|their|its)\s+(?:face|portrait|headshot|appearance|picture|photo|image|costume|outfit|character|actor|actress|movie|film)\b/i.test(subject)||
  /^(?:this|that|these|those|(?:the\s+)?(?:same|previous|last|other))\s+(?:one|ones|person|people|man|woman|actor|actors|actress|character|characters|animal|animals|place|movie|film|object|thing)(?:s)?(?:$|\s)/i.test(subject);
}
/** A final explicit photo request may depend on prior conversation, but a
 * referent is not itself a provider query. No conversation text is sent here. */
export function hudHudUnresolvedPhotoReference(raw){
 const request=String(raw||"").trim().replace(/\s+/g," ").slice(0,500);
 const photo=request.match(/^(?:(?:hey|hello|okay|ok|um|uh|hudhud|hud hud)[,\s]+)*(?:please\s+)?(?:(?:(?:can|could|would|will)\s+you\s+)?(?:please\s+)?(?:show|find|display|give|send|get|fetch|pull up|bring up|look up|search for|see|view)\s+(?:(?:me|us)\s+)?|(?:can|could|may)\s+i\s+see\s+|i\s+(?:want|would like)\s+to\s+see\s+)?(?:(?:a|an|the|some|more|a few)\s+)?(?:photos?|pictures?|images?|photographs?|pics?)\s+(?:of|showing|for|about)\s+(.+)$/i);
 return !!photo&&unresolvedSubject(photo[1]);
}
/** @returns {string|null} Only the public subject, never transcript text. */
export function hudHudLivePhotoSubject(raw){
 const speech=String(raw||"").replace(/\s+/gu," ").trim().slice(0,500);
 if(!speech)return null;
 const hits=[...speech.matchAll(request)],last=hits.at(-1);
 if(!last||last.index===undefined)return null;
 let subject=speech.slice(last.index+last[0].length).trim();
 // Cancellation is not a public image subject. A later complete explicit
 // request can still win because the parser starts at the last request.
 if(/\b(?:never\s*mind|forget (?:that|it)|cancel (?:that|it))\b/i.test(subject))return null;
 const revisions=[...subject.matchAll(correction)];
 if(revisions.length){
  const rev=revisions.at(-1);
  subject=subject.slice(rev.index+rev[0].length).trim()
   .replace(/^(?:please\s+)?show\s+(?:me|us)\s+/i,"");
 }
 // Parse the media wrapper once, including after a correction and with a
 // singular determiner. "A photo of yourself" must not become an external
 // search subject before the settled first-party reply.
 subject=subject.replace(/^(?:(?:a|an|the|some|a\s+few|more)\s+)?(?:photos?|pictures?|images?|photographs?)\s+(?:of|for)\s+/i,"")
  .replace(/^(?:a\s+few|more|a|an|the|some)\s+/i,"").replace(/[.!?,;:]+$/g,"").replace(/\s+/g," ").trim();
 // A self-reference with a polite suffix or mixed request is not a
 // standalone public subject. Let the settled conversation resolve it.
 if(/^(?:you|yourself)(?:\s*[,;:]?\s+(?:please|for me|and|or|with|next to)\b.*)?$/i.test(subject))return null;
 // The Home color stage and follow-up context own these requests. A generic
 // photo lookup here would produce an unrelated or misleading frame.
 if(/^(?:this|that|it|me|us|you|how|why|what|where|when|red|blue|green|purple|pink|yellow|orange|black|white|grey|gray)$/i.test(subject))return null;
 // Assistant self-references, local interface actions and unfinished media
 // nouns must not enter the external photo lane. Anchor the rejection so
 // public named topics are not automatically treated as assistant pronouns.
 if(/^(?:yourself|you(?:r)?(?:\s+(?:own\s+)?(?:orb|face|picture|photo|image|avatar|logo|identity|appearance|purpose|abilities|skills|progress|usage|capabilities|features|settings|account|screen|interface|voice|name|options|work|history|subscription|plan|membership|answer|response|presentation|help|menu|controls|buttons)(?:\s+.*)?)?|(?:hud\s?hud|hood\s?hood)(?:'s)?(?:\s+(?:orb|logo|avatar|face|progress|usage|settings|capabilities|interface|voice|features|menu|controls|buttons)(?:\s+.*)?)?)$/i.test(subject))return null;
 if(/^(?:how|what|where|when|why|whether|if|which)\s+(?:you|i|we|it|do|does|can|could|would|should|is|are)\b/i.test(subject))return null;
 if(/^(?:photos?|pictures?|images?|photographs?)(?:\s+(?:of|for))?$/i.test(subject))return null;
 if(!subject||unresolvedSubject(subject)||unsafe.test(subject)||subject.length<2||subject.length>95||
  subject.split(" ").length>10||
  /\b(?:and|or|but|of|for|with|to|a|an|the|uh|um|actually|instead|wait)\s*$/i.test(subject)||
  !/^[\p{L}\p{N}][\p{L}\p{N}\s'.()&-]*$/u.test(subject))return null;
 return subject;
}
