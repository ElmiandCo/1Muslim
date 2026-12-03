/** Public, bounded media vocabulary. No raw user prose, private fields,
 * persons' identities, or scripture leave the app as an image-search query.
 * The source caption is evidence only of a claimed topic, not of unseen pixels.
 */
export type HudHudPublicPhotoTopic={id:string;query:string;spoken:RegExp;caption:RegExp};
export const HUDHUD_PUBLIC_PHOTO_TOPICS:readonly HudHudPublicPhotoTopic[]=[
 {id:"ants",query:"ants colony nature macro",spoken:/\bants?\b/i,caption:/\bants?\b/i},
 {id:"birds",query:"birds wildlife photography",spoken:/\bbirds?\b/i,caption:/\b(?:birds?|hoopoes?|eagles?|sparrows?|pigeons?|falcons?|owls?|parrots?|hawks?|peacocks?|swallows?|robins?|hummingbirds?|ducks?|geese|goose|swans?|ravens?|crows?|storks?|herons?)\b/i},
 {id:"dinosaurs",query:"dinosaur fossils museum",spoken:/\bdinosaurs?\b/i,caption:/\bdinosaurs?|fossils?\b/i},
 {id:"chickens",query:"chicken farm poultry",spoken:/\bchickens?\b/i,caption:/\bchickens?|poultry\b/i},
 {id:"lions",query:"lion wildlife safari",spoken:/\blions?\b/i,caption:/\blions?\b/i},
 {id:"elephants",query:"elephant wildlife",spoken:/\belephants?\b/i,caption:/\belephants?\b/i},
 {id:"hyenas",query:"hyena wildlife",spoken:/\bhyenas?\b/i,caption:/\bhyenas?\b/i},
 {id:"giraffes",query:"giraffe wildlife",spoken:/\bgiraffes?\b/i,caption:/\bgiraffes?\b/i},
 {id:"cheetahs",query:"cheetah wildlife",spoken:/\bcheetahs?\b/i,caption:/\bcheetahs?\b/i},
 {id:"tigers",query:"tiger wildlife",spoken:/\btigers?\b/i,caption:/\btigers?\b/i},
 {id:"camels",query:"camel desert wildlife",spoken:/\bcamels?\b/i,caption:/\bcamels?\b/i},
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
export function hudHudPublicBeatFocus(passage:string):HudHudPublicPhotoTopic|null{
 return hudHudPublicTopicsInAnswer(passage.slice(0,1250),1)[0]||null;
}

/** Domestic species take precedence over incidental wild-species contrasts.
 * Shared by the narrated source relevance gate and visual scene category. */
export function hudHudDomesticBeatFocus(passage:string):"cats"|"dogs"|null{
 if(/\b(?:cats?|kittens?|kitties|kitty|felines?|tabby|muezza)\b/i.test(passage))return "cats";
 if(/\b(?:dogs?|puppies|puppy|canines?|retrievers?|poodles?|huskies|husky)\b/i.test(passage))return "dogs";
 return null;
}

/** Bird species in narrated facts must not be illustrated by a different bird.
 * If no precise source photo is available, retain the honest blank stage.
 * Generic "birds" narration may still use any source-backed named bird.
 */
const NAMED_BIRD_SPECIES:readonly [RegExp,RegExp][]=[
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
