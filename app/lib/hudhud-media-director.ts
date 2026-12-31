import {isBroadSpaceExploration} from "./hudhud-nasa";
import {hudHudImageTopics} from "./hudhud-image-subject";
import {hudHudResolvedScreenTitle} from "./hudhud-screen-media";
import {hudHudConversationNeedsNoWebPhotos} from "./hudhud-family-visual-safety.ts";
import {hudHudOpenPhotoTopics,hudHudImageOptOut,visualLock} from "./hudhud-open-visual-intent";
import {hudHudPublicMediaSubject} from "./hudhud-scene-topics";
import {hudHudVerifiedPlaceSubject,HIRA_VISUAL_SUBJECT} from "./hudhud-visual-places";
import {hudHudPublicTopicsInAnswer} from "./hudhud-public-scene-topics";
import {hudHudVisualKeywordCues,hudHudKeywordImageTopics,type HudHudKeywordCue} from "./hudhud-visual-keyword-timeline";

export type HudHudMediaPlan={
 subject:string|null;topics:string[];photoTarget:number;videoTarget:number;
 videoRequested:boolean;showGallery:boolean;
 /** Ephemeral exact spoken phrase offsets; future TTS player aligns them to audio. */
 keywordCues:HudHudKeywordCue[];
 /** Optional public-prophet lookup kept separate from photo search keywords. */
 videoSubject?:string|null;
};

/** Preserve distinct narrated retrieval identities under the existing cap.
 * Keep the opening subject first; only when the ordinary pool overflows,
 * reserve space for explicit speech cues before incidental source topics.
 * Provider/cache labels are case-insensitive; preserve first spelling. */
export function hudHudBoundedPresentationTopics(original:string[],openTopics:string[],keywordTopics:string[],publicTopics:string[]):string[]{
 const unique=(topics:string[])=>{
  const seen=new Set<string>();
  return topics.filter(topic=>{
   const key=topic.trim().replace(/\s+/g," ").toLowerCase();
   if(!key||seen.has(key))return false;
   seen.add(key);return true;
  });
 };
 const ordinary=unique([...original,...openTopics.slice(0,1),...keywordTopics,...openTopics.slice(1),...publicTopics]);
 if(ordinary.length<=12)return ordinary;
 return unique([...original.slice(0,1),...openTopics.slice(0,1),...keywordTopics,...original.slice(1),...openTopics.slice(1),...publicTopics]).slice(0,12);
}

/** Keep the existing ten-query network cap without letting overview facets
 * crowd out planned narration subjects. Only already-approved plan topics
 * can be promoted; a spoken cue is not itself permission for a new search. */
export function hudHudBoundedTopicSearch(exact:string,base:string[],facets:string[],cues:string[],coveredOpening=""):string[]{
 const identity=(value:string)=>value.trim().replace(/\s+/g," ").toLowerCase();
 const unique=(topics:(string|undefined)[])=>{
  const seen=new Set<string>();
  return topics.filter((topic):topic is string=>{
   if(!topic)return false;
   const key=identity(topic);
   if(!key||seen.has(key))return false;
   seen.add(key);return true;
  });
 };
 // A verified shared opening must stay omitted even when an exact focus
 // or facet repeats it. Filter before the cap so a distinct later beat
 // can use the freed request slot.
 const covered=identity(coveredOpening);
 if(covered){
  if(identity(exact)===covered)exact="";
  base=base.filter(topic=>identity(topic)!==covered);
  facets=facets.filter(topic=>identity(topic)!==covered);
 }
 const ordinary=unique([exact,base[0],...facets,...base.slice(1)]);
 // Preserve the same set of normalized requests for a short queue, including
 // the original spelling selected by deduplication. Prioritize narration even
 // below the cap: only three workers run, and facets can delay the next slide.
 const eligible=new Map(base.map(topic=>[identity(topic),topic]));
 const narrated=cues.map(cue=>eligible.get(identity(cue))).filter((topic):topic is string=>Boolean(topic));
 const ranked=unique([exact,base[0],...narrated,...facets,...base.slice(1)]);
 if(ordinary.length<=10){
  const original=new Map(ordinary.map(topic=>[identity(topic),topic]));
  return ranked.map(topic=>original.get(identity(topic))||topic);
 }
 return ranked.slice(0,10);
}

