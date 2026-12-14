import type {HudHudLine,HudHudImage,HudHudMatch} from "../hudhud/HudHudFocusStage";
import {hudHudProphetVisual} from "./hudhud-prophet-visual.ts";
import {hudHudSalahPassages,type HudHudSalahVisual} from "./hudhud-salah-guide.ts";
import {hudHudFamilyPhotoMetadataAllowed,hudHudConversationNeedsNoWebPhotos} from "./hudhud-family-visual-safety.ts";
import {hudHudSlideWindow,selectHudHudNarrationBeats} from "./hudhud-slide-timeline.ts";
import {hudHudNaturalMediaIntro} from "./hudhud-natural-voice-guidance.ts";
import {planHudHudCinematicPassages,hudHudCinematicRecapImages,
 type HudHudCinematicAct} from "./hudhud-cinematic-acts.ts";

/** Visual scenes may only present evidence already returned by trusted HudHud
 * endpoints. A language-model citation is NOT a verified hadith. */
export type HudHudVerifiedHadith={
 collection:string;number:string;excerpt:string;sourceUrl:string;verified:true;
};
export type HudHudStoryScene=
 | {kind:"profile-avatar";avatar:NonNullable<HudHudLine["profileAvatar"]>;narration:string}
 | {kind:"image";image:HudHudImage;narration:string}
 | {kind:"image-expanded";image:HudHudImage;narration:string}
 | {kind:"gallery";images:HudHudImage[];narration:string}
 | {kind:"verse";verse:NonNullable<HudHudLine["verses"]>[number];narration:string}
 | {kind:"hadith";hadith:HudHudVerifiedHadith;narration:string}
 | {kind:"results";matches:HudHudMatch[];narration:string}
 | {kind:"answer";text:string;narration:string}
 | {kind:"passage";fullText:string;range:{start:number;end:number};narration:string;
    /** Presentation act is metadata, not an extra photo slide or new speech. */
    act?:HudHudCinematicAct;actIndex?:number;actLength?:number;
    actPhotoCap?:3|20;actVideoCap?:0|3;prayerStep?:HudHudSalahVisual};

const https=(value:unknown):value is string=>{
 if(typeof value!=="string"||value.length>2048)return false;
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password}catch{return false}
};
const wordList=(value:string)=>value.trim().match(/\S+/g)||[];

/** Only a user-explicit picture plus exact Qur'an reference authorizes a
 * second first-party, independently verified verse lookup. Never guess a verse
 * for a topic, generate revelation, or silently run general web searches. */
