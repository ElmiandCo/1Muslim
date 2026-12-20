import {hudHudUnresolvedPhotoReference} from "./hudhud-live-photo-intent.mjs";
import {hudHudExactPublicEntityCues} from "./hudhud-exact-public-entities.ts";
import {hudHudMarvelScreenSubject} from "./hudhud-official-screen-visual.mjs";
import {hudHudPublicTopicsInAnswer} from "./hudhud-public-scene-topics.ts";
import {imageQueryFromHudHud} from "./hudhud-presentation.ts";
import {hudHudScreenPortraitSubject,hudHudScreenPosterSubject,hudHudScreenPortraitCaptionMatches,hudHudScreenPosterCaptionMatches} from "./hudhud-screen-media.ts";

export type ContextPhotoKind="person"|"actor"|"character"|"movie"|"object";
export type ContextPhotoCandidate={kind:ContextPhotoKind;key:string;label:string;query:string};
export type ContextPhotoAnchor={at:number;candidate:ContextPhotoCandidate;mixedScreen:boolean};
export type ContextPhotoResolution={kind:"resolved";candidate:ContextPhotoCandidate;request:string}|{kind:"clarify";question:string};
export type ContextPhotoEvidence={presentation?:{kind:string;query?:unknown};images?:readonly {title?:unknown;pageUrl?:unknown;imageUrl?:unknown;source?:unknown}[]};

