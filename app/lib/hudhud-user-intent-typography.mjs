/**
 * Presentation-only interpretation of one consented, in-memory speech turn.
 * ASR can revise any interim word; stable offset/text IDs keep unchanged
 * words from restarting their animations. No storage, audio or network calls.
 */
export const HUDHUD_WORD_HOLDS_MS=Object.freeze([500,1000,1500,2000,2500,3000,3500,4000]);
const ORDINALS=Object.freeze({first:0,second:1,third:2,fourth:3,fifth:4,sixth:5,seventh:6,eighth:7,ninth:8});
const FILLER=new Set(("a an the and or but of to in on at for from with by it its that this these those " +
 "i me my mine we us our you your yours he she they them is are was were be been being " +
 "do did does can could would should will may might just uh um hmm okay ok right yes " +
 "so then really very quite now what when where who why how about like want wanted " +
 "please some any there here again also thing things one two more much many not no " +
 "have has had let lets going gonna get got that").split(/\s+/));
const ACTIONS=new Set(("search find show explain compare teach build fix create add change remove delete " +
 "summarize design calculate open display discover develop update deploy create translate").split(" "));
const SUBJECTS=new Set(("ai ux ui app apps cats dogs love angry happy sad quran islam coding photos images " +
 "powerapps powerpoint website platform muslim hudhud").split(" "));
const EMOTIONS=new Map([["love","love"],["loved","love"],["loving","love"],
 ["angry","angry"],["anger","angry"],["furious","angry"]]);
const EDIT=/\b(?:never\s*mind|scratch|forget|delete|erase|remove|cancel)\b(?:[\s,.!?]+(?:that|the|my|just|only|please|whole|particular|previous|earlier|number|of)){0,6}[\s,.!?]+(?:the\s+)?(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|last)\b(?:\s+(?:thing|item|one|point|request|topic|part|instruction))?/gi;
const GROUP=/\b(?:first(?:ly)?|second(?:ly)?|third(?:ly)?|fourth|fifth|sixth|and\s+then|and\s+also|also|next|finally|another\s+thing)\b/gi;
const tidy=t=>String(t||"").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,"");
const wordHash=s=>{let h=2166136261;for(const c of s){h=Math.imul(h^c.charCodeAt(0),16777619)}return h>>>0};
export const hudHudWordHoldMs=(word,index=0)=>{
 const w=tidy(word).toLocaleLowerCase();
 return HUDHUD_WORD_HOLDS_MS[(wordHash(w)+Math.max(0,index))%HUDHUD_WORD_HOLDS_MS.length];
};
export const hudHudWordImportance=(word)=>{
 const clean=tidy(word),low=clean.toLocaleLowerCase();
 if(!low||FILLER.has(low))return 0;
 if(ACTIONS.has(low)||SUBJECTS.has(low)||EMOTIONS.has(low)||/\d/.test(low)||/^[A-Z]{2,7}$/.test(clean))return 3;
 if(clean.length>=7||/^[A-Z][a-z]{3,}$/.test(clean))return 2;
 if(clean.length>=4)return 1;
 return 0;
};
export const hudHudWordEmotion=(word)=>EMOTIONS.get(tidy(word).toLocaleLowerCase())||"none";
function maskedEdits(source){
 const canceled=[];
 const clean=source.replace(EDIT,(match,which)=>{
  canceled.push(which.toLowerCase());
  // Preserve offsets for existing words under streaming transcription.
  return " ".repeat(match.length);
 });
 return {clean,canceled};
}
export function hudHudVoiceIntentPlan(raw){
 const source=String(raw||"").slice(0,8000);
 const {clean,canceled}=maskedEdits(source);
 // Explicit enumeration and sentence boundaries form independent request
 // groups. A later "delete the second thing" never erases the other groups.
 const words=[...clean.matchAll(/\S+/gu)].map((match,index)=>({
  text:match[0],start:match.index??0,index
 }));
 const groups=[];let current=[];let lastEnd=0;
 const boundaries=[...clean.matchAll(GROUP)].map(m=>m.index??0);
 for(const w of words){
  const gap=clean.slice(lastEnd,w.start);
  const leading=tidy(w.text).toLocaleLowerCase();
  const grouping=boundaries.some(n=>n>=lastEnd&&n<=w.start) ||
   ((/[\n;!?]/.test(gap)||/[.!?;]$/.test(current.at(-1)?.text||""))&&current.length>1);
  if(grouping&&current.length){groups.push(current);current=[]}
  current.push(w);lastEnd=w.start+w.text.length;
 }
 if(current.length)groups.push(current);
 // Punctuation left behind by a masked correction is not an extra request.
 for(let i=groups.length-1;i>=0;i--)if(!groups[i].some(w=>tidy(w.text)))groups.splice(i,1);
 if(!groups.length)return {tokens:[],groups:[],canceled,signature:""};
 const canceledNumbers=new Set(canceled.flatMap(name=>name==="last"?[groups.length-1]:
  ORDINALS[name]!==undefined?[ORDINALS[name]]:[]));
 const kept=groups.map((chunk,index)=>({index,words:chunk,
  text:chunk.map(item=>item.text).join(" "),deleted:canceledNumbers.has(index)}));
 const tokens=kept.filter(group=>!group.deleted).flatMap(group=>group.words.filter(w=>tidy(w.text)).map(w=>{
  const importance=hudHudWordImportance(w.text);
  const base=hudHudWordHoldMs(w.text,w.index);
  // Non-keywords leave promptly. Confident subjects take 1–4 seconds;
  // uncertain content receives a last, fifth-second review.
  const holdMs=importance>=3?Math.max(1000,base):
   importance===2?Math.max(2500,base):
   importance===1?5000:base;
  return {
   id:w.start+":"+w.text,text:w.text,index:w.index,group:group.index,
   importance,holdMs,promote:importance>=1,
   emotion:hudHudWordEmotion(w.text),
   weight:importance>=3?720:importance===2?630:500,
   size:importance>=3?"large":importance===2?"medium":"regular"
  };
 }));
 return {tokens,groups:kept,canceled,signature:tokens.map(t=>t.id).join("|")};
}
export function hudHudKeywordFlightMs(distancePx){
 const distance=Math.max(0,Number.isFinite(distancePx)?distancePx:0);
 return Math.min(3000,Math.max(1000,Math.round(1000+distance*5)));
}
/**
 * Transform only explicit ordinal removals for submitted voice search.
 * Without an unmistakable ordinal directive, leave the original query alone.
 */
export function hudHudVoiceApplySelectiveEdit(raw){
 const input=String(raw||"");
 const result=hudHudVoiceIntentPlan(input);
 if(!result.canceled.length)return input;
 const kept=result.groups.filter(group=>!group.deleted).map(group=>
  group.text.replace(/^[^\p{L}\p{N}]+/gu,"").replace(/[^\p{L}\p{N}]+$/gu,"")
   .replace(/\s+/gu," ").trim()).filter(Boolean).join("; ");
 return kept||input;
}
