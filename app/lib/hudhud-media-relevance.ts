import {historicalImageEvidence} from "./hudhud-home-media.ts";
import {hudHudVerifiedPlaceSubject,hudHudTitleMatchesHiraSite,HIRA_VISUAL_SUBJECT} from "./hudhud-visual-places";
import {hudHudComputerInventionSubject,hudHudHistoricalComputerCaptionMatches,hudHudPublicPersonMention,hudHudPublicPersonCaptionMatches} from "./hudhud-live-followup";
import {hudHudNamedSceneSubject,hudHudPublicMediaSubject,hudHudMediaTitleMatchesCaption} from "./hudhud-scene-topics";
export {hudHudPublicMediaSubject,hudHudMediaTitleMatchesCaption};
import {hudHudFootwearPhotoMatches,hudHudHeelEvidence} from "./hudhud-footwear-visuals";
import {hudHudCellScienceCaptionMatches} from "./hudhud-cell-science-media";
import {HUDHUD_DOG_CAPTION,hudHudPublicTopicsInAnswer,hudHudPublicBeatFocus,hudHudDomesticBeatFocus,hudHudNamedBirdCaption} from "./hudhud-public-scene-topics";
import {hudHudPandasSourceMatches,hudHudPandasSense} from "./hudhud-pandas-sense";
import {hudHudScreenMediaSeries,hudHudScreenPosterSubject,hudHudScreenPosterCaptionMatches,hudHudScreenTitles,hudHudScreenPortraitSubject,hudHudScreenPortraitCaptionMatches,hudHudScreenCastActors} from "./hudhud-screen-media";

/** Presentation media editorial gate.
 * A false visual is worse than a text-only slide. Require evidence from
 * source titles rather than treating every returned image/video as relevant.
 * This runs locally; private queries are never forwarded to a provider. */
const clean=(text:string)=>text.toLowerCase().normalize("NFKD")
 .replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const SAVANNAH_CAT=/\b(?:savann?ah?\s+(?:cats?|kittens?|breed)|(?:cats?|kittens?)\s+(?:of\s+the\s+)?savann?ah?)\b/i;
const NOT_SAVANNAH_CAT=/\b(?:cheetahs?|leopards?|jaguars?|servals?|lions?|tigers?|hyenas?|wildlife safari|savann?ah?\s+(?:landscape|grasslands?|plains?|trees?|elephants?))\b/i;
const animals:Record<string,RegExp>={
 cheetah:/\bcheetahs?\b/i,
 leopard:/\bleopards?\b/i,
 jaguar:/\bjaguars?\b/i,
 lion:/\blions?\b/i,
 tiger:/\btigers?\b/i,
 squirrel:/\bsquirrels?\b(?! (?:monkey|fish))/i,
 pelican:/\bpelicans?\b/i,
 dog:HUDHUD_DOG_CAPTION,
 cat:/\b(?:cats?|kittens?|felines?|tabby|tabbies)\b/i,
 elephant:/\belephants?\b/i,
 giraffe:/\bgiraffes?\b/i,
 bat:/\b(?:bats?|fruit bats?|flying fox(?:es)?)\b/i,
 hyena:/\bhyenas?\b/i,
 shark:/\bsharks?\b/i,
 turtle:/\bturtles?\b/i,
 zebra:/\bzebras?\b/i,
 horse:/\bhorses?\b/i,
 wolf:/\b(?:wolves|wolf)\b/i,
};
const animalOrder=["cheetah","leopard","jaguar","lion","tiger","elephant","giraffe","bat","hyena","shark","turtle","zebra","horse","wolf","squirrel","pelican","dog","cat"] as const;
const NAMED_CAR_MODEL=/\b(?:Toyota\s+(?:Supra|Corolla|Camry|GR86|Prius|Land\s+Cruiser)|Porsche\s+(?:911|Cayenne|Taycan)|BMW\s+(?:M3|M4|M5|i8)|Honda\s+(?:Civic|Accord)|Ford\s+(?:Mustang|F-150)|Nissan\s+(?:GT-R|Skyline|370Z)|Tesla\s+Model\s+[3SXY])\b/i;
const meaningful=(value:string)=>clean(value).split(" ").filter(Boolean);
export const hudHudNamedCarModel=(text:string)=>text.match(NAMED_CAR_MODEL)?.[0]||null;
const VEHICLE_MAKES=[
 {name:"Lamborghini",alias:/\b(?:lamborghin(?:i|is)|lambo(?:s)?)\b/i},
 {name:"Ford Mustang",alias:/\b(?:ford\s+mustangs?|mustangs?)\b/i},
 {name:"Ferrari",alias:/\b(?:ferraris?|ferrari)\b/i},
 {name:"Porsche",alias:/\bporsches?\b/i},
 {name:"Tesla",alias:/\bteslas?\b/i},
 {name:"Toyota",alias:/\btoyotas?\b/i},
 {name:"BMW",alias:/\bbmws?\b/i},
 {name:"Mercedes",alias:/\bmercedes(?:[\s-]benz)?\b/i},
 {name:"Range Rover",alias:/\brange rovers?\b/i},
 {name:"Audi",alias:/\baudis?\b/i}
] as const;
const requestedVehicle=(question:string)=>VEHICLE_MAKES.find(brand=>brand.alias.test(question));
/** A named make outranks general visual similarities: a Mustang is not
 * allowed to stand in for a Lamborghini, including the Urus SUV. */