export function requestedIllustratedVerseKey(message:string):string|null{
 if(!/\b(?:images?|pictures?|photos?|illustrations?)\b/i.test(message)
   ||!/\b(?:qur['’]?an|quran|surah|sura|verses?|ayah|ayat)\b/i.test(message))return null;
 const explicit=/(?:^|\D)(\d{1,3})\s*:\s*(\d{1,3})(?!\d)/.exec(message)
  ||/\b(?:surah|sura|chapter)\s+(\d{1,3})\s+(?:verse|ayah|ayat)\s+(\d{1,3})\b/i.exec(message);
 if(!explicit)return null;
 const chapter=Number(explicit[1]),ayah=Number(explicit[2]);
 return chapter>=1&&chapter<=114&&ayah>=1&&ayah<=286?chapter+":"+ayah:null;
}

export function storyExcerpt(text:string,limit=25):string{
 const safe=text.replace(/\s+/g," ").trim().slice(0,2400);
 if(!safe)return "";
 const sentence=safe.match(/^.+?[.!?](?=\s|$)/)?.[0]||safe;
 const words=wordList(sentence);
 return words.length>limit?words.slice(0,limit).join(" ")+"…":sentence.slice(0,300);
}
/** A short, opt-in follow-up only when the visible image subject suggests a
 * useful choice. Unknown topics deliberately yield to the existing mic flow
 * instead of padding narration with generic instructions. */
export function hudHudImageClarifyingQuestion(subject:string):string|null{
 const topic=subject.toLowerCase();
 if(/\b(?:cars?|vehicles?|sedans?|suvs?|trucks?|coupe|nissan|bmw|mercedes|ferrari|porsche|tesla|toyota|honda|ford|audi|chevrolet|hyundai|kia|mazda)\b/.test(topic))
  return "Would you like to know this car's model details, performance, or price?";
 if(/\b(?:cats?|kittens?|felines?)\b/.test(topic))
  return "Are you curious about this cat's breed, behavior, or care?";
 if(/\b(?:dogs?|puppies?|canines?)\b/.test(topic))
  return "Would you like to know the breed, behavior, or care of this dog?";
 if(/\b(?:birds?|parrots?|eagles?|owls?)\b/.test(topic))
  return "Would you like to know what kind of bird this is or how it behaves?";
 if(/\b(?:phones?|laptops?|computers?|devices?|gadgets?|robots?|cameras?)\b/.test(topic))
  return "Would you like to know how it works, its features, or the price?";
 if(/\b(?:food|dishes|recipes?|meals?|cuisine)\b/.test(topic))
  return "Would you like the ingredients, a recipe, or more about this dish?";
 return null;
}

export function shortStoryAnswer(text:string):string{
 const clean=text.replace(/\s+/g," ").trim();
 const sentences=clean.match(/[^.!?]+[.!?]+(?:\s|$)/g)?.map(s=>s.trim()).filter(Boolean)||[];
 // Prefer a short, self-contained concluding statement when present.
 const candidate=[...sentences].reverse().find(s=>wordList(s).length>=3&&wordList(s).length<=18)
   ||sentences[0]||clean;
 return storyExcerpt(candidate,18);
}
export type HudHudSelectedPassage={start:number;end:number;text:string};
/** Select opening, explanatory middle, and closing passages from the
 * original written response. Exact source offsets prevent arbitrary
 * voice paraphrases from highlighting words they did not say. */
export function planHudHudSpokenPassages(fullText:string):HudHudSelectedPassage[]{
 const source=fullText.trim();
 if(!source)return [];
 // Numbered point headings each introduce an independently illustrated beat.
 // Keep every original character in order; never truncate or paraphrase a list
 // just to satisfy a fixed three-slide template.
 const itemMarkers=[...source.matchAll(/(?:^|\n)\s*(?:[-*]\s*)?(?:\*{1,2})?(\d{1,2})[.)]\s+/gm)];
 if(itemMarkers.length>=2&&itemMarkers.length<=40){
  const starts=itemMarkers.map(match=>(match.index||0)+(match[0].startsWith("\n")?1:0));
  if(starts[0]>0)starts.unshift(0);
  const points:HudHudSelectedPassage[]=[];
  for(let i=0;i<starts.length;i++){
   const rawStart=starts[i],rawEnd=starts[i+1]??source.length;
   const raw=source.slice(rawStart,rawEnd);
   const start=rawStart+(raw.length-raw.trimStart().length);
   const end=rawEnd-(raw.length-raw.trimEnd().length);
   if(end>start)points.push({start,end,text:source.slice(start,end)});
  }
  if(points.length>=2)return points;
 }
 // Unnumbered bullet points and distinct paragraphs are equally valid
 // subject changes. Preserve exact spoken ranges and show their own imagery.
 const bullet=[...source.matchAll(/(?:^|\n)[ \t]*[-•*][ \t]+/gm)]
  .map(match=>(match.index||0)+(match[0].startsWith("\n")?1:0));
 const breaks=bullet.length>=2?bullet:
  [...source.matchAll(/\n[ \t]*\n/g)].map(match=>(match.index||0)+match[0].length);
 if(breaks.length>=2&&breaks.length<=40){
  const begins=breaks[0]>0?[0,...breaks]:breaks;
  const separate:HudHudSelectedPassage[]=[];
  for(let i=0;i<begins.length;i++){
   const from=begins[i],to=begins[i+1]??source.length;
   const raw=source.slice(from,to);
   const start=from+(raw.length-raw.trimStart().length);
   const end=to-(raw.length-raw.trimEnd().length);
   if(end>start)separate.push({start,end,text:source.slice(start,end)});
  }
  if(separate.length>=3)return separate;
 }
 const parts=[...source.matchAll(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g)].flatMap(match=>{
  const raw=match[0];if(!raw.trim())return [];
  const leading=raw.length-raw.trimStart().length;
  const start=(match.index??0)+leading;
  const text=raw.trim();
  return [{start,end:start+text.length,text}];
 }).filter(part=>part.text.length>=3);
 if(parts.length<3||source.length<145)return [];
 // Short explanations keep three source-exact chapters. Richer, longer
 // explanations deserve 5–12 real information chapters, which the act
 // director labels as 5–10 deep lessons plus their intro/outro. Every
 // original sentence in the bounded response remains narrated.
 // Group by approximate length without breaking a sentence or dropping context.
 if(source.length<=7000&&parts.length>=3){
  const target=Math.min(parts.length,source.length<1550?3:
   source.length<2600?5:source.length<3800?8:12);
  const chapters:HudHudSelectedPassage[]=[];
  let from=0;
  for(let group=0;group<target;group++){
   const remaining=target-group;
   const limit=parts.length-(remaining-1);
   let end=from+1;
   if(remaining===1)end=parts.length;
   else{
    const desired=source.length*(group+1)/target;
    while(end<limit&&parts[end-1].end<desired)end++;
   }
   const first=parts[from],last=parts[end-1];
   const text=source.slice(first.start,last.end);
   if(text.trim())chapters.push({start:first.start,end:last.end,text});
   from=end;
  }
  if(chapters.length===target)return chapters;
 }
 const first=parts[0],last=parts[parts.length-1];
 const middle=parts.slice(1,-1).map((part,index)=>{
  const relevant=/\b(?:if you mean|if you meant|for example|specifically|because|however|revelation|central|important|in other words|this means|in islam|therefore)\b/i.test(part.text);
  const words=wordList(part.text).length;
  return {part,index,score:(relevant?12:0)+(words>=6&&words<=35?4:0)
   -Math.abs(index-(parts.length-2)/2)*.25};
 }).sort((a,b)=>b.score-a.score)[0]?.part;
 // Keep key explanatory middle points, especially causal transitions. The
 // planner chooses source-exact text ranges, never model-invented citations.
 // This still produces a concise overview for truly long responses.
 if(parts.length>=4)
  return selectHudHudNarrationBeats(parts,source.length);
 return [first,...(middle?[middle]:[]),last].sort((a,b)=>a.start-b.start).slice(0,3);
}
export function buildHudHudStoryboard(line:HudHudLine):HudHudStoryScene[]{
 if(line.role!=="assistant")return [];
 if(line.salahGuide)return hudHudSalahPassages();
 // Own-profile preview is privileged first-party data fetched by auth-bound
 // client code; never mix it with a generic provider image/gallery.
 if(line.profileAvatar){
  return [{kind:"profile-avatar",avatar:line.profileAvatar,
   narration:"This is your profile photo. Tap it to edit your avatar."}];
 }
 const scenes:HudHudStoryScene[]=[];
 // Only independently sourced HTTPS photos returned by the shared image
 // provider are displayed. One featured photo opens the response; the final
 // gallery stays on screen instead of a large, redundant "Swipe to see more"
 // text scene. No invented or AI-generated replacement images.
 // Home resolves the visible frame independently. Never turn an array of
 // unrendered URLs into a spoken introduction or speculative follow-up.
 const verifiedImages=(line.homeVisual||hudHudProphetVisual(
  line.presentation?.kind==="image"?line.presentation.query:line.content)||hudHudConversationNeedsNoWebPhotos(
  line.presentation?.kind==="image"?line.presentation.query:line.content)?[]:line.images||[])
  .slice(0,15).filter((image):image is HudHudImage=>
  Boolean(image&&https(image.imageUrl)&&https(image.thumbnailUrl)&&https(image.pageUrl)
   &&hudHudFamilyPhotoMetadataAllowed(image)
   &&typeof image.title==="string"&&typeof image.source==="string"));
 if(verifiedImages.length){
  // The opening photo stays factual; follow-ups are short and relevant, not
  // stock narration. A quiet or unknown subject never needs an extra slide.
  const subject=line.presentation?.kind==="image"?line.presentation.query.trim():"";
  const spokenSubject=storyExcerpt(subject||verifiedImages[0].title,13).replace(/[.!?]+$/,"");
  const naturalOpening=hudHudNaturalMediaIntro(verifiedImages.length>1?"gallery":"featured",spokenSubject);
  scenes.push({kind:"image",image:verifiedImages[0],
   narration:naturalOpening});
  const briefReply=line.content.trim();
  const imageOnly=line.presentation?.kind==="image"&&briefReply.length<=200
   &&(!briefReply||/^(?:Here (?:are real photos|is a photo)(?: of\b|\.)|Let['’]s explore\b)/i.test(briefReply))
   &&!line.verses?.length&&!line.verifiedHadith&&!line.matches?.length;
  const followUp=imageOnly?hudHudImageClarifyingQuestion(verifiedImages[0].title+" "+subject):null;
  // Preserve the cinematic image expansion without requiring filler
  // speech. When a useful question exists, ask it just once here; the
  // following gallery is a quiet beat before the existing mic resumes.
  scenes.push({kind:"image-expanded",image:verifiedImages[1]||verifiedImages[0],
   narration:followUp||""});
  // A substantive explanation uses its written intro/deep/outro information
  // cards before a quiet sourced-media recap; photo-only searches retain
  // the existing immediate gallery. Intro media itself is not a text slide.
  const hasSubstantiveAnswer=wordList(line.content||"").length>=35;
  if(verifiedImages.length>1&&!hasSubstantiveAnswer)
   scenes.push({kind:"gallery",images:verifiedImages.slice(verifiedImages.length>2?2:1),narration:""});
 }
 const verse=line.verses?.[0];
 if(verse&&/^\d{1,3}:\d{1,3}$/.test(verse.key)&&Number(verse.key.split(":")[0])>=1&&Number(verse.key.split(":")[0])<=114
   &&Number(verse.key.split(":")[1])>=1&&Number(verse.key.split(":")[1])<=286&&verse.arabic?.trim()
   &&verse.english?.trim()&&verse.translation?.trim()){
  // Narrate exactly the English words displayed beside Arabic calligraphy,
  // so TTS word positions correspond to visible highlights.
  scenes.push({kind:"verse",verse,narration:verse.english});
 }
 // Hadith require an independently verified, explicit citation. Never
 // construct a narration or authentic grading from a generic search result.
 const hadith=line.verifiedHadith;
 if(hadith?.verified===true&&/^\d+(?::\d+)?$/.test(hadith.number)
   &&hadith.collection?.trim()&&hadith.excerpt?.trim()&&https(hadith.sourceUrl)
   &&new URL(hadith.sourceUrl).hostname==="sunnah.com"){
  scenes.push({kind:"hadith",hadith,narration:hadith.excerpt});
 }
 if(line.presentation?.kind==="results"&&line.matches?.length){
  const matches=line.matches.filter(m=>m.title&&m.href&&
   ((m.href.startsWith("/")&&!m.href.startsWith("//"))||https(m.href))).slice(0,3);
  if(matches.length)scenes.push({kind:"results",matches,narration:"Here are the verified results for you."});
 }
 const reply=line.content?.trim()||"";
 // Suppress only the image API's short boilerplate instruction. Long,
 // substantive mixed-media explanations must still retain narrated passages.
 const imageOnlyInstruction=line.presentation?.kind==="image"&&verifiedImages.length>0
  &&reply.length<=200&&/^(?:Here (?:are real photos|is a photo)(?: of\b|\.)|Let['’]s explore\b)/i.test(reply)
  &&!scenes.some(scene=>scene.kind==="verse"||scene.kind==="hadith"||scene.kind==="results");
 if(reply&&!imageOnlyInstruction){
  const passages=planHudHudSpokenPassages(reply);
  if(passages.length){
   const cinematic=planHudHudCinematicPassages(reply,passages);
   const scripted=cinematic.length?cinematic:passages.map(passage=>({
    ...passage,act:"informative" as const,actIndex:0,actLength:1,
    actPhotoCap:20 as const,actVideoCap:0 as const
   }));
   // Keep the entire response visible while spoken anchors jump across it.
   // Convert narration into bounded windows. The current first-party player
   // already advances scene by scene in sync with audio; no new permissions,
   // media sources, player, or stored audio are introduced here.
   const slides=scripted.map((passage,index)=>({id:"spoken-"+index,kind:"text" as const,text:passage.text}));
   for(let offset=0;offset<slides.length;){
    const window=hudHudSlideWindow(slides,offset,6);
    for(let index=0;index<window.slides.length;index++){
     const passage=scripted[offset+index];
     scenes.push({kind:"passage",fullText:reply,range:{start:passage.start,end:passage.end},
      narration:passage.text,act:passage.act,actIndex:passage.actIndex,
      actLength:passage.actLength,actPhotoCap:passage.actPhotoCap,
      actVideoCap:passage.actVideoCap});
    }
    if(window.nextOffset===null)break;
    offset=window.nextOffset;
   }
  }else{
   const summary=scenes.length?shortStoryAnswer(reply):storyExcerpt(reply,32);
   if(summary)scenes.push({kind:"answer",text:summary,narration:summary});
  }
 }
 // The outro may revisit up to three of the SAME already retrieved,
 // source-credited visuals. An approved video clip is a separate first-party
 // DeepWatch action, never synthesized or autoplayed by this planner.
 if(verifiedImages.length>1&&wordList(reply).length>=35){
  const images=hudHudCinematicRecapImages(verifiedImages,3);
  if(images.length>1)scenes.push({kind:"gallery",images,narration:""});
 }
 // A long answer may have multiple six-scene windows; do not discard
 // verified Qur’an, hadith, images or concluding passages at scene eight.
 return scenes;
}
/** Timed fallbacks respect a sensible minimum for reading when muted or
 * speech events are not reported by iOS. No elapsed timer runs off-screen. */
export function storySceneHoldMs(scene:HudHudStoryScene):number{
 if(!scene.narration.trim())return 2400; // Quiet visual beat; no fake speech or microphone state.
 const reading=scene.kind==="verse"?wordList(scene.verse.english).length:
  scene.kind==="hadith"?wordList(scene.hadith.excerpt).length:
  scene.kind==="answer"?wordList(scene.text).length:wordList(scene.narration).length;
 return Math.min(7500,Math.max(2400,reading*290+800));
}
/** A best-effort estimate for generated audio, which has no word timestamps.
 * Browser-native onboundary events take priority when available. */
export function approximateStoryWordChar(text:string,elapsedMs:number,durationMs?:number|null):number{
 const matches=[...text.matchAll(/\S+/g)];
 if(!matches.length)return -1;
 const total=durationMs&&Number.isFinite(durationMs)&&durationMs>250
  ?Math.min(1,Math.max(0,elapsedMs/durationMs))
  :Math.min(1,Math.max(0,elapsedMs/(matches.length*420+300)));
 const index=Math.min(matches.length-1,Math.floor(total*matches.length));
 return matches[index].index??0;
}
