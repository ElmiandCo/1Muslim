import {hudHudImageTopics} from "./hudhud-image-subject";
import {hudHudVerifiedPlaceSubject,HIRA_VISUAL_SUBJECT} from "./hudhud-visual-places";


/** Bounded PUBLIC visual scene topics from the current overview. This is
 * an ephemeral topic index, never a free-text search or a Qur'an evidence source.
 * Only independently sourced photographs returned by the existing safe image
 * provider can enter the stage. Do not infer private identity or unseen pixels.
 * Every paragraph/bullet/numbered beat remains in the storyboard; this queue
 * only prepares candidate photos in order of first narration mention.
 */
const OVERVIEW_VISUAL_TOPICS:readonly [string,RegExp][]=[
 ["ant colony",/\bants?\b/i],["birds",/\bbirds?\b/i],
 ["chicken",/\bchickens?\b/i],["dinosaur",/\bdinosaurs?\b/i],
 ["lion",/\blions?\b/i],["cheetah",/\bcheetahs?\b/i],
 ["elephant",/\belephants?\b/i],["giraffe",/\bgiraffes?\b/i],
 ["hyena",/\bhyenas?\b/i],["tiger",/\btigers?\b/i],
 ["horse",/\bhorses?\b/i],["wolf",/\b(?:wolf|wolves)\b/i],
 ["penguin",/\bpenguins?\b/i],["whale",/\bwhales?\b/i],
 ["dolphin",/\bdolphins?\b/i],["cat",/\b(?:cats?|kittens?)\b/i],
 ["dog",/\b(?:dogs?|puppies)\b/i],["butterfly",/\bbutterfl(?:y|ies)\b/i],
 ["forest",/\bforests?\b/i],["waterfall",/\bwaterfalls?\b/i],
 ["volcano",/\bvolcano(?:es)?\b/i],["ocean",/\boceans?\b/i],
 ["rainforest",/\brainforests?\b/i],["mountain",/\bmountains?\b/i],
 ["Mars planet",/\bMars\b/],["Saturn planet",/\bSaturn\b/],
 ["Jupiter planet",/\bJupiter\b/],["moon surface",/\bmoon\b/i],
 ["robotics",/\brobots?|robotics\b/i],["rockets",/\brockets?\b/i],
 ["solar panels",/\bsolar\s+panels?\b/i],["airplane",/\bairplanes?\b/i]
];

/** Public topic names only: no user transcript, private narrative, user name,
 * sacred text, speculative religious portraits, or personal fields in queries.
 */
export function hudHudOverviewVisualTopics(question:string,answer:string):string[]{
 if(!answer.trim()||/\b(?:my|mine|our|private|confidential|address|email|phone|account|password|bank|medical|profile)\b/i.test(question)||
   /\b(?:no\s+(?:images?|photos?|pictures?)|text[- ]only|without\s+(?:images?|photos?|pictures?))\b/i.test(question))return [];
 // Avoid treating a verse/hadith quotation as an illustration instruction.
 if(/\b(?:exact\s+(?:verse|ayah|hadith)|recite\s+(?:the\s+)?(?:qur.an|surah)|arabic\s+(?:verse|ayah))\b/i.test(question))return [];
 const text=answer.slice(0,7000),matches:{at:number;topic:string}[]=[];
 for(const [topic,pattern] of OVERVIEW_VISUAL_TOPICS){
  const match=pattern.exec(text);
  if(match&&match.index>=0)matches.push({at:match.index,topic});
 }
 matches.sort((a,b)=>a.at-b.at);
 return matches.slice(0,12).map(match=>match.topic);
}

export type HudHudMediaPlan={
 subject:string|null;topics:string[];photoTarget:number;videoTarget:number;
 videoRequested:boolean;showGallery:boolean;
 /** Optional public-prophet lookup kept separate from photo search keywords. */
 videoSubject?:string|null;
};

/** HudHud makes an editorial media decision per answer, not a fixed image count.
 * Source availability and relevance override these targets: never pad with
 * unrelated media or claim a video exists before it's been checked.
 */
export function planHudHudMedia(question:string,answer:string):HudHudMediaPlan{
 const noImages=/\b(?:no\s+(?:images?|photos?|pictures?)|text[- ]only|without\s+(?:images?|photos?|pictures?))\b/i.test(question);
 const baseTopics=noImages?[]:hudHudImageTopics(question,answer);
 // Preserve ALL previously verified, focused search intents FIRST: the
 // shared image hook fetches only the first four. In particular, a generic
 // "rockets" overview mention must never displace the original fuel,
 // ignition and thrust/nozzle queries. Follow with new PUBLIC subjects in
 // the overview's spoken order when search capacity remains.
 const overviewTopics=noImages?[]:hudHudOverviewVisualTopics(question,answer);
 const seenTopics=new Set<string>();
 const topics=[...baseTopics,...overviewTopics].filter(topic=>{
   const canonical=topic.toLowerCase().replace(/s$/,"");
   if(seenTopics.has(canonical))return false;
   seenTopics.add(canonical);return true;
  }).slice(0,12);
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
  (/\b(?:hijrah|hijra|rasulullah)\b/i.test(question)?"prophet muhammad":null):
  explicitName&&!ambiguousNames.has(explicitName)?explicitName:null;
 // A first-revelation answer concerns the Cave of Hira, not the Cave of
 // Thawr during Hijrah. Don't auto-play a generic Prophet/hijrah video over
 // the verified location photo. Explicit Hira video requests remain possible.
 const namedPlace=hudHudVerifiedPlaceSubject(question,answer);
 const hijrahStory=/\b(?:hijrah|hijra|migration|abu bakr|cave of thawr|ghar thawr)\b/i.test(narrative);
 const videoSubject=namedPlace===HIRA_VISUAL_SUBJECT?null:
  namedProphet?(namedProphet+(hijrahStory?" hijrah":"")):null;
 const imageRequested=/\b(?:images?|pictures?|photos?|photographs?|let me see|look at|gallery)\b/i.test(question);
 const videoRequested=/\b(?:videos?|clips?|watch|play|footage|documentary|film|episode|movie)\b/i.test(question);
 const complex=wordCount>150||topics.length>1;
 const explicitCount=question.match(/\b(\d{1,2})\s*(?:images?|photos?|pictures?)\b/i);
 const requested=explicitCount?Number(explicitCount[1]):null;
 const base=wordCount<=35?6:wordCount<=90?12:wordCount<=160?18:30;
 const photoTarget=subject?Math.min(30,Math.max(1,
  requested!==null?requested:imageRequested?Math.max(base,9):complex?Math.max(base,9):base)):0;
 // Long answers no longer cause unrelated autoplay-looking video thumbnails.
 // A video must be requested explicitly or grounded in a named Prophet story.
 const videoTarget=videoSubject?2:subject&&videoRequested?
  /\b(?:videos|clips|episodes|documentaries)\b/i.test(question)?3:1:0;
 return {subject,topics:topics.slice(0,10),photoTarget,videoTarget,videoRequested,showGallery:photoTarget>3,videoSubject};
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
