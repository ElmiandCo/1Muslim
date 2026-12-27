import {hudHudPublicBeatFocus} from "./hudhud-public-scene-topics.ts";
import {constraints,matchesContext} from "./hudhud-visual-training.ts";
import {hudHudScreenIdentificationQuestion} from "./hudhud-screen-media.ts";
/**
 * Bounded public, concrete topics extracted from ordinary natural language.
 * Unlike manual animal/product catalogs, a new everyday object does not need
 * a new hard-coded keyword entry before HudHud may request sourced imagery.
 *
 * This is NOT an open "search the answer" pipe: only the short, sanitized
 * question subject and its numbered editorial headings become provider labels.
 * No names inferred from biographies, chats, profiles, or private documents.
 */
export type HudHudOpenVisualCue={start:number;end:number;spoken:string;query:string;openHeading:{subject:string;heading:string}};
const PRIVATE=/\b(?:my|mine|our|ours|your|yours|their|his|her|its|private|confidential|secret|password|passcode|account|profile|address|email|phone|medical|diagnosis|banking details|bank account|credit card|ssn|social security|patient|salary|coworker|manager|employee|personal|file|document|upload|inbox|contacts?|location history)\b|@|https?:\/\//i;
const NO_IMAGES=/\b(?:no\s+(?:images?|photos?|pictures?)|text[- ]only|without\s+(?:any\s+)?(?:images?|photos?|pictures?)|(?:don['’]t|do\s+not|never)\s+(?:show|display|include|fetch|use)\s+(?:me\s+)?(?:any\s+)?(?:images?|photos?|pictures?))\b/i;
// Keep overview retrieval, locked subjects and narration cues on one explicit opt-out rule.
export function hudHudImageOptOut(question:string):boolean{return NO_IMAGES.test(question);}
const SCRIPTURE=/\b(?:prophet|messenger of allah|sallallahu|qur['’]?an|surah|ayah|hadith|nabi|rasulullah)\b/i;
const NONSUBJECT=/^(?:i|you|we|they|he|she|it|what|how|why|who|where|when|which|something|anything|nothing|everything|some|these|those|the|this|that|there|here|please|help|information|facts|things|stuff|photo|image|pictures|videos|movies|names|examples|several|best|latest|today)$/i;
const QUESTION_ROOT=/^(?:(?:hey[, ]+)?(?:hud[\s-]?hud|hood[\s-]?hood)[,:]?\s*)?(?:(?:please)\s+)?(?:(?:tell|teach)(?:\s+(?:me|us))?\s+about|explain(?:\s+(?:to\s+me|to\s+us|the))?|show(?:\s+(?:me|us))?(?:\s+(?:pictures?|images?|photos?))?\s+(?:of|about)?|what(?:'s|\s+(?:is|are|was|were|about))|how\s+(?:does|do|did)|why\s+(?:does|do|did)|what\s+does|compare|describe|search\s+(?:for|about)|give\s+(?:me|us)\s+(?:information\s+on|facts\s+about))\s+/i;
const TAIL=/\s+(?:do|does|work|works|function|functions|operate|operates|eat|live|move|breathe|communicate|happen|grow|form|originate|mean|means|start|begin|look|behave|survive|differ|change|evolve|produce|help|matter)\b.*$/i;
const MODIFIER=/\s+(?:in\s+simple\s+terms|for\s+beginners|step\s+by\s+step|in\s+detail|chronologically|in\s+order|with\s+(?:photos?|pictures?|images?)|and\s+(?:show|include|find)\s+(?:photos?|pictures?|images?))$/i;
const NON_VISUAL_HEADING=/\b(?:introduction|conclusion|summary|overview|key\s+takeaways?|final\s+thoughts?|important|why\s+it\s+matters?|who|what|where|when|how|here|there|example|examples|next|first|last|note|notes|steps?|tips?)\b/i;
// Standalone Markdown section headings, including complete bold-only lines,
// are real narration beats too. Inline emphasis in ordinary prose is not.
const HEADINGS=/^[ \t]*(?:(?:#{1,4}[ \t]+)(?:(?:\*{1,2})?(?:\d{1,2}[.)]|[-•])[ \t]*)?|(?:\*{1,2})?(?:\d{1,2}[.)]|[-•])[ \t]*|(?=\*\*[^*\r\n]{3,75}\*\*[ \t]*$))(?:\*{1,2})?(.{3,100})$/gm;

function readable(value:string):string|null{
 const clean=value.replace(/\*|_|[“”"‘’]/g,"")
  .replace(/^\s*(?:the|a|an)\s+/i,"").replace(/[?!.:;,]+$/,"")
  .replace(/\s+/g," ").trim();
 if(clean.length<3||clean.length>67||clean.split(" ").length>6||
  !/[a-z]{3}/i.test(clean)||NONSUBJECT.test(clean)||
  PRIVATE.test(clean)||SCRIPTURE.test(clean)||/[<>\\{}\[\]$%@]/.test(clean)||
  /(?:\d{4,}|[=|;])/.test(clean))return null;
 return clean;
}
export function hudHudOpenPublicPhotoSubject(question:string):string|null{
 // Fail closed rather than dropping a late privacy or no-image instruction.
 const full=question.trim();
 if(full.length>240)return null;
 const q=full.replace(/[?!.,]+$/,"");
 if(!q||PRIVATE.test(q)||hudHudImageOptOut(q)||SCRIPTURE.test(q)||q.includes("\n"))return null;
 let subject=q.match(QUESTION_ROOT)?.[0];
 if(!subject){
  // A submitted 1–3 word topic ("octopuses", "microscopes") is a public
  // search subject. Do not treat a sentence as an anonymous public entity.
  if(q.split(/\s+/).length>3||/^what\s+about$/i.test(q))return null;
  return readable(q);
 }
 const raw=q.slice(subject.length).replace(/^(?:about|of|on|for)\s+/i,"")
  .replace(MODIFIER,"").replace(TAIL,"").trim();
 // "Tell me about sea turtles" -> source search "sea turtles"; whereas
 // "how do jellyfish move?" -> source search "jellyfish".
 return readable(raw);
}
/** The numbered heading (not full narration) augments a concrete public
 * subject. A new topic such as "octopus camouflage" is indexed automatically,
 * without a user having to say "show me photographs" or a new hard-coded ID.
 */
export function hudHudOpenNarrationPhotoCues(
 question:string,answer:string,limit=5
):HudHudOpenVisualCue[]{
 const subject=hudHudOpenPublicPhotoSubject(question);
 if(!subject||!answer.trim()||!Number.isFinite(limit)||limit<1)return [];
 const text=answer.slice(0,5500),result:HudHudOpenVisualCue[]=[];
 let previousKey="";
 for(const match of text.matchAll(HEADINGS)){
  // Search normalization and exact speech anchors are separate. Articles,
  // Markdown and repeated spaces must not shift the original narration span.
  const captured=match[1];
  const body=captured.replace(/^[ \t]*\*{0,2}[ \t]*/,"");
  const spoken=body.split(/[:—–]|\s+-\s+/,1)[0].replace(/[ \t]+#+[ \t]*$/,"")
   .replace(/\*{1,2}[ \t]*$/,"").trimEnd();
  const heading=readable(spoken);
  if(!heading||NON_VISUAL_HEADING.test(heading)||
   heading.toLowerCase()===subject.toLowerCase())continue;
  // Keep the complete distinguishing heading in the provider/cache key.
  // The image route normalizes to 120 characters; never send a clipped
  // phrase that can alias a different beat or lose its caption evidence.
  const query=subject+" "+heading;
  if(query.length>120)continue;
  const key=query.toLowerCase();
  if(previousKey===key)continue;
  // Prevent accidental headings that are full claims/sentences.
  if(/\b(?:is|are|was|were|has|have|could|would|should|because|if|then)\b/i.test(heading))continue;
  const offset=(match.index??0)+match[0].length-body.length;
  previousKey=key;result.push({start:offset,end:offset+spoken.length,spoken,query,
   openHeading:{subject,heading}});
  if(result.length>=Math.max(1,Math.min(Math.floor(limit),6)))break;
 }
 return result;
}
export function hudHudOpenPhotoTopics(question:string,answer:string):string[]{
 const first=hudHudOpenPublicPhotoSubject(question);
 if(!first)return [];
 // Narration may revisit a heading with different capitalization. Keep its
 // cue, but use one case-insensitive retrieval identity for the same topic.
 const seen=new Set<string>(),topics:string[]=[];
 for(const query of [first,...hudHudOpenNarrationPhotoCues(question,answer,5).map(c=>c.query)]){
  const key=query.toLowerCase();
  if(seen.has(key))continue;
  seen.add(key);topics.push(query);
 }
 return topics.slice(0,6);
}

// Resolve a complete noun phrase before the individual keyword lanes run.
// These aliases disambiguate common names. Other noun phrases use the same
// ordered whole-phrase check without requiring an entry in a species list.
const entities:[string,RegExp][]=[
 ["mountain lion",/\b(?:mountain lions?|cougars?|pumas?|puma concolor|catamounts?)\b/i],
 ["sea lion",/\bsea lions?\b/i],
 ["red panda",/\b(?:red pandas?|ailurus fulgens|lesser pandas?)\b/i],
 ["New York",/\b(?:new york(?: city)?|nyc)\b/i]
];
const normalize=(s:string)=>s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu," ").trim();
export function visualLock(question:string):string|null{
 // An identification clue is not the actual visual subject. Let the answer
 // resolve the public screen title instead of locking "that cartoon".
 if(hudHudScreenIdentificationQuestion(question))return null;
 if(!question||PRIVATE.test(question)||SCRIPTURE.test(question)||hudHudImageOptOut(question)||question.length>360)return null;
 const revised=question.split(/\b(?:actually|i meant?|make that|rather than that|correction|scratch that|no[, ]+instead)\b[:, ]*/i).at(-1)!
  .replace(/\s+and (?:please )?(?:show|give|find|include)(?: me)?(?: some)? (?:images?|pictures?|photos?)[.!?]*$/i,"")
  .replace(/,?\s+not\s+(?:a |the )?.*$/i,"").trim();
 if(/\b(?:compare|versus|vs|and|or|types|kinds|differences?|list|examples|timeline|history of|movies?|characters?|panes?|screens?|map|weather|directions)\b/i.test(revised))return null;
 // Broad family travel describes several activities, not a locked
 // composite object. Keep explicit single-photo and product constraints.
 if(hudHudPublicBeatFocus(revised)?.id==="family-road-trip"&&
  !/^(?:please\s+)?(?:show|display|find|pictures?|photos?|images?)\b/i.test(revised)&&
  !/\b(?:ferrari|porsche|lamborghini|mustang|toyota|bmw|tesla|honda|mercedes|19\d{2}|20\d{2})\b/i.test(revised)&&!constraints(revised).color)return null;
 const text=normalize(revised);
 for(const [name,match] of entities){
  if(!match.test(text))continue;
  if(name==="mountain lion"&&/\b(?:shoes?|brand|sneakers?|sportswear|ford|mac os|os x|team)\b/.test(text))return null;
  if(name==="New York"&&/\b(?:yankees|times|knicks|mets|giants|jets|rangers|stock exchange|pizza|university)\b/.test(text))break;
  return name;
 }
 if(/^(?:why|how|when|where|who|which)\b/i.test(revised)||/\b(?:places|states|these|those|teach|learn|wildlife|countries|cities|landmarks|history|geography)\b/i.test(revised))return null;
 const cleaned=revised.replace(/^(?:please )?(?:show me|show|display|find) (?:a |an |the )?(?:(?:photo|picture|image)s? of )?/i,"Tell me about ");
 const raw=hudHudOpenPublicPhotoSubject(cleaned);
 if(!raw)return null;
 const phrase=normalize(raw);
 if(!/^[\p{L}]+(?: [\p{L}]+){1,3}$/u.test(phrase)||
  /\b(?:tell|me|show|photo|picture|images?|videos?|what|when|where|who|can|you|have|i|how|why|do|does|are|is|in|on|at|of|for|to|from|with|by|about|make|more|some|all|please|beautiful|facts|best|biggest|largest|different|popular|famous|first|most|top|story|today|world|explain|sounds?|news|time|work|happens?|happened|called|like|look|details|important|information|machine learning|solar system|industrial revolution)\b/.test(phrase))return null;
 return phrase;
}
export function namedCompound(input:string){
 const phrase=normalize(input);
 return entities.find(([name])=>name.toLowerCase()===phrase)?.[0]||null;
}
export function visualEvidence(title:string,subject:string|null):boolean{
 if(!subject)return true;
 const caption=normalize(title||"");
 if(!caption)return false;
 // "New Apple products" is a temporal constraint. Licensed captions
 // normally give the model name, not those exact search words.
 if(constraints(subject).current)return matchesContext(title,subject);
 const entity=entities.find(([name])=>name.toLowerCase()===subject.toLowerCase());
 if(entity){
  if(entity[0]==="mountain lion"&&/\b(?:sneakers?|shoes?|brand|logo|jersey|team|ford|apple|os x|wallpaper for mac)\b/.test(caption))return false;
  if(entity[0]==="New York"&&/\b(?:new york times|yorkshire|knicks|yankees|jets|mets)\b/.test(caption))return false;
  return entity[1].test(caption);
 }
 const base=normalize(subject).replace(/([^s])s$/,"$1");
 return !!base&&[base,base+"s",base+"es"].some(form=>(" "+caption+" ").includes(" "+form+" "));
}