export function hudHudCarBrandMatches(title:string,question:string):boolean{
 const requested=requestedVehicle(question);
 if(!requested)return true;
 if(!requested.alias.test(title))return false;
 const others=VEHICLE_MAKES.filter(make=>make!==requested&&make.alias.test(title));
 if(others.length)return false;
 const model=/\b(?:urus|huracan|huracán|aventador|revuelto|gallardo|murcielago|murciélago|sian)\b/i;
 const namedModel=hudHudNamedCarModel(question);
 if(namedModel){
  const terms=meaningful(namedModel);
  const titleWords=meaningful(title);
  if(!terms.every(term=>titleWords.includes(term)))return false;
 }
 const explicitModel=question.match(model)?.[0];
 return !explicitModel||new RegExp("\\b"+explicitModel.replace(/[^a-z]/gi,"")+"\\b","i")
  .test(title.normalize("NFKD").replace(/[\u0300-\u036f]/g,""));
}
const constitution=/\b(?:constitution|constitutional convention|we the people|founding document)\b/i;
const usConstitution=/\b(?:constitution|constitutional convention|we the people)\b/i;
const stopWords=new Set(["the","and","with","from","what","which","about","this","that","your","photo","image","picture","show","please","some","modern","real","a","an","of","for","to","on","in","video","watch"]);
export function hudHudPresentationSubject(question:string):string|null{
 const q=clean(question);
 if(!q)return null;
 // "Baseball bats" and "cricket bats" are equipment, not mammals.
 if(/\b(?:baseball|cricket|softball|batting)\b/i.test(q)&&/\bbats?\b/i.test(q))return null;
 if(SAVANNAH_CAT.test(q))return "savannah-cat";
 if(/\bfastest land animal\b/i.test(q))return "cheetah";
 for(const animal of animalOrder)if(animals[animal].test(q))return animal;
 if(constitution.test(q)&&(/\b(?:american|united states|usa|1787|1789)\b/i.test(question)||/\bUS\b|\bU\.S\./.test(question)))return "us-constitution";
 return null;
}
/** Does source metadata actually describe the named object? E.g. dog ≠ cheetah.
 * Do not accept a generic wildlife/gallery caption as proof. */
