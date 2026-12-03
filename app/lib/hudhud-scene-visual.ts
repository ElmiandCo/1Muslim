import {HOME_GALLERY_PHOTOS,safeGalleryUrl,type GalleryPhoto} from "../search/search-home-gallery-data.ts";
import {HUDHUD_PUBLIC_PHOTO_TOPICS,hudHudPublicBeatFocus,hudHudDomesticBeatFocus} from "./hudhud-public-scene-topics.ts";
import {hudHudNamedSceneSubject} from "./hudhud-scene-topics.ts";
import {HUDHUD_EGYPTIAN_CAT_ART_QUERY,hudHudEgyptianCatHeritageContext,hudHudEgyptianCatHeritageTitle} from "./hudhud-heritage-photo.ts";

/** Topic-grounded, source-attributed editorial visuals. Never imply a modern
 * photograph is documentation of a Prophet, revelation or historical event.
 * External image search receives predefined generic queries, not user text. */
export type HudHudSceneVisual={
 topic:string;query:string;caption:string;photo:GalleryPhoto|null;illustrative:true;
};
export type HudHudVisualScene={kind:string;narration:string;fullText?:string;range?:{start:number;end:number}};

type Topic={
 id:string;query:string;caption:string;photos:(GalleryPhoto|number)[];
 pattern:RegExp;imagePattern:RegExp;weak?:boolean;financeOnly?:boolean;
};
const unsplash=(id:string)=>"https://images.unsplash.com/"+id+"?auto=format&fit=crop&w=1000&q=80";
const verifiedPhoto=(title:string,id:string,pageUrl:string,topic:string):GalleryPhoto=>({
 title,imageUrl:unsplash(id),pageUrl,source:"Unsplash",topic
});
// Each reference is an actual titled, freely available Unsplash photograph,
// not a random item from Home's nature/community carousel.
const MONEY_NOTE=verifiedPhoto("100 US dollar banknote","photo-1515180711443-f8685c6d6a74",
 "https://unsplash.com/photos/100-us-dollar-banknote-rKPiuXLq29A","Finance");
const MONEY_MIXED=verifiedPhoto("US dollars and euros","photo-1764865988307-a7abe207fa1d",
 "https://unsplash.com/photos/us-dollars-and-euros-scattered-on-a-surface-4Ah6xLAQqaU","Finance");
const MONEY_CALCULATOR=verifiedPhoto("Banknotes and calculator","photo-1723095304732-7bb4d8a69b51",
 "https://unsplash.com/photos/a-calculator-sitting-on-top-of-a-pile-of-money-BgUaj6JlyNs","Finance");
const BANK_BUILDING=verifiedPhoto("Federal Reserve Bank of Chicago","photo-1783571856194-004fac25c615",
 "https://unsplash.com/photos/federal-reserve-bank-of-chicago-building-street-light-and-bollards-74Fa_EIeLsY","Banking");
const MOBILE_BANKING=verifiedPhoto("Mobile banking app on a smartphone","photo-1681825984459-47ee999da245",
 "https://unsplash.com/photos/a-person-holding-a-smart-phone-in-their-hand-j6LFEedJ2FM","Digital finance");
const MOBILE_MONEY=verifiedPhoto("Mobile phone and banknotes","photo-1723095816936-fcda04ba0ece",
 "https://unsplash.com/photos/a-cell-phone-sitting-on-top-of-a-pile-of-money-6kUjoyv0kCc","Digital finance");
// Domestic cats are a distinct species, never the same as "animals" or
// "wildlife". Both known photo IDs visibly depict cats, not deer/stags.
const CAT_PORTRAIT=verifiedPhoto("Domestic cat portrait","photo-1514888286974-6c03e2ca1dba",
 "https://unsplash.com/s/photos/cat","Cats");
const CAT_TABBY=verifiedPhoto("Orange tabby cat","photo-1573865526739-10659fec78a5",
 "https://unsplash.com/s/photos/cat","Cats");
