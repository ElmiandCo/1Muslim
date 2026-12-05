import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {subject,rank,relevance,director,pandas,publicTopics}=hudHudMediaTestModules();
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
 assert.match(layered,/onLoad=\{\(\)=>\{lastSettledPicture\.current=photo;setLoadedPhotoSrc\(photo\.src\)\}\}/);
 assert.match(layered,/useHudHudSinglePhotoDirector\(\{/);
});


test("Sea lions receive only source-described marine mammals, not African lions",()=>{
 const q="Tell me how sea lions sleep";
 assert.equal(subject.hudHudImageSubject(q,"Sea lions are marine mammals"),"sea lion");
 assert.equal(relevance.hudHudPresentationSubject(q),"sea-lion");
 assert.equal(relevance.hudHudSourceMatchesSubject("California sea lions resting on rocks",q),true);
 for(const title of ["African lion on safari","Mountain lion cougar in forest","Puma sportswear logo"]){
  assert.equal(relevance.hudHudSourceMatchesSubject(title,q),false,title);
  assert.equal(relevance.hudHudPhotoIsRelevant(title,q,"Sea lions rest together"),false,title);
 }
 assert.equal(relevance.hudHudPhotoIsRelevant("Sea lion hauled out on rocks",q,"Sea lions rest together"),true);
});
test("Mountain lion captions accept cougars, reject true lion and brand shoes",()=>{
 const q="Explain mountain lions";
 assert.equal(subject.hudHudImageSubject(q,"Mountain lions are pumas"),"mountain lion");
 assert.equal(relevance.hudHudPresentationSubject(q),"mountain-lion");
 for(const title of ["Mountain lion in forest","Cougar in wilderness","Puma wildlife photograph"]){
  assert.equal(relevance.hudHudSourceMatchesSubject(title,q),true,title);
 }
 for(const title of ["African lion in grassland","Sea lions swimming","Puma sportswear running shoes"]){
  assert.equal(relevance.hudHudSourceMatchesSubject(title,q),false,title);
 }
 assert.equal(relevance.hudHudSourceMatchesSubject("Mountain lion in forest","African lions"),false);
 assert.equal(relevance.hudHudSourceMatchesSubject("Sea lion on shore","Lions hunting in Africa"),false);
 assert.equal(relevance.hudHudSourceMatchesSubject("African lion pride","Lions hunting in Africa"),true);
});
test("compound species retain separate narration cues; true lions unchanged",()=>{
 const names=publicTopics.hudHudPublicTopicsInAnswer("Sea lions swim. Mountain lions stalk. African lions rest.").map(x=>x.id);
 assert.ok(names.includes("sea-lions"));
 assert.ok(names.includes("mountain-lions"));
 assert.ok(names.includes("lions"));
 assert.equal(publicTopics.hudHudPublicBeatFocus("Sea lions rest on rocks")?.id,"sea-lions");
 assert.equal(publicTopics.hudHudPublicBeatFocus("Mountain lions hide in forest")?.id,"mountain-lions");
 assert.equal(publicTopics.hudHudPublicBeatFocus("Lions hunt in savannah")?.id,"lions");
});
test("image search ranking rejects false compound-lion lookalikes",()=>{
 const pic=(title,slug)=>({title,imageUrl:"https://images.example.org/"+slug+".jpg",
  pageUrl:"https://example.org/"+slug,source:"example.org",width:1400,height:1000});
 const items=[pic("African lions wildlife safari","lion"),
  pic("Sea lions marine mammal on coast","sealions"),
  pic("Mountain lion cougar in forest","mountainlion"),
  pic("Puma brand sneakers","shoes")];
 const sea=rank.rankHudHudImageResults(items,"sea lion marine mammal");
 assert.ok(sea.length>0);assert.ok(sea.every(x=>/sea lions?/i.test(x.title)));
 const mountain=rank.rankHudHudImageResults(items,"mountain lion cougar");
 assert.ok(mountain.length>0);assert.ok(mountain.every(x=>/mountain lion|cougar/i.test(x.title)));
 const lion=rank.rankHudHudImageResults(items,"lion wildlife safari");
 assert.ok(lion.length>0);assert.ok(lion.every(x=>!/sea lion|mountain lion/i.test(x.title)));
});

test("Puma running footwear remains a brand query, not mountain-lion wildlife",()=>{
 assert.notEqual(relevance.hudHudPresentationSubject("Show Puma running shoes"),"mountain-lion");
 assert.equal(subject.hudHudImageSubject("Tell me about Puma running shoes",""),"Puma running shoes");
});
