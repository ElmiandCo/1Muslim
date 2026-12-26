import {hudHudWeddingFlowerTopics} from "./hudhud-presentation-topic.ts";
import {hudHudPublicPersonMention} from "./hudhud-live-followup";
import {hudHudVerifiedPlaceSubject,HIRA_VISUAL_SUBJECT} from "./hudhud-visual-places";
import {hudHudNamedSceneSubject,hudHudNamedSceneTopics,hudHudPublicMediaSubject} from "./hudhud-scene-topics";
import {imageQueryFromHudHud} from "./hudhud-presentation";
import {hudHudFootwearQuery,hudHudFootwearTopics} from "./hudhud-footwear-visuals";
import {hudHudRocketBeatPhotoTopics} from "./hudhud-narrated-scene-photo";
import {hudHudCellScienceQuery} from "./hudhud-cell-science-media";
import {hudHudPandasSense,hudHudPandasImageSubject} from "./hudhud-pandas-sense";
import {hudHudScreenPosterTopics} from "./hudhud-screen-media";

/** Public, photo-search-safe subjects for HudHud responses.
 * Only short category/place/entity names reach the image provider.
 * Never forward user messages, answers, history, or private data to image search.
 */
const PRIVATE=/\b(?:my|mine|our|ours|private|password|passcode|account|profile|address|email|phone|medical|diagnosis|bank|credit|ssn|social security|secret|confidential|relationship|therapy|symptoms)\b/i;
const BLOCKED=/\b(?:log\s*in|sign\s*in|reset\s*password|checkout|subscribe|membership|payment|billing)\b/i;
const HERO=/\b(spider[ -]?man|peter parker|batman|superman|wonder woman|iron man|captain america|black panther|deadpool|the avengers|hulk|thor|wolverine)\b/i;
const ANIMAL=/\b(cheetahs?|leopards?|jaguars?|cats?|kittens?|dogs?|puppies?|moose|deer|horses?|birds?|eagles?|elephants?|lions?|tigers?|pandas?|rabbits?|wolves?|dolphins?|whales?|penguins?|giraffes?|bears?|bats?|hyenas?|sharks?|turtles?|zebras?)\b/i;
/** Compact public object names, deliberately distinct from user-provided private prose. */
const CAR_MODEL=/\b(Toyota\s+(?:Supra|Corolla|Camry|GR86|Prius|Land\s+Cruiser)|Porsche\s+(?:911|Cayenne|Taycan)|BMW\s+(?:M3|M4|M5|i8)|Honda\s+(?:Civic|Accord)|Ford\s+(?:Mustang|F-150)|Nissan\s+(?:GT-R|Skyline|370Z)|Tesla\s+(?:Model\s+[3SXY]))\b/gi;
const FRUIT=/\b(?:bananas?|mango(?:es|s)?|watermelons?|apples?|oranges?|pineapples?|strawberr(?:y|ies))\b/gi;
const PUBLIC_ACTION=/\b(?:surf(?:ing|ers?)?|skateboard(?:ing)?|swimm(?:ing|ers?)|ski(?:ing|ers?))\b/i;
const COLORS=/\b(?:purple|pink|orange|black|white|red|blue|yellow|green|silver|gray|grey|brown)\b/gi;
const PRODUCT=/\b(iPhone(?:\s+\d{1,2})?|iPad|MacBook|Tesla|Cybertruck|Lamborghinis|Lamborghini|Lambo|Ferraris|Ferrari|Porsche|Mercedes(?:-Benz)?|Toyota|BMW|Ford Mustang|Range Rover|PlayStation|Xbox|Nintendo Switch|robotics|satellites?|rocket launch|solar panels?)\b/i;
const LANDMARK=/\b(Eiffel Tower|Statue of Liberty|Grand Canyon|Mount Everest|Niagara Falls|Golden Gate Bridge|Hollywood|Silicon Valley|Yosemite National Park|Lake Tahoe|Death Valley|Tokyo|Paris|London|New York City|Los Angeles|San Francisco|San Diego|Sacramento|Mecca|Makkah|Medina|Madinah|Kaaba|Burj Khalifa|Great Wall of China|pyramids of Giza|Mars|Jupiter|Saturn|Moon|Sun)\b/i;
const US_STATES=/(?:Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)/;
const STATE=new RegExp("\\b("+US_STATES.source+")\\b","i");
const COUNTRIES=/\b(Canada|Mexico|Somalia|Kenya|Ethiopia|Egypt|Saudi Arabia|Morocco|Turkey|Türkiye|Japan|China|India|Indonesia|Pakistan|France|Germany|Italy|Spain|Brazil|Australia|Nigeria|South Africa|United Kingdom|United States|Palestine|Jordan|Lebanon|Syria|Iraq|Iran|Afghanistan)\b/i;
const GENERIC=/\b(artificial intelligence|machine learning|smartphones?|computers?|electric cars?|electric vehicles?|technology|astronomy|galaxies|wildlife|rainforests?|dinosaurs?|volcanoes|earthquakes|oceans?|mountains?|architecture|mosques?|solar system|planets?|space exploration|basketball|football|soccer|baseball|astronauts?|rockets?)\b/i;