const HOOPOE=verifiedPhoto("Common hoopoe on a tree branch","photo-1764752799367-734925f92790",
 "https://unsplash.com/photos/a-hoopoe-bird-perched-on-a-tree-branch-9Mz_3NyV6c8","Wildlife");
const HOOPOE_CLOSE=verifiedPhoto("Hoopoe with distinctive crest","photo-1775955210680-d8e21ca0a39c",
 "https://unsplash.com/photos/a-hoopoe-bird-with-a-distinctive-crest-sits-perched-LnOxS0yhAEA","Wildlife");
const SUNRISE=verifiedPhoto("Sunrise over clouds","photo-1777659026007-83a8be7983dd",
 "https://unsplash.com/photos/sunrise-over-a-sea-of-clouds-dCxURZnBOsc","Nature");

// Specific finance topics MUST outrank incidental "people", "community",
// "trust", "digital" and generic scenery. Their editorial fallback photos
// depict the named subject, even when image search is down or rate-limited.
const TOPICS:Topic[]=[
 {id:"egyptian-cat-heritage",query:HUDHUD_EGYPTIAN_CAT_ART_QUERY,
  caption:"Ancient Egyptian cats and Bastet artifacts",photos:[],
  pattern:/\b(?:ancient\s+Egypt|Egyptians?|Bastet|Bastis|pharaohs?|cat\s+mumm(?:y|ies))\b/i,
  imagePattern:/\b(?:Egypt|Egyptian|Bastet|Bastis|pharaonic)\b/i},
 // Concrete narration subjects override broad History/Faith categories.
 // Preserve the separately reviewed bird/hoopoe and cat/dog visual sets.
 ...HUDHUD_PUBLIC_PHOTO_TOPICS.filter(t=>t.id!=="birds").map(t=>({
  id:t.id,query:t.query,caption:t.id,photos:[],
  pattern:t.spoken,imagePattern:t.caption
 })),
 {id:"cats",query:"domestic cat pet feline kitten photography",
  caption:"Domestic cats",photos:[CAT_PORTRAIT,CAT_TABBY],
  pattern:/\b(?:cats?|kittens?|kitties|kitty|felines?|tabby|muezza)\b/i,
  imagePattern:/\b(?:cats?|kittens?|kitties|kitty|felines?|tabby)\b/i},
 {id:"dogs",query:"domestic dog puppy pet canine photography",
  caption:"Domestic dogs",photos:[8],
  pattern:/\b(?:dogs?|puppies|puppy|canines?|retrievers?|poodles?|huskies|husky)\b/i,
  imagePattern:/\b(?:dogs?|puppies|puppy|canines?|retrievers?|poodles?|huskies|husky)\b/i},
 {id:"finance_banking",query:"central bank federal reserve bank of england monetary policy",
  caption:"Central banks and monetary policy",photos:[BANK_BUILDING,MONEY_NOTE,MONEY_MIXED],
  pattern:/\b(?:central banks?|federal reserve|bank of england|central banking|monetary policy|interest rates?|quantitative easing|lending to banks|money supply)\b/i,
  imagePattern:/\b(?:central bank|federal reserve|bank of england|monetary policy|banking|bank|finance|currency)\b/i},
 {id:"finance_digital",query:"mobile banking digital money electronic payments bank accounts",
  caption:"Digital money and banking",photos:[MOBILE_BANKING,MOBILE_MONEY,MONEY_CALCULATOR],
  pattern:/\b(?:digital(?:ly)?|electronic(?:ally)?|bank accounts?|mobile banking|online banking|digital money|money transfers?|digital wallet|fintech|credit cards?|debit cards?|cashless|electronic payments?)\b/i,
  imagePattern:/\b(?:banking|bank|money|cash|currency|payment|financial|finance|fintech|digital wallet|transfer|credit card)\b/i,
  financeOnly:true},
 {id:"finance_value",query:"cash currency money banknotes exchange value economy",
  caption:"Money, value and exchange",photos:[MONEY_NOTE,MONEY_MIXED,MONEY_CALCULATOR],
  pattern:/\b(?:value of money|money (?:gets|has|comes from|is worth)|purchasing power|monetary value|goods and services|financial trust|trust in (?:the )?currenc(?:y|ies)|exchange(?:d)? for goods)\b/i,
  imagePattern:/\b(?:money|banknote|cash|dollar|euro|currency|coin|exchange|financial|finance)\b/i,
  financeOnly:true},
 {id:"finance",query:"cash banknotes money currency finance economy",
  caption:"Money and economics",photos:[MONEY_NOTE,MONEY_CALCULATOR,MONEY_MIXED],
  pattern:/\b(?:money|monies|cash|currenc(?:y|ies)|dollars?|euros?|banknotes?|coins?|financial|finance|econom(?:y|ies|ics|ic)|banking|bankers?|inflation|lending|wealth|investments?|deposits?)\b/i,
  imagePattern:/\b(?:money|banknote|cash|dollar|euro|currency|coin|bank|financial|finance|econom|inflation|investment)\b/i},
 {id:"birds",query:"hoopoe bird wildlife photo",caption:"Hoopoe and wildlife",
  photos:[HOOPOE,HOOPOE_CLOSE],pattern:/\b(?:hoopoe|hud\s?hud\s+bird|birds?|wings?|feathers?|flocks?|nesting)\b/i,
  imagePattern:HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.id==="birds")!.caption},
 {id:"sun",query:"sunrise sunlight sky nature photograph",caption:"Sunlight and sky",
  photos:[SUNRISE],pattern:/\b(?:sun|sunlight|sunrise|sunset|solar|sun[- ]worship|worshipped the sun)\b/i,
  imagePattern:/\b(?:sun|sunrise|sunset|sky|sunlight|solar)\b/i},
 {id:"sheba",query:"Marib archaeological ruins Yemen ancient Saba",caption:"Ancient Saba and its region",
  photos:[],pattern:/\b(?:sheba|saba|sab[aā’]|balqis|bilqis|marib|ma'rib|yemen|queen)\b/i,
  imagePattern:/\b(?:sheba|saba|marib|yemen|ruins|archaeolog)\b/i},
 {id:"history",query:"historic Middle Eastern architecture archaeology",caption:"Historical places",
  photos:[],pattern:/\b(?:sulayman|sulaiman|solomon|prophet|king|kingdom|ancient|history|century|temple|palace)\b/i,
  imagePattern:/\b(?:ruins|archaeolog|historic|ancient|architecture|museum)\b/i},
 {id:"revelation",query:"Quran manuscript Islamic calligraphy museum photograph",
  caption:"Qur'an and revelation",photos:[],
  pattern:/\b(?:qur['’]?an|quran|revelation|ayah|verse|surah|scripture|recitation)\b/i,
  imagePattern:/\b(?:quran|qur'an|qur’an|manuscript|calligraphy|scripture)\b/i},
 {id:"message",query:"antique letter manuscript writing parchment photograph",
  caption:"Letters and messages",photos:[],
  pattern:/\b(?:letter|wrote|writing|message|invitation|correspondence|delivered|sent a reply)\b/i,
  imagePattern:/\b(?:letter|manuscript|parchment|writing|document)\b/i},
 {id:"faith",query:"mosque Islamic architecture photograph",caption:"Faith and worship",
  photos:[5],pattern:/\b(?:allah|faith|prayer|mosque|salah|worship|islam|muslim|dua|sunnah|hadith)\b/i,
  imagePattern:/\b(?:mosque|masjid|islam|prayer|quran|worship)\b/i,weak:true},
 {id:"animals",query:"wild animals wildlife nature photograph",caption:"Animals",
  photos:[2,16],pattern:/\b(?:animals?|cats?|dogs?|wildlife|creatures?)\b/i,
  imagePattern:/\b(?:animals?|cats?|dogs?|wildlife)\b/i},
 {id:"technology",query:"technology electronics innovation photography",caption:"Technology",
  photos:[4,12],pattern:/\b(?:technology|computer|software|coding|powerapps|artificial intelligence|devices?|phones?|robots?)\b/i,
  imagePattern:/\b(?:technology|computer|software|electronics|devices|robot|digital)\b/i},
 {id:"car",query:"modern cars highway transportation photograph",caption:"Transportation",
  photos:[1,11],pattern:/\b(?:cars?|vehicles?|driving|highway|engine|automobile|toyota|supra|porsche|mustang|nissan|lamborghini|ferrari|bmw|mercedes|sedan|sports\s*car)\b/i,
  imagePattern:/\b(?:cars?|vehicles?|automobile|driving)\b/i},
 {id:"travel",query:"mountain journey landscape photography",caption:"Places and journeys",
  photos:[3,9],pattern:/\b(?:travel|journey|desert|mountains?|roads?|landscape|migration|sea|oceans?)\b/i,
  imagePattern:/\b(?:mountain|landscape|travel|road|journey|desert|ocean)\b/i},
 {id:"community",query:"city people community photography",caption:"Community and places",
  photos:[0],pattern:/\b(?:people|nation|community|cities|city|society|leaders?|country)\b/i,
  imagePattern:/\b(?:community|people|crowd|city|neighborhood)\b/i,weak:true}
];
const BY_ID=new Map(TOPICS.map(topic=>[topic.id,topic]));

/** Keep every narrated point in its own visual category. A photo about an
 * earlier bullet must not silently illustrate the next one. A missing
 * category match is preferable to an unrelated source. */
export function hudHudPhotoMatchesBeatCategory(title:string,topicId:string):boolean{
 if(topicId==="unmatched"||!topicId)return true;
 const topic=BY_ID.get(topicId);
 if(!topic)return true;
 // A source caption naming a precise vehicle make/model (e.g. Maserati,
 // Audi R8) is stronger evidence than a generic word like "car".
 if(topicId==="egyptian-cat-heritage")return hudHudEgyptianCatHeritageTitle(title);
 if(topicId==="car")return /\b(?:cars?|automobiles?|vehicles?|sedans?|coupes?|suvs?|trucks?|roadsters?|hatchbacks?|sports\s*car|maserati|ferrari|lamborghini|audi|bmw|mercedes|ford|mustang|porsche|tesla|toyota|honda|nissan|volkswagen|chevrolet|mazda|hyundai|kia|jaguar|bentley|rolls[- ]royce|mclaren|bugatti|aston\s*martin|pagani)\b/i.test(title);
 if(!topic.imagePattern.test(title))return false;
 if(topicId==="cats"&&/\b(?:dogs?|puppies?|moose|deer|stags?|elk|lions?|tigers?)\b/i.test(title))return false;
 if(topicId==="dogs"&&/\b(?:cats?|kittens?|moose|deer|stags?|elk|lions?|tigers?)\b/i.test(title))return false;
 return true;
}

const FINANCE_SIGNAL=/\b(?:money|monies|currenc(?:y|ies)|cash|dollars?|banknotes?|financial|finance|econom(?:y|ies|ics|ic)|central banks?|federal reserve|bank of england|banking|inflation|monetary policy|interest rates?|goods and services)\b/i;
const SCENE_OVERRIDES:Record<string,string>={verse:"revelation",hadith:"faith"};
const CAT_SIGNAL=/\b(?:cats?|kittens?|kitties|kitty|felines?|tabby|muezza)\b/i;
const DOG_SIGNAL=/\b(?:dogs?|puppies|puppy|canines?|retrievers?|poodles?|huskies|husky)\b/i;
function topicFor(scene:HudHudVisualScene,previous:Topic|null,financeContext:boolean,speciesContext:string|null,heritageContext:boolean):Topic|null{
 const override=SCENE_OVERRIDES[scene.kind];
 if(override)return BY_ID.get(override)!;
 const narration=scene.narration.slice(0,950);
 // Named verified landmarks outrank generic nearby concepts. Return
 // unmatched so the existing exact-landmark title check can select a real
 // Niagara Falls photo instead of a generic waterfall caption category.
 if(hudHudNamedSceneSubject(narration))return null;
 // Source-backed historical art outranks the current story's incidental
 // domestic-cat words. Modern tabby photos are not ancient evidence.
 if(heritageContext&&(/\b(?:cats?|felines?|Egyptians?|Egypt|Bastet|Bastis|Bubastis|pharaohs?|worship|rever|venerat|goddess|temple|mumm(?:y|ies|if))\b/i.test(narration)||
  previous?.id==="egyptian-cat-heritage"))
  return BY_ID.get("egyptian-cat-heritage")!;
 // "Prophet Muhammad and his cat" is about a cat, not "historical places".
 // The current species and the overall answer's species context override
 // weak generic "animal", "people", "Islam" and "history" keyword matches.
 const domestic=hudHudDomesticBeatFocus(narration);
 if(domestic)return BY_ID.get(domestic)!;
 // Reuse the precise first-mentioned PUBLIC visual subject resolver already
 // used by hudHudPhotoIsRelevant. A sentence about elephants then lions
 // must have the SAME category in both stage and source-caption gates.
 const publicFocus=hudHudPublicBeatFocus(narration);
 if(publicFocus)return BY_ID.get(publicFocus.id)||null;
 // Carry implicit cat/dog context ONLY after searching the current passage
 // for its own explicitly named subject (car, technology, prayer, etc.).
 // A concrete letter/message is more illustrative than a generic mention
 // of a queen or country in the same sentence.
 const messageTopic=BY_ID.get("message")!;
 if(messageTopic.pattern.test(narration)&&!FINANCE_SIGNAL.test(narration))return messageTopic;
 const direct=TOPICS.find(topic=>topic.pattern.test(narration)&&
  (!topic.financeOnly||financeContext||FINANCE_SIGNAL.test(narration)));
 if(direct&&!direct.weak)return direct;
 // A newly named mosque/prayer or community is a real category switch even
 // when an earlier bullet discussed a pet; do not let implicit species win.
 if(direct?.id==="faith"&&/\b(?:mosque|masjid|prayer|salah|worship)\b/i.test(narration))return direct;
 if(direct?.id==="community"&&/\b(?:community|neighborhood|crowds?|cities|city|towns?)\b/i.test(narration))return direct;
 if(speciesContext)return BY_ID.get(speciesContext)!;
 // Generic words such as "people" and "trust" must not jump from money
 // into unrelated crowd, selfie, nature, faith, or lifestyle photographs.
 if(financeContext){
  if(previous?.id.startsWith("finance"))return previous;
  return BY_ID.get("finance")!;
 }
 // The words "people" or "Allah" alone do not validate a group photo
 // or mosque illustration. Require an explicit visual subject.
 if(direct?.id==="community"&&/\b(?:community|neighborhood|crowds?|cities|city|towns?)\b/i.test(narration))return direct;
 if(direct?.id==="faith"&&/\b(?:mosque|masjid|prayer|salah|worship|islam|muslim)\b/i.test(narration))return direct;
 if(direct&&!direct.weak)return direct;
 if(previous)return previous;
 if(scene.kind==="passage"&&scene.fullText&&scene.range){
  const before=scene.fullText.slice(Math.max(0,scene.range.start-190),scene.range.start);
  const contextual=TOPICS.find(topic=>!topic.weak&&!topic.financeOnly&&topic.pattern.test(before));
  if(contextual)return contextual;
 }
 return null;
}
function photoFor(topic:Topic,position:number,previous?:string):GalleryPhoto|null{
 const choices=topic.photos.map(photo=>typeof photo==="number"?HOME_GALLERY_PHOTOS[photo]:photo)
  .filter((photo):photo is GalleryPhoto=>Boolean(photo&&safeGalleryUrl(photo.imageUrl)));
 if(!choices.length)return null;
 const first=(position*3+position%5)%choices.length;
 const rotated=choices.slice(first).concat(choices.slice(0,first));
 return rotated.find(photo=>photo.imageUrl!==previous)??rotated[0];
}
export function buildHudHudSceneVisuals(scenes:readonly HudHudVisualScene[]):HudHudSceneVisual[]{
 const visuals:HudHudSceneVisual[]=[];
 const complete=scenes.find(scene=>scene.kind==="passage"&&scene.fullText)?.fullText
  ||scenes.map(scene=>scene.narration).join(" ");
 const financeContext=FINANCE_SIGNAL.test(complete);
 const hasCats=CAT_SIGNAL.test(complete),hasDogs=DOG_SIGNAL.test(complete);
 const heritageContext=hudHudEgyptianCatHeritageContext("",complete);
 // When only one domestic species is discussed, keep that focus across
 // narration slides where the animal's name is implied but not repeated.
 const speciesContext=hasCats!==hasDogs?(hasCats?"cats":"dogs"):null;
 let previous:Topic|null=null;
 let previousUrl="";
 for(let index=0;index<scenes.length;index++){
  const topic=topicFor(scenes[index],previous,financeContext,speciesContext,heritageContext);
  if(topic)previous=topic;
  const photo=topic?photoFor(topic,index,previousUrl):null;
  if(photo)previousUrl=photo.imageUrl;
  visuals.push({topic:topic?.id||"unmatched",query:topic?.query||"",
   caption:topic?.caption||"",photo,illustrative:true});
 }
 return visuals;
}
const STOCK_OR_WATERMARK=/gettyimages|istockphoto|shutterstock|stock\.adobe|alamy|dreamstime|depositphotos|123rf|watermark|stock photo|stockphoto|vecteezy|freepik/i;

/** Exact topical title matches only. Reject unrelated stock images even if
 * their URL happens to include a matching keyword. A false positive harms
 * trust more than a missing photo; no broad scenery fallback is permitted. */
export function safeHudHudSceneImage(result:unknown,query:string):{imageUrl:string;source:string;title:string}|null{
 const topic=TOPICS.find(item=>item.query===query);
 if(!topic||!result||typeof result!=="object")return null;
 const image=result as Record<string,unknown>;
 const imageUrl=safeGalleryUrl(image.thumbnailUrl)||safeGalleryUrl(image.imageUrl);
 const pageUrl=safeGalleryUrl(image.pageUrl);
 if(!imageUrl||!pageUrl||typeof image.title!=="string"||typeof image.source!=="string")return null;
 const title=image.title.trim();
 if(title.length<4||STOCK_OR_WATERMARK.test(title+" "+image.source+" "+pageUrl+" "+imageUrl))return null;
 // Species validation must be exact. "Deer in the wild" never satisfies a
 // request for cats simply because the search category says "animals".
 // Reject even mixed-species titles for a single-pet presentation.
 const otherAnimals=/\b(?:moose|deer|stag|elk|reindeer|antelope|dog|puppy|wolf|horse|lion|tiger|bear|cow|sheep|goat)\b/i;
 if(topic.id==="cats"&&otherAnimals.test(title))return null;
 if(topic.id==="dogs"&&/\b(?:cat|kitten|moose|deer|stag|elk|horse|lion|tiger|bear)\b/i.test(title))return null;
 if(!topic.imagePattern.test(title))return null;
 return {imageUrl,source:image.source.slice(0,70),title:title.slice(0,120)};
}