export function hudHudSourceMatchesSubject(title:string,question:string):boolean{
 const heelMatch=hudHudHeelEvidence(title,question);
 if(heelMatch!==null)return heelMatch&&hudHudFootwearPhotoMatches(title,question);
 const evidence=historicalImageEvidence(title,question);
 if(evidence!==null)return evidence;
 const biology=hudHudCellScienceCaptionMatches(title,question);
 if(biology!==null)return biology;
 // Screen cover images must describe the precise public movie/poster title.
 const poster=hudHudScreenPosterSubject(question);
 if(poster)return hudHudScreenPosterCaptionMatches(title,poster);
 const actor=hudHudScreenPortraitSubject(question);
 if(actor)return hudHudScreenPortraitCaptionMatches(title,actor);
 const screen=hudHudScreenMediaSeries(question);
 if(screen)return hudHudScreenPosterCaptionMatches(title,{title:screen,year:null});
 if(hudHudPandasSourceMatches(title,question)===false)return false;
 if(!hudHudFootwearPhotoMatches(title,question))return false;
 if(hudHudVerifiedPlaceSubject(question,"")===HIRA_VISUAL_SUBJECT)return hudHudTitleMatchesHiraSite(title);
 const namedPublicTitle=hudHudPublicMediaSubject(question);
 if(namedPublicTitle)return hudHudMediaTitleMatchesCaption(title,namedPublicTitle);
 const subject=hudHudPresentationSubject(question);
 if(!hudHudCarBrandMatches(title,question))return false;
 const name=clean(title);
 if(!name.trim())return false;
 const namedModel=hudHudNamedCarModel(question);
 if(namedModel)return meaningful(namedModel).every(term=>meaningful(title).includes(term));
 // A composite image request must match its specific PUBLIC ingredients and
 // activity/location modifiers; no unrelated beach image for "banana surfing Hawaii".
 const exactTerms=meaningful(question).filter(term=>
  /^(?:purple|pink|banana|bananas|mango|mangos|mangoes|watermelon|watermelons|surf|surfing|surfer|hawaii)$/.test(term));
 if(exactTerms.length>=2&&/\b(?:banana|mango|watermelon)\b/i.test(question))
  return exactTerms.every(term=>meaningful(title).some(word=>word===term||word===term+"s"||word+"s"===term));
 if(subject==="savannah-cat")return SAVANNAH_CAT.test(name)&&!NOT_SAVANNAH_CAT.test(name);
 if(subject==="us-constitution")return usConstitution.test(name)&&
  /\b(?:united states|american|u s|usa|1787|we the people)\b/i.test(name)&&
  !/\b(?:russian|french|indian|japanese|british|south african|canadian|pakistani|turkish)\b/i.test(name);
 if(subject&&animals[subject]){
  // A title like "baseball bat" is not evidence of a flying mammal.
  if(subject==="bat"&&/\b(?:baseball|cricket|softball|batting|batmobile|sports equipment)\b/i.test(name))return false;
  if(!animals[subject].test(name))return false;
  const competing=Object.entries(animals).filter(([label,re])=>label!==subject&&re.test(name));
  // A juxtaposition is not a standalone photograph of the requested animal.
  if(competing.length&&!/\b(?:cheetah|dog|cat) portrait\b/i.test(name))return false;
  return true;
 }
 // For a general public subject, require a descriptive content token rather
 // than accepting a completely unrelated result or default lifestyle photo.
 const words=clean(question).split(" ").filter(w=>w.length>=4&&!stopWords.has(w)).slice(0,8);
 if(!words.length)return false;
 // Public everyday objects need sensible singular/plural caption matching.
 // "Octopuses" -> "octopus", "microscopes" -> "microscope".
 const variants=(word:string)=>[word,word+"s",
  word.endsWith("ies")?word.slice(0,-3)+"y":word,
  word.endsWith("es")?word.slice(0,-2):word,
  word.endsWith("s")?word.slice(0,-1):word];
 const hits=words.filter(w=>name.split(" ").some(t=>
  variants(w).includes(t)||variants(t).includes(w)));
 return hits.length>0;
}
/** A photo may resemble the category and still contradict explicit product
 * details. Never show a wrong model-year/color as the item the user requested.
 * Named places also have the stricter independently reviewed source catalog.
 */
export function hudHudPhotoRespectsUserSpecifications(title:string,question:string):boolean{
 const vehicle=/\b(?:car|vehicle|truck|sedan|suv|coupe|range rover|mustang|ferrari|lamborghini|porsche|mercedes|bmw|tesla|toyota|ford|honda|audi)\b/i;
 if(!vehicle.test(question))return true;
 const q=clean(question),caption=clean(title);
 const years=[...q.matchAll(/\b(?:19[5-9]\d|20\d{2})\b/g)].map(m=>m[0]);
 if(years.length===1&&!caption.split(" ").includes(years[0]))return false;
 const colors=[...q.matchAll(/\b(?:white|black|red|blue|yellow|silver|gray|grey|green|brown)\b/g)].map(m=>m[0]);
 if(colors.length===1&&!caption.split(" ").includes(colors[0]))return false;
 const makes=[...q.matchAll(/\b(?:range rover|mustang|ferrari|lamborghini|porsche|mercedes|bmw|tesla|toyota|ford|honda|audi)\b/g)].map(m=>m[0]);
 if(makes.length===1&&!caption.includes(makes[0]))return false;
 return true;
}

