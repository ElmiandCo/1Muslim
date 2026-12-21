import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
import {hudHudCellScienceMode,hudHudCellScienceQuery,hudHudCellScienceCaptionMatches} from "../app/lib/hudhud-cell-science-media.ts";
const {subject,rank,relevance,director,pandas}=hudHudMediaTestModules();
const {hudHudPandasSense,hudHudPandasImageSubject,hudHudPandasSourceMatches}=pandas;
const question="explain pandas to me with images";
const pythonAnswer="Certainly! Since you asked for an explanation of pandas (the Python data analysis library) with images, here is a simple overview.";
const animalAnswer="Giant pandas are black-and-white bears that eat bamboo in their natural habitat.";

test("Screenshot regression: Python explanation never displays a giant panda photograph",()=>{
 assert.equal(hudHudPandasSense(question,pythonAnswer),"software");
 assert.equal(hudHudPandasImageSubject("software"),"Python pandas DataFrame");
 assert.equal(subject.hudHudImageSubject(question,pythonAnswer),"Python pandas DataFrame");
 assert.equal(director.planHudHudMedia(question,pythonAnswer).subject,"Python pandas DataFrame");
 assert.ok(director.planHudHudMedia(question,pythonAnswer).photoTarget>0);
 assert.equal(hudHudPandasSourceMatches("Close-up portrait of giant panda bear", "Python pandas DataFrame"),false);
 assert.equal(relevance.hudHudPhotoIsRelevant("Giant panda licking bamboo", "Python pandas DataFrame",pythonAnswer),false);
 assert.equal(relevance.hudHudSourceMatchesSubject("Giant panda at zoo","Python pandas DataFrame"),false);
 assert.equal(relevance.hudHudSourceMatchesSubject("Screenshot of a Pandas DataFrame","Python pandas DataFrame"),true);
});
test("Animal explanation selects real pandas, not screenshots of a Python dataframe",()=>{
 assert.equal(hudHudPandasSense(question,animalAnswer),"animal");
 assert.equal(subject.hudHudImageSubject(question,animalAnswer),"giant panda");
 assert.equal(relevance.hudHudPhotoIsRelevant("Giant panda eating bamboo","giant panda",animalAnswer),true);
 assert.equal(relevance.hudHudSourceMatchesSubject("Python pandas table data analysis","giant panda"),false);
 assert.equal(relevance.hudHudSourceMatchesSubject("Giant panda bear at national zoo","giant panda"),true);
});
test("Clear user meaning takes priority; conflicting answer gets no misleading media",()=>{
 assert.equal(hudHudPandasSense("Explain pandas Python library",animalAnswer),"software");
 assert.equal(hudHudPandasSense("Show me giant panda bears",pythonAnswer),"animal");
 assert.equal(hudHudPandasSense("Explain pandas", ""),"unknown");
 assert.equal(subject.hudHudImageSubject("Explain pandas with images",""),null);
 assert.equal(hudHudPandasSense("pandas with animals and Python coding",""),"conflict");
 assert.equal(relevance.hudHudSourceMatchesSubject("Giant panda bear","pandas"),false);
});
test("Source ranking checks semantic intent, not merely matching pandas text",()=>{
 const pic=(title,slug)=>({title,imageUrl:"https://images.example.org/"+slug+".jpg",
  pageUrl:"https://example.org/"+slug,source:"example.org",width:1200,height:900});
 const options=[
  pic("Giant pandas in bamboo forest","panda"),
  pic("Screenshot of a Python pandas DataFrame","dataframe"),
  pic("Pandas dataframe table from CSV","table"),
  pic("Giant panda conservation photo","bear"),
 ];
 const software=rank.rankHudHudImageResults(options,"Python pandas DataFrame");
 assert.deepEqual(software.map(item=>item.title),[
  "Screenshot of a Python pandas DataFrame","Pandas dataframe table from CSV"
 ]);
 const animal=rank.rankHudHudImageResults(options,"giant panda");
 assert.ok(animal.length>0);
 assert.ok(animal.every(item=>!/DataFrame|Screenshot|CSV/.test(item.title)));
});
test("Pandas code and source metadata fail closed for cross-category visuals",()=>{
 assert.equal(hudHudPandasSourceMatches("Panda on Python library logo","Python pandas DataFrame"),true);
 assert.equal(hudHudPandasSourceMatches("Python pandas with giant panda photo","Python pandas DataFrame"),false);
 assert.equal(hudHudPandasSourceMatches("Pandas DataFrame API screenshot","giant panda"),false);
 assert.equal(hudHudPandasSourceMatches("Pandas with bamboo","giant panda"),true);
 assert.equal(hudHudPandasSourceMatches("Pandas with bamboo","Python pandas DataFrame"),false);
 assert.equal(hudHudPandasSourceMatches("Giant pandas in wild","pandas"),false);
});
test("Unrelated subjects and existing privacy guard remain intact",()=>{
 assert.equal(hudHudPandasSense("Tell me about Adidas sports shoes","Adidas track shoes"),null);
 assert.equal(subject.hudHudImageSubject("Tell me about Adidas sports shoes","Track spikes"),"Adidas sports shoes");
 assert.equal(subject.hudHudImageSubject("Show me cheetahs","Cheetah"),"cheetah");
 assert.equal(subject.hudHudImageSubject("Tell me about my private pandas files",pythonAnswer),null);
 assert.equal(subject.hudHudImageSubject("What is my address?",pythonAnswer),null);
 assert.equal(hudHudPandasSourceMatches("Cheetah photo","Show me cats"),null);
});
test("Voice/photo display preserves the same source-backed pipeline",()=>{
 const layered=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.match(layered,/const mediaPlan=useMemo\(\(\)=>planHudHudMedia\(privateConversation\?"private":question/);
 assert.match(layered,/privateConversation\?"":line\.content/);
 assert.match(layered,/const searchedPhotos=useHudHudTopicImages\(privateConversation\?"private":question/);
 assert.match(layered,/hudHudPhotoIsRelevant\(photo.title,visualQuestion,line.content\)/);
 // Decode readiness is leased to the current presentation scene, never just the URL.
 assert.match(layered,/if\(img\.decode\)await img\.decode\(\);\s*if\(!live\)return;\s*if\(!img\.naturalWidth\|\|!img\.naturalHeight\)\{imageLoadFailed\(photo\.src\);return\}\s*lastSettledPicture\.current=photo;setLoadedPicture\(\{key:pictureKey,src:photo\.src\}\)/);
 assert.match(layered,/const loadedPhotoSrc=loadedPicture\?\.key===pictureKey\?loadedPicture\.src:""/);
 assert.match(layered,/return\(\)=>\{live=false;img\.onload=null;img\.onerror=null\}/);
 assert.match(layered,/const previousPicture=previousPictureState\?\.key===pictureKey&&\s*matchesContext\(previousPictureState\.photo\.title\|\|"",exactBeat\)&&\s*!blockedPhotos\.has\(previousPictureState\.photo\.src\)/);
 assert.doesNotMatch(layered,/onLoad=\{\(\)=>\{lastSettledPicture\.current=photo/);
 assert.match(layered,/useHudHudSinglePhotoDirector\(\{/);
});


test("First reproducing cell is early-life science, NOT a soldier / prison / phone image",()=>{
 const q="Show me how the first cell reproducing worked";
 const canonical="protocell early life reproduction scientific illustration";
 assert.equal(hudHudCellScienceMode(q),"early-life");
 assert.equal(hudHudCellScienceQuery(q),canonical);
 assert.equal(subject.hudHudImageSubject(q,""),canonical);
 assert.equal(director.planHudHudMedia(q,"First cells may have used simple membranes.").subject,canonical);
 const good=["Protocell lipid vesicle scientific diagram","Origin of life early cells illustration",
   "Abiogenesis origin of life membrane model"];
 const bad=["Soldiers in military cells marching", "Civil war first cell soldier formation",
   "Cell phones from history", "Prison cells in old castle", "Solar cell reproduction study",
   "Actual photograph of the first cell"];
 for(const title of good){
  assert.equal(hudHudCellScienceCaptionMatches(title,q),true,title);
  assert.equal(relevance.hudHudPhotoIsRelevant(title,q,"Early cells were primitive."),true,title);
 }
 for(const title of bad){
  assert.equal(hudHudCellScienceCaptionMatches(title,q),false,title);
  assert.equal(relevance.hudHudPhotoIsRelevant(title,q,"Early cells were primitive."),false,title);
 }
});
test("Mitosis and bacterial binary fission keep their correct distinct diagram categories",()=>{
 assert.equal(hudHudCellScienceQuery("How do cells reproduce?"),"cell division mitosis microscope diagram");
 assert.equal(hudHudCellScienceQuery("Show me bacterial cell division"),"bacterial cell binary fission scientific diagram");
 assert.equal(hudHudCellScienceCaptionMatches("Cell division mitosis stained micrograph","How do cells reproduce?"),true);
 assert.equal(hudHudCellScienceCaptionMatches("Battery power cell schematic","How do cells reproduce?"),false);
 assert.equal(hudHudCellScienceCaptionMatches("Bacterial binary fission microscopy","Show me bacterial cell division"),true);
 assert.equal(hudHudCellScienceCaptionMatches("Military division of soldiers","Show me bacterial cell division"),false);
 assert.equal(hudHudCellScienceQuery("How can I check my medical cell results?"),null);
});
test("Image provider ranker rejects irrelevant first-cell photos even with word overlap",()=>{
 const pic=(title,slug)=>({title,imageUrl:"https://images.example.org/"+slug+".jpg",
  pageUrl:"https://example.org/"+slug,source:"example.org",width:1400,height:1000});
 const results=[
  pic("Soldiers in a first cell division exercise","soldier"),
  pic("Protocell lipid vesicle scientific diagram","protocell"),
  pic("Cell phone evolution illustration","phone"),
  pic("Early cells origin of life model","early-life"),
  pic("Soldiers in battle formation","military")
 ];
 const ranked=rank.rankHudHudImageResults(results,hudHudCellScienceQuery("first cell reproducing"));
 assert.deepEqual(ranked.map(x=>x.title),[
  "Protocell lipid vesicle scientific diagram","Early cells origin of life model"
 ]);
});
test("Canonical biology provider query reuses the same quota cache and returns real source labels",()=>{
 const route=readFileSync(new URL("../app/api/web-search/images/route.ts",import.meta.url),"utf8");
 assert.match(route,/const mediaQuery=hudHudCellScienceQuery\(query\)\|\|query/);
 assert.match(route,/cachedSearchImages\(mediaQuery\)/);
 assert.match(route,/searchImages\(mediaQuery\)/);
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 assert.match(hook,/const inflight=new Map/);
 assert.match(hook,/if\(running&&!running\.controller\.signal\.aborted\)return subscribe\(running,signal\)/);
 assert.match(hook,/const cached=cache.get\(key\)/);
});


test("one explicit image command keeps ONE stable source plan as the answer arrives",()=>{
 const samples=[
  ["Show me Iron Man","Iron Man is a Marvel character. Thor and Hulk join the Avengers."],
  ["Show me a red Lamborghini","Lamborghini Urus is an SUV. Ford Mustang is another car."],
  ["Show me how the first cell reproducing worked",
   "An early protocell may have used membranes. Modern cells divide by mitosis."]
 ];
 for(const [q,answer] of samples){
  const before=director.planHudHudMedia(q,"");
  const after=director.planHudHudMedia(q,answer);
  assert.ok(before.subject,q);
  assert.deepEqual(after.topics,before.topics,q);
  assert.equal(after.topics.length,1,q);
  assert.equal(before.photoTarget,18,q);
  assert.equal(after.photoTarget,before.photoTarget,q);
 }
 const comparison=director.planHudHudMedia("Compare lions and tigers",
   "Lions live in prides. Tigers usually hunt alone.");
 assert.ok(comparison.topics.length>=2);
});
test("same public science query is used before and after AI narration completes",()=>{
 const q="Show me how the first cell reproducing worked";
 const before=director.planHudHudMedia(q,"");
 const after=director.planHudHudMedia(q,"Scientists model protocell membranes.");
 assert.equal(before.subject,"protocell early life reproduction scientific illustration");
 assert.deepEqual(after.topics,before.topics);
 const server=readFileSync(new URL("../app/api/web-search/images/route.ts",import.meta.url),"utf8");
 assert.match(server,/const mediaQuery=hudHudCellScienceQuery\(query\)\|\|query/);
});

 test("blue wedding flower speech keeps the same subject through planner, provider ranking and scene relevance",()=>{
 const q="deal with blue flowers and weddings most popular", answer="Blue wedding flowers can include hydrangeas, bridal bouquets and floral centerpieces.";
 assert.deepEqual(director.planHudHudMedia(q,answer).topics,["blue wedding flowers","blue bridal bouquet","blue wedding floral centerpieces"]);
 assert.equal(subject.hudHudImageSubject(q,answer),"blue wedding flowers");
 const image=(id,title)=>({title,source:"example.org",imageUrl:"https://example.org/"+id+".jpg",pageUrl:"https://example.org/"+id,width:1000,height:800});
 const choices=[image("1","Blue hydrangeas in a bridal bouquet"),image("2","Red wedding bouquets"),image("3","Blue flowers in a garden"),image("4","Blue floral centerpieces at a wedding")];
 assert.deepEqual(rank.rankHudHudImageResults(choices,"blue wedding flowers").map(x=>x.imageUrl),[choices[0].imageUrl,choices[3].imageUrl]);
 assert.equal(relevance.hudHudPhotoIsRelevant(choices[0].title,q,answer),true);
 assert.equal(relevance.hudHudPhotoIsRelevant(choices[1].title,q,answer),false);
 assert.equal(relevance.hudHudPhotoIsRelevant(choices[2].title,q,answer),false);
 });
