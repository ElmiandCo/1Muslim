/** Ephemeral voice continuation and public-person image focus.
 * Never send raw speech, personal names or a prior conversation to image APIs.
 * Public-person photo cues are finite and must match the FULL name in source
 * captions. No unrelated "Gates" photo for Bill Gates.
 */
const PUBLIC_PEOPLE=[
 "Bill Gates","Charles Babbage","Alan Turing","Ada Lovelace",
 "Steve Jobs","Steve Wozniak","Grace Hopper","John von Neumann",
 "Tim Berners-Lee","Claude Shannon","Konrad Zuse","Herman Hollerith",
 "Nikola Tesla","Thomas Edison","Albert Einstein","Marie Curie",
 "Isaac Newton","Galileo Galilei","George Washington",
 "Abraham Lincoln","Franklin D. Roosevelt","Theodore Roosevelt",
 "Martin Luther King Jr.","Nelson Mandela"
] as const;
const privateSpeech=/\b(?:password|passcode|ssn|medical|confidential|bank account|my spouse|my child|my friend|my neighbor|my colleague|my address|phone number|email address)\b/i;
const quoteEscape=(word:string)=>word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const norm=(value:string)=>value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
 .replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();

/** Stop narration on "wait", but strip it from a FOLLOWING actual request.
 * Alone "wait wait wait" must NEVER become a search query.
 */
export function hudHudStripWaitFromRequest(raw:string):string{
 const spoken=raw.replace(/\s+/gu," ").trim().slice(0,1200);
 return spoken.replace(/^(?:(?:hey\s+)?hud\s?hud[\s,.:!?-]+)?(?:wait(?:[\s,.:!?-]+wait){0,4}|hold on|hold up|hang on|stop right there|stop|pause)[\s,.:!?-]+/i,"").trim();
}
export function hudHudPublicPersonMention(raw:string):string|null{
 if(!raw||privateSpeech.test(raw)||/@|\b\d{6,}\b/.test(raw))return null;
 const t=norm(raw.slice(0,700));
 return PUBLIC_PEOPLE.find(name=>new RegExp("\\b"+norm(name).split(" ").map(quoteEscape).join("\\s+")+"\\b","i").test(t))||null;
}
export function hudHudPublicPersonCaptionMatches(title:string,person:string):boolean{
 if(!person||!PUBLIC_PEOPLE.some(name=>name===person))return false;
 const caption=norm(title),parts=norm(person).split(" ");
 if(parts.length<2)return false;
 // Extra article/photo-site words are okay, but all name components must be
 // adjacent, in order, rather than appearing somewhere unrelated in a caption.
 return (" "+caption+" ").includes(" "+parts.join(" ")+" ")&&
  !/\b(?:babies|baby|family|children|child|son|daughter|birthday cake|billboard gates|gated community)\b/i.test(title);
}
/** Spoken belief statements about a historical invention are questions,
 * not meaningless chat. Ground "it" in the last visible PUBLIC question.
 * Never invent the referent from a private or unrelated conversation.
 */
export function hudHudResolveSpokenFollowup(raw:string,priorQuestion=""):string{
 const clean=hudHudStripWaitFromRequest(raw);
 if(!clean)return "";
 const person=hudHudPublicPersonMention(clean);
 const context=(priorQuestion+" "+clean).slice(0,650);
 const inventionContext=/\b(?:computers?|computing|eniac|babba?ge|first computer|invention of computers?)\b/i.test(context);
 const doubting=/\b(?:i\s+(?:thought|think|assumed|believed)|didn.?t\s+(?:he|she|they)|wasn.?t\s+it|i\s+(?:heard|was told)|i\s+was\s+under\s+the\s+impression)\b/i.test(clean);
 const invented=/\b(?:invent(?:ed)?|made|built|created|developed|came\s+up\s+with|was\s+by|by)\b/i.test(clean);
 if(person&&inventionContext&&doubting&&invented)
  return "Did "+person+" invent the computer?";
 return clean;
}

/** Exact machinery, named inventors and documented early computing must be
 * present in provider captions for the computer-INVENTION scene. A random
 * person's family image, laptop product or generic coder is not evidence. */
export function hudHudComputerInventionSubject(text:string):boolean{
 return /\b(?:computers?|computing|eniac)\b/i.test(text)&&
  /\b(?:invent(?:ion|ed|or|ors)?|history|origin|first|earliest|created|developed|began|beginning)\b/i.test(text);
}
export function hudHudHistoricalComputerCaptionMatches(title:string):boolean{
 return /\b(?:eniac|univac|colossus|babbage|difference engine|analytical engine|early\s+(?:computer|computing)|first\s+computer|vintage\s+computer|computer\s+(?:museum|history|invention)|historic\s+computer|1940s?\s+computer|1950s?\s+(?:computer|mainframe)|mainframe\s+computer)\b/i.test(title)&&
 !/\b(?:family|baby|child|children|stock photography)\b/i.test(title);
}