export function hudHudPhotoIsRelevant(title:string,question:string,passage:string):boolean{
 const exactScreenVisual=hudHudScreenPosterSubject(question);
 if(exactScreenVisual)return hudHudScreenPosterCaptionMatches(title,exactScreenVisual);
 const heelMatch=hudHudHeelEvidence(title,question);
 if(heelMatch!==null)return heelMatch&&hudHudFootwearPhotoMatches(title,question,passage);
 const evidence=historicalImageEvidence(title,question);
 if(evidence!==null)return evidence;
 const biology=hudHudCellScienceCaptionMatches(title,question);
 if(biology!==null)return biology;
 // Computer invention has a precise historical subject. A stock family
 // photograph with a laptop is not proof of the invention of computing.
 // A genuinely named PERSON in the current narrated beat may be shown, but
 // only when the complete real name appears in the source's own caption.
 if(hudHudComputerInventionSubject(question)){
  const person=hudHudPublicPersonMention(passage)||hudHudPublicPersonMention(question);
  return Boolean(person&&hudHudPublicPersonCaptionMatches(title,person))||
    hudHudHistoricalComputerCaptionMatches(title);
 }
 // A franchise request is not generic web photography. Its NARRATED heading
 // determines the correct movie poster, subtitle and release year.
 const screen=hudHudScreenMediaSeries(question);
 if(screen){
  const actor=hudHudScreenCastActors(question,passage,4);
  if(actor.some(person=>hudHudScreenPortraitCaptionMatches(title,{name:person.name})))return true;
  const scene=hudHudScreenTitles(question,passage,1)[0];
  return hudHudScreenPosterCaptionMatches(title,
   scene?{title:scene.title,year:scene.year}:{title:screen,year:null});
 }
 if(hudHudPandasSourceMatches(title,question,passage)===false)return false;
 if(!hudHudFootwearPhotoMatches(title,question,passage)||
  !hudHudPhotoRespectsUserSpecifications(title,question)||!hudHudCarBrandMatches(title,question))return false;
 // A named historical site must match *that actual place*; an unrelated
 // mountain, mosque, or portrait cannot stand in for the Cave of Hira.
 if(hudHudVerifiedPlaceSubject(question,passage)===HIRA_VISUAL_SUBJECT)
  return hudHudTitleMatchesHiraSite(title);
 // A marked family-travel activity heading owns its visual, rather than a
 // vehicle model mentioned incidentally in the body. Retain the hard
 // question-level constraints above and exact vehicle headings below.
 // The same marked dash syntax used by the keyword timeline must also
 // govern caption acceptance. Otherwise the query is correct but an
 // incidental vehicle in its body still wins this later relevance gate.
 const line=passage.split(/\r?\n/,1)[0];
 const dash=line.match(/^[ \t]*(?:#{1,4}[ \t]+)?(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?\*\*([^:\r\n]{3,75}?)\*\*[ \t]+(?:—|–|-)[ \t]+([^\r\n]*)$/)||
  line.match(/^[ \t]*(?:#{1,4}[ \t]+(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?|(?:\d{1,2}[.)]|[-•])[ \t]+)([^:\r\n*]{3,75}?)[ \t]+(?:—|–|-)[ \t]+([^\r\n]*)$/);
 const inline=line.match(/^[ \t]*(?:#{1,4}[ \t]+)?(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?(?:\*\*)?([^:\r\n]{3,75}?)(?:\*\*)?:[^\r\n]*$/);
 const standalone=line.match(/^[ \t]*(?:#{1,4}[ \t]+(.{3,75})|(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?\*\*(.{3,75})\*\*)[ \t]*$/);
 const plain=line.match(/^[ \t]*(?:\d{1,2}[.)]|[-•])[ \t]+([^.!?:\r\n]{3,75})[ \t]*$/)?.[1]?.trim();
 const exactLabel=(label:string)=>hudHudPublicTopicsInAnswer(label).some(topic=>
  label.match(topic.spoken)?.[0].toLowerCase()===label.toLowerCase());
 const travelHeading=(dash?.[1]||inline?.[1]||standalone?.[1]||standalone?.[2]||
  (plain&&exactLabel(plain)?plain:"")).replace(/\*/g,"").trim();
 const marked=Boolean(dash||standalone||/^[ \t]*(?:#{1,4}[ \t]+|(?:\d{1,2}[.)]|[-•])[ \t]+|\*\*)/.test(line)||
  inline&&exactLabel(travelHeading));
 if(marked&&travelHeading&&travelHeading.split(/\s+/).length<=8&&
  hudHudPublicBeatFocus(question)?.id==="family-road-trip"){
  const topics=hudHudPublicTopicsInAnswer(travelHeading);
  const headingFocus=topics.length===1?topics[0]:null;
  if(headingFocus&&!/\b(?:and|or|versus|vs)\b|&/i.test(travelHeading.replace(headingFocus.spoken,""))&&
   ["family-road-trip","salah-prayer","halal-meals","family-learning","family-bonding"].includes(headingFocus.id))
   return headingFocus.caption.test(title);
 }
 // A newly spoken MODEL is more specific than the user's broad "cars"
 // question. Permit its exact source photo even if the title omits "car".
 const beatModel=hudHudNamedCarModel(passage);
 if(beatModel)return hudHudSourceMatchesSubject(title,beatModel);
 // When the spoken point names a different public landmark, the photo must
 // show THAT place. A prior Empire State image cannot illustrate Rockefeller.
 const landmark=hudHudNamedSceneSubject(passage);
 if(landmark)return hudHudSourceMatchesSubject(title,landmark);
 // A named screen character/show is not a generic "cartoon" or "Tom"
 // thumbnail. Require the exact composite subject in the source caption.
 const namedPublicTitle=hudHudPublicMediaSubject(question);
 if(namedPublicTitle)return hudHudMediaTitleMatchesCaption(title,namedPublicTitle);
 // A verified title must match the concrete PUBLIC subject of the current
 // spoken point even when the question began with another animal/topic.
 // Keep Hira, user specs, footwear, exact car models and landmarks first.
 // A user-specified protected breed must keep its original exact gate.
 // "Savannah cats" must never silently degrade to generic domestic cats.
 if(hudHudPresentationSubject(question)==="savannah-cat")
  return hudHudSourceMatchesSubject(title,question);
 // Subject mentioned in THIS narration beat outranks the overview request.
 // A pet-cat photo cannot illustrate a tiger, lion or greyhound speed fact.
 const beatSubject=hudHudPublicBeatFocus(passage);
 if(beatSubject){
  // A panda is a particular bear: an exact panda caption outranks the generic
  // bear beat label, but cannot override the user’s meaning or other beats.
  if(beatSubject.id==="bears"&&hudHudPandasSense(question,passage)==="animal"&&
    /\bpandas?\b/i.test(passage)&&
    hudHudPandasSourceMatches(title,question,passage)===true)return true;
  if(beatSubject.id==="birds"){
   const species=hudHudNamedBirdCaption(passage);
   if(species)return species.test(title);
  }
  const knownAnimal=hudHudPresentationSubject(beatSubject.query);
  if(knownAnimal)return hudHudSourceMatchesSubject(title,beatSubject.query);
  return beatSubject.caption.test(title);
 }
 const domestic=hudHudDomesticBeatFocus(passage);
 if(domestic)return hudHudSourceMatchesSubject(title,domestic);
 // The above title alias is the authoritative bounded category: requiring
 // generic query fillers like "nature" or "photograph" rejects real bee,
 // butterfly and volcano titles. Existing user-spec/Hira/car gates precede it.
 // Question is the anchor; a stray incidental word in narration must not
 // override the user’s actual topic.
 const overview=hudHudPublicBeatFocus(question);
 if(overview&&["family-road-trip","halal-meals","family-learning","family-bonding","salah-prayer"].includes(overview.id))return overview.caption.test(title);
 const focus=hudHudPresentationSubject(question);
 if(focus)return hudHudSourceMatchesSubject(title,question);
 // A specific fact on this slide outranks broad country/context images.
 const sceneFocus=hudHudPresentationSubject(passage);
 if(sceneFocus)return hudHudSourceMatchesSubject(title,passage);
 return hudHudSourceMatchesSubject(title,question)||
  (passage.length>20&&hudHudSourceMatchesSubject(title,passage));
}
export function hudHudVideoIsRelevant(title:string,question:string,videoSubject:string|null|undefined):boolean{
 const name=clean(title);
 if(!name||/\b(?:sodom|gomorrah|prophet|messenger)\b/.test(name)&&hudHudPresentationSubject(question))return false;
 if(videoSubject){
  // Preserve case-insensitive public subjects. The prior sanitizer deleted
  // capital letters ("Allah" became "llah"), silently losing valid videos.
  const subject=videoSubject.toLowerCase().replace(/^prophet\s+/,"").replace(/\s+hijrah$/,"");
  const aliases:Record<string,RegExp>={
   muhammad:/\b(?:muhammad|mohammed|seerah|sirah|o messenger|life of the prophet)\b/i,
   nooh:/\b(?:nooh|noah|nuh)\b/i,lut:/\b(?:lut|lot)\b/i,
  };
  if(aliases[subject])return aliases[subject].test(name);
  // An explicitly requested film/TV title needs every named character;
  // never accept a Tom Cruise video as an answer about Tom and Jerry.
  const named=hudHudPublicMediaSubject(videoSubject)||hudHudPublicMediaSubject(question);
  if(named)return hudHudMediaTitleMatchesCaption(title,named);
  const words=clean(subject).split(/\s+/).filter(w=>w.length>=3);
  return words.length>0&&words.every(word=>
   new RegExp("\\b"+word.replace(/[^a-z0-9]/g,"")+"\\b","i").test(name));
 }
 return hudHudSourceMatchesSubject(title,question);
}
