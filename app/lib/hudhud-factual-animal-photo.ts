import type {HudHudPublicPhotoMetadata} from "./hudhud-family-visual-safety.ts";

/**
 * A short, misunderstood voice phrase (for example "sleep") must not make a
 * discussion of domestic cats' lifespan display a nightmare illustration.
 * Anchor an objective single-species life-expectancy answer to the animal
 * actually being discussed, while leaving genuine cat-vs-dog/wildlife
 * comparisons to the existing narration-specific visual director.
 *
 * Never send the question or the full answer to an image search provider.
 * Only the fixed, public words "cats" or "dogs" leave this boundary.
 */
const CATS=/\b(?:cats?|kittens?|kitties|kitty|felines?|tabbies?|tabby)\b/i;
const DOGS=/\b(?:dogs?|puppies|puppy|canines?|retrievers?|poodles?|huskies|husky|greyhounds?|beagles?)\b/i;
const OTHER_ANIMALS=/\b(?:lions?|tigers?|leopards?|cheetahs?|jaguars?|wolves|wolf|horses?|elephants?|hyenas?|giraffes?|zebras?|bears?|penguins?|rabbits?|turtles?|sharks?|hamsters?|guinea\s+pigs?)\b/i;
const LIFE_FACT=/\b(?:lifespans?|life\s+expectanc(?:y|ies)|average\s+(?:age|lifespan|life)|how\s+long.{0,40}\blive\b|(?:live|lives)\s+(?:for|up\s+to)|years?\s+(?:old|of\s+age))\b/i;

export function hudHudFactualAnimalVisualSubject(question:string,answer:string):"cats"|"dogs"|null{
 const text=(question+" "+answer.slice(0,900)).replace(/\s+/g," ");
 if(!LIFE_FACT.test(text)||OTHER_ANIMALS.test(text))return null;
 const cats=CATS.test(text),dogs=DOGS.test(text);
 return cats&&!dogs?"cats":dogs&&!cats?"dogs":null;
}

// Low-information or artwork captions cannot prove a natural-history fact.
// This intentionally rejects the Pixabay *provider* for this narrow factual
// case: some tags classify fantasy pictures as photos. Genuine other topical
// searches still use Pixabay through the usual, pixel-moderated providers.
const ART_NOT_DOCUMENTARY=/\b(?:illustrat(?:ion|ed)|draw(?:ing|n)|painting|digital\s+art|ai[- ]generated|computer[- ]generated|fantasy|surreal|nightmare|horror|creepy|eerie|ghost|monster|sleep\s+paralysis|demon|cartoon|anime|render(?:ing|ed)?|fictional|person\s+in\s+(?:a\s+)?cat\s+mask)\b/i;
const PIXABAY=/(?:^|[\/.:])(?:cdn\.)?pixabay\.com\b/i;

export function hudHudFactualAnimalPhotoMatches(
 photo:HudHudPublicPhotoMetadata,question:string,answer:string
):boolean{
 const animal=hudHudFactualAnimalVisualSubject(question,answer);
 if(!animal)return true;
 if(typeof photo.title!=="string"||!photo.title.trim())return false;
 const source=[photo.title,photo.source,photo.pageUrl,photo.imageUrl,photo.thumbnailUrl]
  .filter((value):value is string=>typeof value==="string").join(" ");
 if(ART_NOT_DOCUMENTARY.test(source)||PIXABAY.test(source))return false;
 // A caption saying "sleep" or "average lifespan" is not a cat photo.
 const exact=animal==="cats"?CATS:DOGS;
 const different=animal==="cats"?DOGS:CATS;
 return exact.test(photo.title)&&!different.test(photo.title)&&
  !OTHER_ANIMALS.test(photo.title);
}