/** HudHud makes an editorial media decision per answer, not a fixed image count.
 * Source availability and relevance override these targets: never pad with
 * unrelated media or claim a video exists before it's been checked.
 */
export function planHudHudMedia(question:string,answer:string):HudHudMediaPlan{
 const noImages=hudHudImageOptOut(question)||hudHudConversationNeedsNoWebPhotos(question)||
  /\b(?:no\s+(?:images?|photos?|pictures?)|text[- ]only|without\s+(?:images?|photos?|pictures?))\b/i.test(question);
 const exactVerse=/\b(?:recite|quote)\b.*\b(?:verse|ayah|surah|qur.?an)\b/i.test(question);
 const privateInfo=/\b(?:private|confidential|password|account\s+(?:number|details)|medical\s+records?)\b/i.test(question);
 const original=noImages||privateInfo?[]:hudHudImageTopics(question,answer);
 // An explicit ONE-subject "show me" already has a clear visual target.
 // Do not start a second batch of answer-derived media searches when the
 // narration arrives after the first image is on the stage. Distinct
 // requests for comparisons, types or multiple photos retain their scenes.
 const singlePhotoTurn=/^\s*(?:(?:hey|hi)\s+hud[\s-]?hud[,!]?\s*)?(?:please\s+)?(?:show(?:\s+(?:me|us))?|display|find(?:\s+me)?|let\s+me\s+see|can\s+i\s+see|may\s+i\s+see|pull\s+up)\b/i.test(question)&&
  !/\b(?:compare|versus|vs\.?|different|various|types|several|multiple|many|more|all\s+the|timeline|in\s+order)\b|\b\d{1,2}\s+(?:photos?|images?|pictures?)\b/i.test(question)&&!/\b(?:movies|films|episodes|posters)\b/i.test(question)&&original.length>0;

 // A user can ask about an ordinary object (engine oil, octopuses, a
 // greenhouse) without saying "show images" or adding it to a finite catalog.
 // Existing exact subject/movie/species/prophet directors keep priority.
 const openTopics=noImages||exactVerse||privateInfo||original.length?[]:
  hudHudOpenPhotoTopics(question,answer);
 // Keep high-precision existing search queries (rocket nozzle, car model,
 // specific landmark) first. Prioritize the actual spoken anchors before
 // incidental catalogue mentions consume the bounded retrieval budget.
 const publicTopics=noImages||exactVerse||privateInfo?[]:
  hudHudPublicTopicsInAnswer(answer,12).map(topic=>topic.query);
 // Safe finite cues enrich the existing photo search without sending the
 // narration itself, or inventing timing values before the TTS engine speaks.
 const keywordCues=noImages||exactVerse||privateInfo?[]:
  hudHudVisualKeywordCues(question,answer,20);
 const keywordTopics=keywordCues.length?hudHudKeywordImageTopics(question,answer,10):[];
 const compound=noImages||exactVerse||privateInfo?null:visualLock(question);
 const canonical=compound&&original[0]?.toLowerCase().replace(/s$/,"")===compound.toLowerCase().replace(/s$/,"")?original[0]:compound;
 const identified=noImages||privateInfo||exactVerse?null:hudHudResolvedScreenTitle(question,answer);
 const broadSpace=!noImages&&!exactVerse&&!privateInfo&&isBroadSpaceExploration(question);
 const topics=broadSpace?["astronaut spacewalk Earth","solar system planets","galaxies nebula",...original].slice(0,10):identified?original:canonical?[...new Set([canonical,...keywordTopics])].slice(0,10):singlePhotoTurn?[original[0]]:
  hudHudBoundedPresentationTopics(original,openTopics,keywordTopics,publicTopics);
 const subject=topics[0]||null;
 const wordCount=answer.trim().split(/\s+/).filter(Boolean).length;
 const narrative=(question+" "+answer).slice(0,1800);
 // Never search for or portray a Prophet from an ambiguous generic photograph.
 // Prefer the curated DeepWatch biographical/prophet episodes, which are
 // separate from architecture photos and only returned when approved.
 const prophetHints:[RegExp,string][]=[
  [/\b(?:muhammad|rasulullah|messenger of allah|hijrah|hijra|abu bakr)\b/i,"prophet muhammad"],
  [/\b(?:musa|moses)\b/i,"prophet musa"],
  [/\b(?:ibrahim|abraham)\b/i,"prophet ibrahim"],
  [/\b(?:yusuf|joseph)\b/i,"prophet yusuf"],
  [/\b(?:nooh|nuh|noah)\b/i,"prophet nooh"],
  [/\b(?:isa|jesus)\b/i,"prophet isa"],
  [/\b(?:adam)\b/i,"prophet adam"],
  [/\b(?:yunus|jonah)\b/i,"prophet yunus"],
  [/\b(?:sulayman|solomon)\b/i,"prophet sulayman"],
  [/\b(?:idris|idrees)\b/i,"prophet idris"],
  [/\b(?:harun|aaron)\b/i,"prophet harun"],
  [/\b(?:dawud|david)\b/i,"prophet dawud"],
  [/\b(?:ayyub|ayub|job)\b/i,"prophet ayyub"],
  [/\b(?:lut|lot)\b/i,"prophet lut"],
  [/\b(?:shuaib|shuayb|shuaib)\b/i,"prophet shuayb"],
  [/\b(?:ismail|ishmael)\b/i,"prophet ismail"],
  [/\b(?:ishaq|isaac)\b/i,"prophet ishaq"],
  [/\b(?:yaqub|jacob)\b/i,"prophet yaqub"],
  [/\b(?:zakariya|zakaria|zechariah)\b/i,"prophet zakariya"],
  [/\b(?:yahya|john the baptist)\b/i,"prophet yahya"],
  [/\b(?:ilyas|elijah)\b/i,"prophet ilyas"],
  [/\b(?:al[- ]?yasa|elisha)\b/i,"prophet alyasa"],
  [/\b(?:dhul[- ]?kifl|zul[- ]?kifl|ezekiel)\b/i,"prophet dhulkifl"],
  [/\b(?:hud)\b/i,"prophet hud"],
  [/\b(?:salih|saleh)\b/i,"prophet salih"]
 ];
 // Never infer a Prophet from an incidental word in a long answer.
 // In particular "a lot", "my job", and "HudHud" are NOT Lut/Ayyub/Hud.
 const prophetContext=/\b(?:prophet|messenger(?: of allah)?|seerah|sirah|rasulullah|hijrah|hijra|peace be upon him|ﷺ)\b/i.test(question);
 const explicitName=prophetHints.find(([regex])=>regex.test(question))?.[1]||null;
 const ambiguousNames=new Set(["prophet lut","prophet ayyub","prophet hud","prophet adam"]);
 const namedProphet=prophetContext?explicitName||
  (/\b(?:hijrah|hijra|rasulullah|the\s+prophet(?:'s|’s)?\s+life|life\s+of\s+the\s+prophet)\b/i.test(question)?"prophet muhammad":null):
  explicitName&&!ambiguousNames.has(explicitName)?explicitName:null;
 // A first-revelation answer concerns the Cave of Hira, not the Cave of
 // Thawr during Hijrah. Don't auto-play a generic Prophet/hijrah video over
 // the verified location photo. Explicit Hira video requests remain possible.
 const namedPlace=hudHudVerifiedPlaceSubject(question,answer);
 const hijrahStory=/\b(?:hijrah|hijra|migration|abu bakr|cave of thawr|ghar thawr)\b/i.test(narrative);
 // Separate a user's explicit PUBLIC VIDEO subject from the image query.
 // "Video about Allah" should search "Allah" in approved DeepWatch, not
 // the generic mosque-photo keyword picked by the image director.
 const explicitVideoTopic=question.match(
  /\b(?:video|videos|short|shorts|clips?|documentaries?|documentary)\b.{0,24}?\b(?:about|of|on|for)\s+([a-z][a-z0-9'’-]{2,30}(?:\s+[a-z][a-z0-9'’-]{2,30}){0,2})\s*[?.!]*$/i
 )?.[1]?.trim()||null;
 const privacyVideo=/\b(?:my|private|confidential|medical|password|account|email|phone)\b/i.test(question);
 const browseVerifiedShorts=/\b(?:show|play|browse|watch|find)\b.{0,24}\b(?:shorts|short videos)\b/i.test(question);
 const videoSubject=namedPlace===HIRA_VISUAL_SUBJECT?null:
  namedProphet?(namedProphet+(hijrahStory?" hijrah":"")):
  !privacyVideo&&explicitVideoTopic?explicitVideoTopic:
  !privacyVideo&&browseVerifiedShorts?"shorts":null;
 const imageRequested=/\b(?:images?|pictures?|photos?|photographs?|let me see|look at|gallery)\b/i.test(question);
 const videoRequested=/\b(?:videos?|shorts?|clips?|watch|play|footage|documentary|film|episode|movie|trailer|animation|cartoon)\b/i.test(question);
 // Public named screen titles (e.g. Tom and Jerry, Mickey Mouse) should
 // provide optional sourced video previews even for a natural "tell me about"
 // request. Never auto-play: the existing presentation uses tap-to-play.
 const namedScreenSubject=!noImages&&!exactVerse&&!privateInfo?
  hudHudPublicMediaSubject(question):null;
 const complex=wordCount>150||topics.length>1;
 const explicitCount=question.match(/\b(\d{1,2})\s*(?:images?|photos?|pictures?)\b/i);
 const requested=explicitCount?Number(explicitCount[1]):null;
 const base=wordCount<=35?6:wordCount<=90?12:wordCount<=160?18:30;
 const photoTarget=subject?(singlePhotoTurn?18:Math.min(30,Math.max(1,
  requested!==null?requested:imageRequested?Math.max(base,9):complex?Math.max(base,9):base))):0;
 // Long answers no longer cause unrelated autoplay-looking video thumbnails.
 // A video must be requested explicitly or grounded in a named Prophet story.
 const videoTarget=namedPlace===HIRA_VISUAL_SUBJECT&&!videoRequested?0:
  namedProphet&&videoSubject?(videoRequested?5:3):(subject||videoSubject)&&videoRequested?
  /\b(?:videos|clips|shorts|episodes|documentaries|trailers)\b/i.test(question)?5:3:
  subject&&namedScreenSubject?3:0;
 return {subject,topics:topics.slice(0,12),photoTarget,videoTarget,videoRequested,showGallery:photoTarget>3,videoSubject,keywordCues};
}

export type HudHudMediaDescription={title:string;source?:string};
export function describeHudHudMedia(subject:string|null,photos:readonly HudHudMediaDescription[],videos:readonly HudHudMediaDescription[]):string{
 const topic=subject||"this topic";
 const photoCount=photos.length,videoCount=videos.length;
 if(!photoCount&&!videoCount)return "I couldn't verify a relevant photo or approved video for "+topic+" yet.";
 const start="For "+topic+", I found "+photoCount+" relevant "+(photoCount===1?"image":"images")+
  (videoCount?" and "+videoCount+" "+(videoCount===1?"video":"videos"):"")+".";
 const imageTitles=photos.slice(0,4).map((p,i)=>"Image "+(i+1)+": "+p.title.slice(0,90)).join(". ");
 const videoTitles=videos.slice(0,2).map((v,i)=>"Video "+(i+1)+": "+v.title.slice(0,90)).join(". ");
 return [start,imageTitles,videoTitles,"These descriptions come from the sources' titles, not independent visual verification."]
  .filter(Boolean).join(" ").slice(0,700);
}
