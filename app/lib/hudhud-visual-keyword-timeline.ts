import {HUDHUD_PUBLIC_PHOTO_TOPICS} from "./hudhud-public-scene-topics.ts";
import {hudHudNamedSceneTopics} from "./hudhud-scene-topics.ts";
import {hudHudScreenTitles,hudHudScreenPosterQuery,hudHudScreenCastActors,hudHudScreenActorQuery,hudHudResolvedScreenTitle,hudHudIdentifiedScreenStillQuery} from "./hudhud-screen-media.ts";
import {hudHudOpenNarrationPhotoCues,hudHudImageOptOut,visualLock,visualEvidence} from "./hudhud-open-visual-intent.ts";
import {hudHudExactPublicEntityCues} from "./hudhud-exact-public-entities.ts";

/** Exact-character anchors for editorial media changes. These are NOT audio
 * timestamps: the TTS player must synchronize its own playback cursor before
 * displaying a new image at the anchor. Every query is from an allowlisted
 * public category, not an arbitrary slice of user or AI prose.
 */
export type HudHudKeywordCue={
 start:number;end:number;spoken:string;query:string;kind:"place"|"landmark"|"topic"|"person"|"vehicle";
 openHeading?:{subject:string;heading:string};
};
const PRIVATE_PERSONAL=/\b(?:my|our|your)\s+(?:child|children|daughter|son|spouse|family|friend|relative|patient|account|profile|address|email|phone|pictures?|photos?)\b/i;
const PRIVATE=/\b(?:private|confidential|password|passphrase|secret|account|address|email|phone\s+number|medical|diagnosis|patient|bank\s+account|credit\s+card|ssn|social\s+security|checkout|billing|personal\s+data)\b/i;
const VERSE_ONLY=/\b(?:recite|quote)\b[^.!?]{0,80}\b(?:qur['’]?an|quran|surah|sura|ayah|verse)\b/i;
const GENERIC_NONVISUAL=/^(?:and|or|but|the|a|an|because|therefore|then|also|however)$/i;
const escapeRegExp=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const specialPlaces=new Set(["new-york-landmark","california-landmark","texas-map"]);

// A short, explicit scene heading owns its line. A later incidental
// public noun must not replace its image while that same scene is spoken.
// Multiple-topic headings remain unlocked; exact person/model/landmark
// lanes below still independently enforce their established evidence rules.
function hudHudPublicHeadingWindows(source:string,openBeats:readonly HudHudKeywordCue[]=[]){
 const lines=[...source.matchAll(/^[^\r\n]+/gm)].map(match=>{
  const line=match[0],start=match.index??0,end=start+line.length;
  const inline=line.match(/^[ \t]*(?:#{1,4}[ \t]+)?(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?(?:\*\*)?([^:\r\n]{3,75}?)(?:\*\*)?:[^\r\n]*$/);
  const standalone=line.match(/^[ \t]*(?:#{1,4}[ \t]+(.{3,75})|(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?\*\*(.{3,75})\*\*)[ \t]*$/);
  // Plain numbered/bulleted labels are also emitted by the narration model.
  // Accept only a complete known public label, not arbitrary list sentences.
  const plain=line.match(/^[ \t]*(?:\d{1,2}[.)]|[-•])[ \t]+([^.!?:\r\n]{3,75})[ \t]*$/)?.[1]?.trim();
  const plainHeading=plain&&HUDHUD_PUBLIC_PHOTO_TOPICS.some(topic=>{
   const hit=plain.match(topic.spoken);return hit?.[0].toLowerCase()===plain.toLowerCase();
  })?plain:"";
  // Bold or explicitly numbered/bulleted/Markdown labels followed by a dash
  // own the scene too. Do not interpret unmarked prose as a new heading.
  const dash=line.match(/^[ \t]*(?:#{1,4}[ \t]+)?(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?\*\*([^:\r\n]{3,75}?)\*\*[ \t]+(?:—|–|-)[ \t]+([^\r\n]*)$/)||
   line.match(/^[ \t]*(?:#{1,4}[ \t]+(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?|(?:\d{1,2}[.)]|[-•])[ \t]+)([^:\r\n*]{3,75}?)[ \t]+(?:—|–|-)[ \t]+([^\r\n]*)$/);
  const heading=(dash?.[1]||inline?.[1]||standalone?.[1]||standalone?.[2]||plainHeading||"").replace(/\*/g,"").trim();
  const marked=Boolean(dash||standalone||/^[ \t]*(?:#{1,4}[ \t]+|(?:\d{1,2}[.)]|[-•])[ \t]+|\*\*)/.test(line));
  // A complete known public label with a colon can own a wrapped paragraph
  // even without a Markdown marker. Do not extend arbitrary prose labels.
  const explicitKnownLabel=Boolean(inline&&HUDHUD_PUBLIC_PHOTO_TOPICS.some(topic=>{
   const hit=heading.match(topic.spoken);return hit?.[0].toLowerCase()===heading.toLowerCase();
  }));
  // An unknown short numbered heading still ends the PREVIOUS topic's
  // window. It must not suppress the new segment's own public cues.
  const boundary=Boolean(heading||plain&&/^\s*\d{1,2}[.)][ \t]+/.test(line)&&plain.split(/\s+/).length<=8);
  return {start,end,heading,marked:marked||explicitKnownLabel,boundary,hasBody:Boolean(dash?dash[2].trim():inline&&line.slice(line.indexOf(":")+1).replace(/\*/g,"").trim())};
 });
 return lines.flatMap((entry,index)=>{
  const {heading,start}=entry;
  const open=openBeats.find(beat=>beat.start>=start&&beat.start<entry.end);
  const label=heading||open?.openHeading?.heading||"";
  if(!label||label.split(/\s+/).length>8)return [];
  const topics=HUDHUD_PUBLIC_PHOTO_TOPICS.filter(topic=>topic.spoken.test(label));
  if(topics.length>1||(!topics.length&&!open))return [];
  // A conjunction inside a recognized label is not a comparison.
  const remainder=topics.length?label.replace(topics[0].spoken,""):label;
  if(/\b(?:and|or|versus|vs)\b|&/i.test(remainder))return [];
  const query=topics[0]?.query||open!.query;
  let end=entry.end,hasBody=entry.hasBody;
  // Explicit Markdown/numbered headings can own a wrapped paragraph too.
  // Stop at any next heading (even an unknown/comparison topic), a new
  // paragraph after the body, or the existing bounded beat length.
  if(entry.marked)for(const next of lines.slice(index+1)){
   if(next.boundary||next.end-start>1250||
    (hasBody&&/\r?\n[ \t]*\r?\n/.test(source.slice(end,next.start))))break;
   end=next.end;hasBody=true;
  }
  return [{start,end,query}];
 });
}

/** Select meaningful mention offsets, ordered in the response as spoken.
 * Keeps duplicate subjects only when repeated much later, for revisiting a
 * visual; no raw transcripts, speech audio, history or local storage used.
 */
export function hudHudVisualKeywordCues(
 question:string,answer:string,limit=20
):HudHudKeywordCue[]{
 if(typeof question!=="string"||typeof answer!=="string"||
  !answer.trim()||hudHudImageOptOut(question)||PRIVATE.test(question)||PRIVATE_PERSONAL.test(question)||VERSE_ONLY.test(question)||
  !Number.isFinite(limit)||limit<1)return [];
 const compound=visualLock(question);
 const source=answer.slice(0,7000),cues:HudHudKeywordCue[]=[];
 const identified=hudHudResolvedScreenTitle(question,source);
 if(identified&&identified.start>=0){
  return [{start:identified.start,end:Math.min(source.length,identified.start+identified.title.length),
   spoken:identified.title,query:hudHudIdentifiedScreenStillQuery(identified.title),kind:"topic"}];
 }
 const bounded=Math.min(20,Math.floor(limit));
 const knownHeadingWindows=compound?[]:hudHudPublicHeadingWindows(source);
 const openBeats:HudHudKeywordCue[]=hudHudOpenNarrationPhotoCues(question,source,5).map(beat=>({...beat,kind:"topic"}));
 // Repeated incidental catalogue words must not suppress subject-specific
 // headings. Retain established public headings and separate exact lanes.
 // Known and open public scene headings can coexist in the same answer.
 const openHeadingWindows=!compound&&openBeats.length>0
  ?hudHudPublicHeadingWindows(source,openBeats).filter(window=>openBeats.some(beat=>beat.query===window.query&&beat.start>=window.start&&beat.start<window.end)):[];
 // Count the distinct explicit scenes across BOTH lanes. A single open
 // heading alongside a known heading is still a real scene transition;
 // requiring two open windows lets incidental catalogue nouns hijack it.
 const useOpenWindows=openHeadingWindows.length>0&&
  new Set([...knownHeadingWindows,...openHeadingWindows].map(window=>window.query.toLowerCase())).size>=2;
 const headingWindows=useOpenWindows?[...knownHeadingWindows,...openHeadingWindows]:knownHeadingWindows;
 for(const topic of HUDHUD_PUBLIC_PHOTO_TOPICS){
  const flags=topic.spoken.flags.includes("g")?topic.spoken.flags:topic.spoken.flags+"g";
  for(const match of source.matchAll(new RegExp(topic.spoken.source,flags))){
   const start=match.index??-1,spoken=match[0];
   if(start<0||GENERIC_NONVISUAL.test(spoken))continue;
   if(headingWindows.some(window=>start>=window.start&&start<window.end&&topic.query!==window.query))continue;
   cues.push({start,end:start+spoken.length,spoken,query:topic.query,
    kind:specialPlaces.has(topic.id)?"place":"topic"});
  }
 }
 // Poster beats synchronize to their actual numbered narration heading.
 // A reported 2012 film must not display a different 2019 sequel's poster.
 for(const entry of hudHudScreenTitles(question,source,12,true)){
  cues.push({start:entry.start,end:entry.start+entry.title.length,
   spoken:entry.title,query:hudHudScreenPosterQuery(entry.title,entry.year),
   kind:"topic"});
 }
 for(const person of hudHudScreenCastActors(question,source,6)){
  cues.push({start:person.start,end:person.start+person.name.length,
   spoken:person.name,query:hudHudScreenActorQuery(person.name),kind:"topic"});
 }
 // Public names and models are tied to real speech offsets, not invented TTS timecodes.
 // Reject incidental vehicle cues before the exact-entity extractor dedupes.
 // Otherwise an incidental first mention consumes a later explicit model
 // heading (and the finite budget), even though the first cue is discarded.
 for(const entity of hudHudExactPublicEntityCues(question,source,20,entity=>
  !(entity.kind==="vehicle"&&headingWindows.some(window=>entity.start>=window.start&&entity.start<window.end&&
   HUDHUD_PUBLIC_PHOTO_TOPICS.some(topic=>topic.query===window.query))))){
  cues.push(entity);
 }
 const acceptsLandmark=(start:number)=>start>=0&&!headingWindows.some(window=>start>=window.start&&start<window.end&&
  HUDHUD_PUBLIC_PHOTO_TOPICS.some(topic=>topic.query===window.query&&
   ["family-road-trip","salah-prayer","halal-meals","family-learning","family-bonding"].includes(topic.id)));
 // Filter incidental occurrences before they consume the bounded name budget.
 for(const landmark of hudHudNamedSceneTopics(source,20,acceptsLandmark)){
  const expression=new RegExp("(?<![A-Za-z])"+escapeRegExp(landmark)+"(?![A-Za-z])","gi");
  for(const match of source.matchAll(expression)){
   const start=match.index??-1;
   if(!acceptsLandmark(start))continue;
   cues.push({start,end:start+match[0].length,spoken:match[0],query:landmark,kind:"landmark"});
  }
 }
 // Noncatalogued public explanations use actual numbered narration
 // headings as bounded image beats; never send the full spoken answer.
 const openHeadingCues=new Set<HudHudKeywordCue>();
 if(cues.length<2||useOpenWindows){
  for(const cue of openBeats){
   if(useOpenWindows&&!openHeadingWindows.some(window=>window.query===cue.query&&cue.start>=window.start&&cue.start<window.end))continue;
   openHeadingCues.add(cue);cues.push(cue);
  }
 }
 // Explicit landmark wins over a general location if phrases overlap. In a
 // list of places, each non-overlapping name remains a separate cue.
 cues.sort((a,b)=>a.start-b.start||(b.end-b.start)-(a.end-a.start)||
  Number(b.kind==="landmark")-Number(a.kind==="landmark"));
 const selected:HudHudKeywordCue[]=[];
 const seenByQuery=new Map<string,number>();
 for(const cue of cues){
  // Preserve precise catalogue cues and grounded subtopics. A generic
  // component of the locked entity may never claim a narration beat.
  if(compound&&!visualEvidence(cue.query,compound))continue;
  if(selected.some(old=>cue.start<old.end&&old.start<cue.end))continue;
  const key=cue.query.toLowerCase();
  const last=seenByQuery.get(key)??-10000;
  // Repeated words inside a single explicit scene must not exhaust the
  // finite cue budget before the subsequent scenes can be narrated.
  const owningHeading=headingWindows.find(window=>window.query===cue.query&&
   cue.start>=window.start&&cue.start<window.end);
  if(owningHeading&&last>=owningHeading.start)continue;
  // A dated film poster holds while the same subject is narrated, even
  // after a long interval. A genuine A-B-A film return remains eligible.
  // Preserve the established debounce for all non-film public subjects.
  if(/ movie poster$/i.test(cue.query)&&last!==-10000){
   if(selected[selected.length-1]?.query.toLowerCase()===key)continue;
  }else if(cue.start-last<85){
   // A real A → B → A heading transition is not a duplicate mention.
   // Keep the debounce within one beat and for unstructured incidental words.
   const previous=selected[selected.length-1];
   const revisitsHeading=previous&&previous.query.toLowerCase()!==key&&
    headingWindows.some(window=>window.query===cue.query&&cue.start>=window.start&&
     cue.start<window.end&&previous.start<window.start);
   // Open public headings also represent explicit scene changes, even if
   // the catalogue does not know the subject. Retrieval still dedupes queries.
   const revisitsOpenHeading=previous&&previous.query.toLowerCase()!==key&&openHeadingCues.has(cue);
   if(!revisitsHeading&&!revisitsOpenHeading)continue;
  }
  seenByQuery.set(key,cue.start);
  selected.push(cue);
  if(selected.length>=bounded)break;
 }
 return selected;
}

/** Existing image pipeline fetches only short public labels, not source text.
 * Preserve speech order. The UI is still free to hold an image for a longer
 * explanatory passage and skip a cue if its media cannot be verified.
 */
export function hudHudKeywordImageTopics(question:string,answer:string,limit=10):string[]{
 if(!Number.isFinite(limit)||limit<1)return [];
 const seen=new Set<string>(),result:string[]=[];
 for(const cue of hudHudVisualKeywordCues(question,answer,20)){
  const key=cue.query.toLowerCase();
  if(seen.has(key))continue;
  seen.add(key);result.push(cue.query);
  if(result.length>=Math.max(0,Math.min(10,Math.floor(limit))))break;
 }
 return result;
}