export function hudHudImageSubject(question:string,answer=""):string|null{
 const q=question.trim().slice(0,320);
 if(!q||PRIVATE.test(q)||BLOCKED.test(q)||/\b\d{6,}\b|@/.test(q))return null;
 // An eclipse is a distinct astronomical event, not a generic Sun or Moon photo.
 if(/\b(?:solar eclipses?|eclipse of the sun)\b/i.test(q))return "solar eclipse";
 if(/\b(?:lunar eclipses?|eclipse of the moon)\b/i.test(q))return "lunar eclipse";
 const floral=hudHudWeddingFlowerTopics(q);if(floral.length)return floral[0];
 const science=hudHudCellScienceQuery(q);
 if(science)return science;
 // A public person's full name is the EXACT image subject, even if the
 // question uses a pronoun or says "did Bill Gates invent the computer?".
 const publicPerson=hudHudPublicPersonMention(q);
 if(publicPerson)return publicPerson;
 // The inventor story must show source-captioned early machines, not a
 // modern laptop or unrelated family photo that happens to have "computer".
 if(/\b(?:computers?|computing)\b/i.test(q)&&
  /\b(?:invent(?:ion|ed|or|ors)?|history|origin|first|earliest|created|developed|began|beginning)\b/i.test(q))
  return "early computer ENIAC";
 // Disambiguate pandas animal vs Python software before generic direct-photo patterns.
 const pandasSense=hudHudPandasSense(q,answer);
 if(pandasSense!==null)return hudHudPandasImageSubject(pandasSense);
 // A Savannah cat is a named DOMESTIC breed, not a composition request.
 // Keep this protected identity ahead of a broad "photos of X like Y" phrase.
 if(/\b(?:savann?ah?\s+(?:cats?|kittens?|breed)|(?:cats?|kittens?)\s+(?:of\s+the\s+)?savann?ah?|savann?ah?\s+domestic\s+cats?)\b/i.test(q))
  return "Savannah cat";
 // Direct photo requests are already separated from image creation by the
 // search intent parser. Preserve the person's PUBLIC exact modifiers instead
 // of reducing e.g. "purple mango watermelon" to a generic fruit photo.
 // A baseball/cricket bat is sports equipment, not the flying mammal.
 if(/\b(?:baseball|cricket|softball|batting|sports equipment)\b/i.test(q)&&/\bbats?\b/i.test(q))
  return "baseball bat";
 const requestedPhoto=imageQueryFromHudHud(q);
 if(requestedPhoto&&!PRIVATE.test(requestedPhoto)&&!BLOCKED.test(requestedPhoto)){
  const exact=requestedPhoto.replace(/^(?:a|an|the)\s+/i,"")
   .replace(/\blamborghinis\b/gi,"Lamborghini").replace(/\blambo(?:s)?\b/gi,"Lamborghini")
   .replace(/\bferraris\b/gi,"Ferrari").trim().slice(0,95);
  if(exact.length>=2)return exact;
 }
 // Product families such as Adidas, Nike, and athletic footwear were absent
 // from the original image vocabulary, causing text-only sport explanations.
 const footwear=hudHudFootwearQuery(q);
 if(footwear)return footwear;
 const namedCar=[...q.matchAll(CAR_MODEL)][0]?.[1];
 if(namedCar){
  const year=q.match(/\b(?:19[5-9]\d|20\d{2})\b/)?.[0]||"";
  const color=q.match(COLORS)?.[0]||"";
  return [year,color,namedCar].filter(Boolean).join(" ");
 }
 const fruits=[...q.matchAll(FRUIT)].map(m=>m[0].toLowerCase()
  .replace(/mangoes$/,"mango").replace(/strawberries$/,"strawberry").replace(/s$/,""));
 const color=q.match(COLORS)?.[0]||"";
 if(fruits.length>=2)return [color,...fruits.slice(0,3)].filter(Boolean).join(" ");
 if(fruits.length&&PUBLIC_ACTION.test(q)){
  const activity=q.match(PUBLIC_ACTION)?.[0]||"";
  const state=q.match(STATE)?.[1]||"";
  return [fruits[0],activity,state].filter(Boolean).join(" ");
 }
 // Site-specific location named in the *verified answer* outranks generic
 // geography and the word "Prophet"; no portraits or random mosque images.
 const identifiedPlace=hudHudVerifiedPlaceSubject(q,answer);
 if(identifiedPlace)return identifiedPlace;
 // Exact public landmark beats take priority over a generic city image.
 const landmark=hudHudNamedSceneSubject(q);
 if(landmark)return landmark;
 // A Savannah cat is a specific domestic breed, not the savanna biome
 // and not the cheetah it resembles. Put breed specificity first.
 if(/\b(?:savann?ah?\s+(?:cats?|kittens?|breed)|(?:cats?|kittens?)\s+(?:of\s+the\s+)?savann?ah?|savann?ah?\s+domestic\s+cats?)\b/i.test(q))
  return "Savannah cat";
 // A named subject outranks a generic word like "animal", "people" or "history".
 if(/\b(?:cheetahs?|fastest land animal)\b/i.test(q))return "cheetah";
 if(/\b(?:constitution|constitutional convention|we the people|founding document)\b/i.test(q)){
  if((/\b(?:american|america|united states|usa|1787|1789)\b/i.test(q)||/\bUS\b|\bU\.S\./.test(q))&&
   !/\b(?:french|indian|russian|japanese|canadian|british|pakistani|turkish)\b/i.test(q))return "US Constitution";
  return "constitution historical document";
 }
 const hero=q.match(HERO);
 if(hero){
  let name=hero[1].replace(/spider[ -]?man/i,"Spider-Man").replace(/peter parker/i,"Spider-Man");
  if(/Spider-Man/i.test(name)){
   const actor=(q+" "+answer).match(/\b(?:Tom Holland|Tobey Maguire|Andrew Garfield)\b/i);
   if(actor)name+=" "+actor[0];
  }
  return name;
 }
 // Specialized meanings (US Constitution, Spider-Man/Peter Parker,
 // pandas, Hira) win before generic named-media title recognition.
 // Public TV, film, game and character titles still need no manual catalog.
 const publicMedia=hudHudPublicMediaSubject(q);
 if(publicMedia)return publicMedia;
 for(const regex of [ANIMAL,PRODUCT,LANDMARK,STATE,COUNTRIES,GENERIC]){
  const match=q.match(regex);
  if(match){
   const raw=match[1]||match[0];
   // Spoken plurals and the familiar short name must search for the same real
   // manufacturer. A Lamborghini request must never become generic "cars".
   const name=/^lamborghinis$|^lambo$/i.test(raw)?"Lamborghini":
    /^ferraris$/i.test(raw)?"Ferrari":raw;
   // Keep explicit year and color for the *exact* car, not a nearby
   // same-make vehicle. The image search/ranker must see these details.
   if(regex===PRODUCT&&/\b(?:range rover|mustang|ferrari|lamborghini|porsche|mercedes|bmw|tesla|cybertruck|toyota)\b/i.test(name)){
    const year=q.match(/\b(?:19[5-9]\d|20\d{2})\b/)?.[0]||"";
    const color=q.match(/\b(?:white|black|red|blue|yellow|silver|gray|grey|green|brown)\b/i)?.[0]||"";
    return [year,color,name].filter(Boolean).join(" ");
   }
   return name;
  }
 }
 // Everyday concrete nouns should not become a blank visual stage just
 // because they are absent from the earlier short hard-coded taxonomy.
 if(/\b(?:cars?|automobiles?|vehicles?|sports cars?)\b/i.test(q))return "sports car";
 if(fruits.length)return [color,fruits[0]].filter(Boolean).join(" ");
 if(PUBLIC_ACTION.test(q))return [q.match(PUBLIC_ACTION)?.[0]||"",q.match(STATE)?.[1]||""].filter(Boolean).join(" ");
 // UI topics need genuine UI imagery, not photos of paper folders or Nature.
 if(/\b(?:folders?|directories|file manager|file explorer|folder icons?)\b/i.test(q))return "folder icon";
 if(/\b(?:app icons?|menu icons?|tabs?|navigation bar|tab bar)\b/i.test(q))return "mobile app interface icons";
 if(/\b(?:spreadsheets?|excel|worksheets?)\b/i.test(q))return "spreadsheet application screen";
 if(/\b(?:qur['’]?an|quranic|surah|ayah)\b/i.test(q))return "Quran manuscript calligraphy";
 if(/\b(?:salah|prayer in islam|qibla)\b/i.test(q))return "mosque prayer architecture";
 if(/\b(?:islam|muslim|muslims|shahada|tawheed|tauhid|monotheism|prophet muhammad)\b/i.test(q))
  return "Masjid al Haram Mecca architecture";
 // Bounded public proper noun named in a question, not arbitrary prose.
 const named=q.match(/\b(?:about|of|in|is|does|from|visit|show|see|find|explain)\s+([A-Z][a-zA-Z-]+(?:\s+[A-Z][a-zA-Z-]+){0,2})\b/);
 if(named&&!/^(?:I|We|My|Our|You|Who|What|Why|How|Where|When|It|The|This|That|Your|His|Her|A|An)$/.test(named[1]))return named[1].slice(0,55);
 const title=q.match(/[“"]([^”"]{3,55})[”"]/);
 if(title&&!PRIVATE.test(title[1]))return title[1];
 // Voice recognition and follow-up prompts can be short ("Here", "Go on")
 // while HudHud's displayed answer begins with the actual concrete animal.
 // In that case recover ONLY a finite public animal name at the beginning
 // of the answer, never submit arbitrary narration or private details.
 // This also keeps the bat photo and the spoken "Bats are..." passage aligned.
 if(!/\b(?:no|without)\s+(?:images?|pictures?|photos?)\b|text[ -]only/i.test(q)){
  const lead=answer.slice(0,220).replace(/^(?:\s|\*\*|__|#{1,5}\s*|[-•]\s*)+/,"");
  const opening=lead.match(ANIMAL);
  if(opening?.index===0)return opening[1].toLowerCase();
 }
 return null;
}

/** Optional scene-specific destinations for an explanatory answer.
 * Never sends the spoken answer; extracts at most two named public places.
 */
export function hudHudImageTopics(question:string,answer:string):string[]{
 const floral=hudHudWeddingFlowerTopics(question);if(floral.length)return floral;
 // Source search for a franchise AND each actually narrated numbered film.
 // No hand-curated film catalog or unverified invented plot stills.
 const screenTitles=hudHudScreenPosterTopics(question,answer);
 if(screenTitles.length)return screenTitles;
 const primary=hudHudImageSubject(question,answer)||
  (/\b(?:constitution|constitutional convention)\b/i.test(question+" "+answer)&&
   /\b(?:1787|1789|united states|american|u\.?s\.?)\b/i.test(question+" "+answer)?"US Constitution":null);
 if(!primary)return [];
 const topics=[primary];
 // One public, topic-specific source query for each rocket explanation beat.
 // The 4-query Home budget covers overview + fuel + ignition + thrust; no
 // personal answer text is forwarded to a provider.
 for(const focus of hudHudRocketBeatPhotoTopics(question,answer)){
  if(!topics.includes(focus))topics.push(focus);
 }
 // Source-backed footwear comparisons need distinct track, tennis, running,
 // and (only if discussed) archive imagery, not one generic sports photo.
 for(const name of hudHudFootwearTopics(question,answer).slice(1)){
  if(!topics.some(topic=>topic.toLowerCase()===name.toLowerCase()))topics.push(name);
 }

 // The Cave of Hira answer often has no location in the user's question.
 // Ask the provider for the precise cave and its mountain, never just "Islam"
 // or a generic picture of Mecca. The curated Commons photos work offline.
 if(primary===HIRA_VISUAL_SUBJECT)return [
  HIRA_VISUAL_SUBJECT,
  "Jabal al Nour Hira cave"
 ];
 // A response that explains the U.S. founding may introduce the Constitution
 // on a later slide even when the question only mentions the country/date.
 if(primary!=="US Constitution"&&/\bconstitution\b/i.test(answer)&&
  /\b(?:1787|1789)\b/.test(answer)&&
  /\b(?:america|american|united states|founding|constitution)\b/i.test(question+" "+answer)){
  topics.push("US Constitution");
 }
 // Specific models in narration are each independent visual beats:
 // "Toyota Supra" cannot be illustrated by a generic Toyota thumbnail.
 for(const match of answer.matchAll(CAR_MODEL)){
  const name=match[1].replace(/\s+/g," ").trim();
  if(!topics.some(t=>t.toLowerCase()===name.toLowerCase()))topics.push(name);
  if(topics.length>=10)break;
 }
 // Search explicit car MODELS separately when HudHud lists them.
 // A generic Lamborghini search should not supply a Mustang or an Aventador
 // photo for a passage specifically narrating a Lamborghini Urus.
 const carModels=/\b(lamborghini\s+(?:urus|aventador|hurac[aá]n|revuelto|gallardo|murci[eé]lago|si[aá]n))\b/gi;
 for(const match of answer.matchAll(carModels)){
  const canonical=match[1].normalize("NFKD").replace(/[\u0300-\u036f]/g,"");
  if(!topics.some(t=>t.toLowerCase()===canonical.toLowerCase()))topics.push(canonical);
  if(topics.length>=10)break;
 }
 // A numbered list can introduce more places than the first image. Extract
 // only bounded public landmark names, never arbitrary sentence fragments.
 for(const name of hudHudNamedSceneTopics(answer,12)){
  if(name.toLowerCase()===primary.toLowerCase())continue;
  topics.push(name);
 }
 const publicPlace=primary.match(STATE)||primary.match(COUNTRIES);
 if(publicPlace){
  const names=[...answer.matchAll(new RegExp(LANDMARK.source,"gi"))]
   .map(match=>match[0]).filter(name=>name.toLowerCase()!==primary.toLowerCase());
  const unique=[...new Set(names.map(name=>name.toLowerCase()))];
  // Distinctive topics make stronger slide images than another generic city
  // photograph: Hollywood and Silicon Valley outrank LA / SF city mentions.
  const highlights=/hollywood|silicon valley|golden gate bridge|yosemite national park|lake tahoe|death valley|grand canyon|eiffel tower|burj khalifa|niagara falls/i;
  unique.sort((a,b)=>Number(highlights.test(b))-Number(highlights.test(a)));
  for(const name of unique.slice(0,2)){
   const exact=names.find(candidate=>candidate.toLowerCase()===name)!;
   topics.push(exact+" "+primary);
  }
 }
 return [...new Set(topics)].slice(0,12);
}
