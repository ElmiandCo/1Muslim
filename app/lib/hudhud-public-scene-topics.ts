/** Public, bounded media vocabulary. No raw user prose, private fields,
 * persons' identities, or scripture leave the app as an image-search query.
 * The source caption is evidence only of a claimed topic, not of unseen pixels.
 */
export type HudHudPublicPhotoTopic={id:string;query:string;spoken:RegExp;caption:RegExp};
// Shared caption aliases include breed-only source titles. A human
// shepherd or a shepherd's pie is not evidence of a dog.
export const HUDHUD_DOG_CAPTION=/\b(?:dogs?|pupp(?:y|ies)|canines?|beagles?|retrievers?|spaniels?|poodles?|husk(?:y|ies)|greyhounds?|dachshunds?|bulldogs?|terriers?|(?:german|australian|belgian|dutch|anatolian|swiss) shepherds?)\b/i;
export const HUDHUD_PUBLIC_PHOTO_TOPICS:readonly HudHudPublicPhotoTopic[]=[
 // Worship and Islamic-education subjects need their OWN sourced photo
 // vocabulary. Previously "Pillars of Islam" could be mistaken for a film
 // title, then every actual Shahada image would be discarded as unrelated.
 // Calligraphy is shown as calligraphy, not mislabeled as a documentary photo.
 // Public everyday activity facets: a travel explanation is not a car catalogue.
 {id:"family-road-trip",query:"family road trip minivan SUV luggage",
  spoken:/\b(?:family (?:road trips?|travel vehicles?|cars?|vacations? via car)|(?:road trips?|travel) (?:with (?:the )?family|by family car)|choosing (?:a |the )?(?:family car|family vehicle|minivan|SUV))\b/i,
  caption:/^(?!.*\b(?:sports?[\s-]*cars?|super[\s-]*cars?|race[\s-]*cars?|racing|coup[eé]s?|two[\s-]*seaters?|2[\s-]*seaters?)\b)(?=.*\b(?:family|road trip|luggage|camping)\b)(?=.*\b(?:cars?|vehicles?|minivans?|vans?|suvs?|road trip)\b).+$/i},
 {id:"halal-meals",query:"halal food meals picnic",
  spoken:/\b(?:halal (?:food|meals?|snacks?|restaurants?|dining|options)|halal eating)\b/i,
  caption:/^(?=.*\bhalal\b)(?=.*\b(?:food|meals?|snacks?|restaurants?|dining|picnic|cuisine|dishes?)\b).+$/i},
 {id:"family-learning",query:"family children educational activities books games",
  spoken:/\b(?:entertainment\s*(?:&|and)\s*learning|educational (?:activities|games|books|entertainment)|learning activities|children(?:'s|’s)? (?:books|educational games))\b/i,
  caption:/^(?=.*\b(?:family|children|kids|child|education|educational)\b)(?=.*\b(?:learning|education|educational|reading|books?|games?|puzzles?)\b).+$/i},
 {id:"family-bonding",query:"family bonding together outdoor picnic activities",
  spoken:/\b(?:family bonding|quality time (?:with|as) (?:the )?family|bonding (?:with|as) (?:the )?family|family togetherness)\b/i,
  caption:/^(?=.*\b(?:family|families|parents|children)\b)(?=.*\b(?:bonding|together|picnic|playing|walking|quality time)\b).+$/i},
 {id:"shahada",query:"Shahada Islamic calligraphy",
  spoken:/\b(?:shahad(?:a|ah)|testimony\s+of\s+faith|declaration\s+of\s+faith)\b/i,
  caption:/\b(?:shahad(?:a|ah)|kalim(?:a|ah)|testimony\s+of\s+faith|declaration\s+of\s+faith)\b/i},
 {id:"salah-prayer",query:"Muslim salah prayer mosque",
  spoken:/\b(?:planning\s+(?:salah|salat|prayers?)|salah|salat|five\s+daily\s+prayers?)\b/i,
  caption:/\b(?:salah|salat|muslim\s+prayer|muslims\s+praying|congregational\s+prayer|prayer\s+in\s+(?:a\s+)?mosque|prayer\s+mat)\b/i},
 {id:"zakat",query:"Zakat Islamic charitable giving",
  spoken:/\b(?:zakat|zakah|zakaat)\b/i,
  caption:/\b(?:zakat|zakah|zakaat|islamic\s+(?:charity|alms|giving))\b/i},
 {id:"sawm-ramadan",query:"Ramadan Muslim fasting iftar",
  spoken:/\b(?:sawm|saum|fasting\s+(?:in\s+)?ramadan|ramadan\s+fast)\b/i,
  caption:/\b(?:ramadan|ramadhan|iftar|sawm|saum|muslim\s+fasting)\b/i},
 {id:"hajj-kaaba",query:"Hajj pilgrims Kaaba Mecca",
  spoken:/\b(?:hajj|pilgrimage\s+to\s+(?:mecca|makkah))\b/i,
  caption:/\b(?:hajj|kaaba|ka'bah|pilgrims?\s+(?:at|in)\s+(?:mecca|makkah)|masjid\s+al.?haram)\b/i},
 // Iconic examples for a narrated place list. These are illustrations of
 // the named public region, NOT a claim that all of that region looks alike.
 // An exact source caption is mandatory: a California roll is not Hollywood.
 {id:"new-york-landmark",query:"Statue of Liberty New York",
  spoken:/\bNew York(?: City)?\b(?!\s+(?:Giants|Jets|Knicks|Yankees|Mets|Times|Rangers|Stock Exchange))\b/i,
  caption:/\bStatue of Liberty\b/i},
 {id:"california-landmark",query:"Hollywood Sign California",
  spoken:/\bCalifornia\b(?!\s+(?:rolls?|dream|king|republic))\b/i,
  caption:/\bHollywood\s+Sign\b/i},
 {id:"texas-map",query:"Texas state map",
  spoken:/\bTexas\b(?!\s+(?:Instruments|Hold['’]?em|Rangers|Tech|Longhorns))\b/i,
  caption:/\b(?:Texas\b.{0,40}\b(?:map|outline|state\s+shape)|(?:map|outline)\b.{0,40}\bTexas)\b/i},
 {id:"ants",query:"ants colony nature macro",spoken:/\bants?\b/i,caption:/\bants?\b/i},
 {id:"blue-jays",query:"blue jay bird wildlife",spoken:/\bblue[\s-]+jays?\b/i,caption:/\bblue[\s-]+jays?\b/i},
 {id:"birds",query:"birds wildlife photography",spoken:/\bbirds?\b/i,caption:/\b(?:birds?|hoopoes?|eagles?|sparrows?|pigeons?|falcons?|owls?|parrots?|hawks?|peacocks?|swallows?|robins?|hummingbirds?|ducks?|geese|goose|swans?|ravens?|crows?|storks?|herons?)\b/i},
 {id:"dinosaurs",query:"dinosaur fossils museum",spoken:/\bdinosaurs?\b/i,caption:/\bdinosaurs?|fossils?\b/i},
 {id:"chickens",query:"chicken farm poultry",spoken:/\bchickens?\b/i,caption:/\bchickens?|poultry\b/i},
 {id:"greyhounds",query:"greyhound dog running",spoken:/\bgreyhounds?\b/i,caption:/\bgreyhounds?\b/i},
 {id:"squirrels",query:"squirrel animal",spoken:/\bsquirrels?\b/i,caption:/\bsquirrels?\b(?! (?:monkey|fish))/i},
 {id:"pelicans",query:"pelican bird",spoken:/\bpelicans?\b/i,caption:/\bpelicans?\b/i},
 {id:"dogs",query:"dog running animal",spoken:/\b(?:dogs?|pupp(?:y|ies)|canines?|retrievers?|poodles?|huskies|husky|beagles?)\b/i,
  caption:HUDHUD_DOG_CAPTION},
 {id:"cats",query:"domestic cat animal",spoken:/\b(?:cats?|kittens?|kitties|kitty|tabbies|tabby)\b/i,
  caption:/\b(?:cats?|kittens?|kitties|kitty|tabbies|tabby)\b/i},
 {id:"lions",query:"lion wildlife safari",spoken:/\blions?\b/i,caption:/\blions?\b/i},
 {id:"leopards",query:"leopard wildlife safari",spoken:/\bleopards?\b/i,caption:/\bleopards?\b/i},
 {id:"jaguars",query:"jaguar wildlife nature",spoken:/\bjaguars?\b/i,caption:/\bjaguars?\b/i},
 {id:"zebras",query:"zebra wildlife safari",spoken:/\bzebras?\b/i,caption:/\bzebras?\b/i},
 {id:"bears",query:"bear wildlife forest",spoken:/\bbears?\b/i,caption:/\bbears?\b/i},
 {id:"deer",query:"deer wildlife forest",spoken:/\bdeer\b/i,caption:/\bdeer\b/i},
 {id:"elephants",query:"elephant wildlife",spoken:/\belephants?\b/i,caption:/\belephants?\b/i},
 {id:"hyenas",query:"hyena wildlife",spoken:/\bhyenas?\b/i,caption:/\bhyenas?\b/i},
 {id:"giraffes",query:"giraffe wildlife",spoken:/\bgiraffes?\b/i,caption:/\bgiraffes?\b/i},
 {id:"cheetahs",query:"cheetah wildlife",spoken:/\bcheetahs?\b/i,caption:/\bcheetahs?\b/i},
 {id:"tigers",query:"tiger wildlife",spoken:/\btigers?\b/i,caption:/\btigers?\b/i},
 {id:"camels",query:"camel desert wildlife",spoken:/\bcamels?\b/i,caption:/\bcamels?\b/i},
 {id:"horses",query:"horse animal wildlife",spoken:/\bhorses?\b/i,caption:/\bhorses?\b/i},
 {id:"wolves",query:"wolf nature wildlife",spoken:/\b(?:wolf|wolves)\b/i,caption:/\b(?:wolf|wolves)\b/i},
 {id:"penguins",query:"penguin wildlife",spoken:/\bpenguins?\b/i,caption:/\bpenguins?\b/i},
 {id:"whales",query:"whale ocean wildlife",spoken:/\bwhales?\b/i,caption:/\bwhales?\b/i},
 {id:"dolphins",query:"dolphin ocean wildlife",spoken:/\bdolphins?\b/i,caption:/\bdolphins?\b/i},
 {id:"bees",query:"bee flower pollination nature",spoken:/\bbees?\b/i,caption:/\bbees?\b/i},
 {id:"butterflies",query:"butterfly nature photograph",spoken:/\bbutterfl(?:y|ies)\b/i,caption:/\bbutterfl(?:y|ies)\b/i},
 {id:"volcanoes",query:"volcano eruption nature",spoken:/\bvolcano(?:es)?\b/i,caption:/\bvolcano(?:es)?\b/i},
 {id:"waterfalls",query:"waterfall nature landscape",spoken:/\bwaterfalls?\b/i,caption:/\bwaterfalls?\b/i},
 {id:"forests",query:"forest trees nature landscape",spoken:/\bforests?\b/i,caption:/\bforests?\b/i},
 {id:"rainforests",query:"rainforest tropical nature",spoken:/\brainforests?\b/i,caption:/\brainforests?\b/i},
 {id:"oceans",query:"ocean marine nature",spoken:/\boceans?\b/i,caption:/\boceans?\b/i},
 {id:"mountains",query:"mountain nature landscape",spoken:/\bmountains?\b/i,caption:/\bmountains?\b/i},
 {id:"deserts",query:"desert dunes landscape",spoken:/\bdeserts?\b/i,caption:/\bdeserts?\b/i},
 {id:"glaciers",query:"glacier ice nature",spoken:/\bglaciers?\b/i,caption:/\bglaciers?\b/i},
 {id:"Mars",query:"Mars planet NASA",spoken:/\bMars\b/,caption:/\bMars\b/},
 {id:"Saturn",query:"Saturn planet NASA",spoken:/\bSaturn\b/,caption:/\bSaturn\b/},
 {id:"robots",query:"robot robotics technology",spoken:/\brobots?\b/i,caption:/\brobots?|robotics\b/i},
 {id:"solar-panels",query:"solar panels renewable energy",spoken:/\bsolar\s+panels?\b/i,caption:/\bsolar\s+panels?\b/i}
];

/** Return fixed public image intents sorted by their first mention. */
export function hudHudPublicTopicsInAnswer(answer:string,limit=12):HudHudPublicPhotoTopic[]{
 const text=answer.slice(0,7000);
 if(!text.trim()||limit<1)return [];
 return HUDHUD_PUBLIC_PHOTO_TOPICS.map(topic=>({topic,at:text.search(topic.spoken)}))
  .filter(hit=>hit.at>=0).sort((a,b)=>a.at-b.at)
  .slice(0,Math.min(limit,12)).map(hit=>hit.topic);
}
/** The current exact narration beat (not the original whole question). */
const ANIMAL_SCENE_IDS=new Set([
 "ants","blue-jays","squirrels","pelicans","birds","dinosaurs","chickens","greyhounds","dogs","cats","lions","leopards","jaguars",
 "zebras","bears","deer","elephants","hyenas","giraffes","horses","cheetahs",
 "tigers","camels","wolves","penguins","whales","dolphins","bees",
 "butterflies"
]);
const HABITAT_SCENE_IDS=new Set([
 "forests","rainforests","oceans","mountains","deserts","glaciers"
]);
export function hudHudPublicBeatFocus(passage:string):HudHudPublicPhotoTopic|null{
 const topics=hudHudPublicTopicsInAnswer(passage.slice(0,1250),12);
 const first=topics[0];
 if(!first)return null;
 // Match the same first-line heading formats as the keyword timeline and
 // caption gate. A dash or plain bullet label must not lose ownership to
 // incidental nouns in its body. Mixed-topic and unmarked prose stay open.
 const line=passage.split(/\r?\n/,1)[0];
 const dash=line.match(/^[ \t]*(?:#{1,4}[ \t]+)?(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?\*\*([^:\r\n]{3,75}?)\*\*[ \t]+(?:—|–|-)[ \t]+([^\r\n]*)$/)||
  line.match(/^[ \t]*(?:#{1,4}[ \t]+(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?|(?:\d{1,2}[.)]|[-•])[ \t]+)([^:\r\n*]{3,75}?)[ \t]+(?:—|–|-)[ \t]+([^\r\n]*)$/);
 const inline=line.match(/^[ \t]*(?:#{1,4}[ \t]+)?(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?(?:\*\*)?([^:\r\n]{3,75}?)(?:\*\*)?:[^\r\n]*$/);
 const standalone=line.match(/^[ \t]*(?:#{1,4}[ \t]+(.{3,75})|(?:(?:\d{1,2}[.)]|[-•])[ \t]+)?\*\*(.{3,75})\*\*)[ \t]*$/);
 const plain=line.match(/^[ \t]*(?:\d{1,2}[.)]|[-•])[ \t]+([^.!?:\r\n]{3,75})[ \t]*$/)?.[1]?.trim();
 const exactLabel=(label:string)=>hudHudPublicTopicsInAnswer(label).some(topic=>
  label.match(topic.spoken)?.[0].toLowerCase()===label.toLowerCase());
 const heading=(dash?.[1]||inline?.[1]||standalone?.[1]||standalone?.[2]||
  (plain&&exactLabel(plain)?plain:"")).replace(/\*/g,"").trim();
 const marked=Boolean(dash||standalone||/^[ \t]*(?:#{1,4}[ \t]+|(?:\d{1,2}[.)]|[-•])[ \t]+|\*\*)/.test(line)||
  inline&&exactLabel(heading));
 if(marked&&heading&&heading.split(/\s+/).length<=8){
  const headingTopics=hudHudPublicTopicsInAnswer(heading,12);
  if(headingTopics.length===1&&!/\b(?:and|or|versus|vs)\b|&/i.test(heading.replace(headingTopics[0].spoken,"")))
   return headingTopics[0];
 }
 // A habitat is useful context, but an explicitly discussed animal is more
 // specific: "Leopards live in forests" and "Mountain lions..." must not
 // degrade to unrelated generic trees or mountains. Volcanoes remain an
 // independent subject. All consumers use this identical resolution.
 return HABITAT_SCENE_IDS.has(first.id)?
  (topics.find(topic=>ANIMAL_SCENE_IDS.has(topic.id))||first):first;
}

/** Domestic species take precedence over incidental wild-species contrasts.
 * Shared by the narrated source relevance gate and visual scene category. */
export function hudHudDomesticBeatFocus(passage:string):"cats"|"dogs"|null{
 const cat=/\b(?:cats?|kittens?|kitties|kitty|felines?|tabby|muezza)\b/i.exec(passage);
 const dog=/\b(?:dogs?|puppies|puppy|canines?|retrievers?|poodles?|huskies|husky|greyhounds?|beagles?)\b/i.exec(passage);
 if(!cat)return dog?"dogs":null;
 if(!dog)return "cats";
 // The first mentioned species owns the beat, not a later comparison.
 return (cat.index??0)<(dog.index??0)?"cats":"dogs";
}

/** Bird species in narrated facts must not be illustrated by a different bird.
 * If no precise source photo is available, retain the honest blank stage.
 * Generic "birds" narration may still use any source-backed named bird.
 */
const NAMED_BIRD_SPECIES:readonly [RegExp,RegExp][]=[
 [/\bblue[\s-]+jays?\b/i,/\bblue[\s-]+jays?\b/i],
 [/\bhoopoes?\b/i,/\bhoopoes?\b/i],
 [/\beagles?\b/i,/\beagles?\b/i],
 [/\bsparrows?\b/i,/\bsparrows?\b/i],
 [/\bpigeons?\b/i,/\bpigeons?\b/i],
 [/\bfalcons?\b/i,/\bfalcons?\b/i],
 [/\bowls?\b/i,/\bowls?\b/i],
 [/\bparrots?\b/i,/\bparrots?\b/i],
 [/\bhawks?\b/i,/\bhawks?\b/i],
 [/\bpeacocks?\b/i,/\bpeacocks?\b/i],
 [/\bswallows?\b/i,/\bswallows?\b/i],
 [/\brobins?\b/i,/\brobins?\b/i],
 [/\bhummingbirds?\b/i,/\bhummingbirds?\b/i],
 [/\bducks?\b/i,/\bducks?\b/i],
 [/\b(?:goose|geese)\b/i,/\b(?:goose|geese)\b/i],
 [/\bswans?\b/i,/\bswans?\b/i],
 [/\bravens?\b/i,/\bravens?\b/i],
 [/\bcrows?\b/i,/\bcrows?\b/i],
 [/\bstorks?\b/i,/\bstorks?\b/i],
 [/\bherons?\b/i,/\bherons?\b/i]
];
export function hudHudNamedBirdCaption(passage:string):RegExp|null{
 const candidates=NAMED_BIRD_SPECIES.map(([spoken,caption])=>({
  at:passage.search(spoken),caption
 })).filter(entry=>entry.at>=0).sort((a,b)=>a.at-b.at);
 return candidates[0]?.caption||null;
}
