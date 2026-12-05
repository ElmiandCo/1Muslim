import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudFactualAnimalVisualSubject,hudHudFactualAnimalPhotoMatches} from "../app/lib/hudhud-factual-animal-photo.ts";
import {hudHudFamilyPhotoMetadataAllowed} from "../app/lib/hudhud-family-visual-safety.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const pic=(title,source="Unsplash",pageUrl="https://unsplash.com/photos/ordinary-photo")=>({
 title,source,pageUrl,imageUrl:"https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba",
 thumbnailUrl:"https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=550"
});
const catAnswer="The average lifespan of a domestic cat is about 12 to 18 years. Healthy indoor cats often live longer.";
const q="What is the average lifespan of cats?";

test("pet lifespan photo subject is the animal, not 'sleep' or a generic duration",()=>{
 assert.equal(hudHudFactualAnimalVisualSubject(q,catAnswer),"cats");
 assert.equal(hudHudFactualAnimalVisualSubject("sleep",catAnswer),"cats");
 assert.equal(hudHudFactualAnimalVisualSubject("How long do cats live?","Cats often live for 12 years."),"cats");
 assert.equal(hudHudFactualAnimalVisualSubject("How long do dogs live?","A dog lives for many years."),"dogs");
 assert.equal(hudHudFactualAnimalVisualSubject("Tell me about sleep","Sleep supports memory and health."),null);
 assert.equal(hudHudFactualAnimalVisualSubject("Cat behavior","Cats purr and scratch furniture."),null);
 assert.equal(hudHudFactualAnimalVisualSubject("Compare the lifespan of cats and dogs","Both can live for years."),null);
 assert.equal(hudHudFactualAnimalVisualSubject("Cats versus tiger lifespan","Tigers are wild cats."),null);
});

test("a sleep-paralysis nightmare creature from Pixabay is never a cat-life-expectancy visual",()=>{
 const ugly=pic("Sleep paralysis nightmare apparition","pixabay.com","https://pixabay.com/illustrations/sleep-paralysis-nightmare/");
 assert.equal(hudHudFamilyPhotoMetadataAllowed(ugly),false);
 assert.equal(hudHudFactualAnimalPhotoMatches(ugly,q,catAnswer),false);
 const falselyCaptioned=pic("Domestic cat portrait","pixabay.com","https://pixabay.com/illustrations/fantasy-cat/");
 assert.equal(hudHudFactualAnimalPhotoMatches(falselyCaptioned,q,catAnswer),false);
 for(const caption of ["Sleep and wellbeing","Human lifespan average","A green person sleeping",
   "Domestic cat surreal digital art","Cat nightmare mask"]){
  assert.equal(hudHudFactualAnimalPhotoMatches(pic(caption),q,catAnswer),false,caption);
 }
});

test("legitimate natural-history images of the exact animal still work",()=>{
 assert.equal(hudHudFactualAnimalPhotoMatches(pic("Domestic cat resting on a sofa"),q,catAnswer),true);
 assert.equal(hudHudFactualAnimalPhotoMatches(pic("Cute kitten photographed indoors"),q,catAnswer),true);
 assert.equal(hudHudFactualAnimalPhotoMatches(pic("Greyhound dog running"),q,catAnswer),false);
 assert.equal(hudHudFactualAnimalPhotoMatches(pic("Domestic cat resting on a sofa"),
  "What is the lifespan of dogs?","Dogs live about 10-13 years."),false);
 // Other normal visual topics retain their existing source diversity.
 assert.equal(hudHudFactualAnimalPhotoMatches(pic("Volcano erupting"),
  "Show me volcanoes","Volcanoes erupt during tectonic activity."),true);
});

test("every image entrypoint uses the same anchored, family-safe fact-photo gate",()=>{
 const hook=read("app/search/useHudHudTopicImages.ts");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const presentation=read("app/components/HudHudLayeredPresentation.tsx");
 const metadata=read("app/lib/hudhud-family-visual-safety.ts");
 for(const file of [hook,home,presentation]){
  assert.match(file,/hudHudFactualAnimalPhotoMatches/);
  assert.match(file,/hudHudFactualAnimalVisualSubject/);
 }
 assert.match(hook,/HOME_GALLERY_PHOTOS\.find\(photo=>photo\.title==="Domestic cat"\)/);
 assert.match(hook,/\[\.\.\.factualAnimalFallback,\.\.\.curated,\.\.\.shared,\.\.\.searched\]/);
 assert.match(home,/const visualQuestion=factualAnimal\|\|question/);
 assert.match(presentation,/const visualQuestion=factualAnimal\|\|mediaPlan\.subject\|\|question/);
 assert.match(metadata,/sleep\[ -\]\?paralysis/);
 assert.match(metadata,/creepy/);
});