// These are public intent candidates, not proof that a picture is displayed.
// The settled source rank, rights and actual client render gates still own that.
const PRIVATE=/\b(?:my|mine|our|ours|your|private|personal|confidential|password|passcode|address|email|phone|account|profile|medical|diagnosis|secret|bank|ssn|social security|friend|neighbor|colleague|family|child|spouse)\b|@|https?:\/\/|\b\d{6,}\b/i;
const BLOCK=/\b(?:qur['’]?an|surah|ayah|hadith|prophet|messenger of allah|allah|no (?:photos?|images?|pictures?)|without (?:photos?|images?|pictures?)|text[- ]only|don't|do not|never mind|cancel|instead|actually|correction|compare|versus|vs\.?)\b/i;
const safe=(s:string)=>!!s&&s.length<=160&&!PRIVATE.test(s)&&!BLOCK.test(s)&&!/[\r\n<>{}]/.test(s);
const norm=(s:string)=>s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").replace(/\bdr\.?\s+doom\b/gi,"doctor doom").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const same=(a:string,b:string)=>norm(a)===norm(b);
const candidate=(kind:ContextPhotoKind,label:string,query=label):ContextPhotoCandidate=>({kind,label,query,key:kind+":"+norm(query)});

function exactCatalog(label:string,question:string):ContextPhotoCandidate|null{
 const people=hudHudExactPublicEntityCues(question,label,20).filter(c=>same(c.query,label));
 if(people.length===1)return candidate(people[0].kind==="person"?"person":"object",people[0].query);
 const screen=hudHudMarvelScreenSubject(label);
 // A franchise/studio is not a fictional person. Never reduce a film
 // title or a multi-character request to the first recognized name.
 if(screen&&same(screen,label)&&!/^(?:avengers|marvel studios|guardians of the galaxy)$/i.test(screen))
  return candidate("character",screen);
 const topics=hudHudPublicTopicsInAnswer(label,12).filter(t=>{
  const match=new RegExp(t.spoken.source,t.spoken.flags.replace(/[gy]/g,"")).exec(label);
  return !!match&&same(match[0],label)&&!/\b(?:islamic|muslim|salah|ramadan|hajj|kaaba|shahada|zakat)\b/i.test(t.query);
 });
 if(topics.length===1)return candidate("object",label,topics[0].query);
 return null;
}
const https=(s:unknown)=>{if(typeof s!=="string")return false;try{return new URL(s).protocol==="https:"}catch{return false}};

// Only an explicitly named actor portrait or film poster that the previous
// settled image route actually returned with matching sourced metadata can
// become an open-world screen candidate. Never extract actor names from
// generated narration, a raw pronoun or an unrelated result.
function screenedCandidate(question:string,evidence?:ContextPhotoEvidence):ContextPhotoCandidate|null{
 if(evidence?.presentation?.kind!=="image"||typeof evidence.presentation.query!=="string")return null;
 const query=evidence.presentation.query;
 const requested=imageQueryFromHudHud(question);
 if(!requested||!same(requested,query)||!safe(query)||query.length>95)return null;
 const actor=hudHudScreenPortraitSubject(query),movie=hudHudScreenPosterSubject(query);
 const label=actor?.name||movie?.title||"";
 if(!safe(label)||!actor&&!movie||/^(?:him|her|them|it|that|this|the actor|the movie|unknown)$/i.test(label))return null;
 const matches=evidence.images?.slice(0,15).some(photo=>{
  if(typeof photo.title!=="string"||typeof photo.source!=="string"||!photo.source.trim()||!https(photo.pageUrl)||!https(photo.imageUrl))return false;
  const title=photo.title;
  return actor?hudHudScreenPortraitCaptionMatches(title,actor):!!movie&&hudHudScreenPosterCaptionMatches(title,movie);
 });
 return matches?candidate(actor?"actor":"movie",label,query):null;
}

export function homeContextPhotoAnchor(question:string,at:number,evidence?:ContextPhotoEvidence):ContextPhotoAnchor|null{
 const q=question.trim().replace(/[.!?]+$/,"").replace(/\s+/g," ");
 if(!safe(q)||!Number.isFinite(at)||hudHudUnresolvedPhotoReference(q))return null;
 const screened=screenedCandidate(q,evidence);
 if(screened)return {at,candidate:screened,mixedScreen:false};
 // An actor/character/film question has more than one possible referent.
 // Recognize only the exact existing public character, not a guessed cast
 // member or an inferred film title. Explicit "that character" can select it.
 const mixed=q.match(/^(?:who (?:is|was|plays|portrays)|who played|tell me about)\s+(.{2,70}?)\s+in\s+(?:the\s+)?(?:new\s+|upcoming\s+)?(.{2,75}?)\s+(?:movie|film)$/i);
 if(mixed){
  const entity=exactCatalog(mixed[1],q);
  return entity?.kind==="character"?{at,candidate:entity,mixedScreen:true}:null;
 }
 const named=q.replace(/^(?:(?:hey\s+)?hud\s?hud[,\s]+)?(?:(?:who|what) (?:is|was|are|were)|tell me about|explain|describe)\s+/i,"");
 const label=imageQueryFromHudHud(q)||named;
 if(!safe(label))return null;
 const entity=exactCatalog(label,q);
 return entity?{at,candidate:entity,mixedScreen:false}:null;
}

// Match a complete, affirmative photo command, not every utterance that
// happens to contain a pronoun. No modifiers or corrections are dropped.
const PHOTO=/^(?:(?:hey|hello|okay|ok|hudhud|hud hud)[,\s]+)*(?:please\s+)?(?:(?:can|could|would|will)\s+you\s+)?(?:please\s+)?(?:show|find|display|give|send|get|fetch|pull up|bring up)\s+(?:(?:me|us)\s+)?(?:(?:a|an|the|some|more|a few)\s+)?(?:photos?|pictures?|images?|photographs?|pics?)\s+(?:of|showing|for|about)\s+(.+?)$/i;
export function resolveHomeContextPhoto(raw:string,anchor:ContextPhotoAnchor|null,now:number,ttlMs:number):ContextPhotoResolution|null{
 const q=raw.trim().replace(/[.!?]+$/,"").replace(/\s+/g," ");
 if(!safe(q)||!hudHudUnresolvedPhotoReference(q))return null;
 const target=PHOTO.exec(q)?.[1]?.replace(/(?:,\s*|\s+)please$/i,"").replace(/\s+again$/i,"").toLowerCase();
 if(!target)return null;
 const type=/^(?:(?:this|that|the same|the previous|the last|same|previous|last)\s+)(actor|actress|character|movie|film|person|man|woman|one|animal|object|thing)$/.exec(target)?.[1];
 if(!type&&!/^(?:him|her|them|he|she|it|this|that)$/.test(target))return null;
 const clarify=(question="Which person, character or subject did you mean?"):ContextPhotoResolution=>({kind:"clarify",question});
 if(!anchor||!Number.isFinite(now)||now<anchor.at||now-anchor.at>ttlMs)return clarify();
 const c=anchor.candidate;
 if(anchor.mixedScreen&&type!=="character"){
  if(type==="actor"||type==="actress")return clarify("Which actor do you mean? I don't have a verified cast name yet.");
  if(type==="movie"||type==="film")return clarify("Which movie title do you mean?");
  return clarify("Do you mean the fictional character, the actor portraying them, or the movie?");
 }
 if(type==="character"&&c.kind!=="character"||/^(?:actor|actress)$/.test(type||"")&&c.kind!=="actor"||
  /^(?:movie|film)$/.test(type||"")&&c.kind!=="movie"||
  /^(?:person|man|woman)$/.test(type||"")&&!["person","actor"].includes(c.kind)||
  /^(?:animal|object|thing)$/.test(type||"")&&c.kind!=="object"||
  /^(?:him|her|he|she)$/.test(target)&&!["person","actor","character"].includes(c.kind)||
  target==="it"&&["person","actor","character"].includes(c.kind))return clarify();
 return {kind:"resolved",candidate:c,request:"Show me an image of "+c.query};
}
