import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {planHudHudCinematicPassages,hudHudCinematicRecapImages} from "../app/lib/hudhud-cinematic-acts.ts";
import {planHudHudSpokenPassages,buildHudHudStoryboard} from "../app/lib/hudhud-storyboard.ts";
const photo=(name,id)=>({title:name,imageUrl:"https://upload.wikimedia.org/wikipedia/commons/"+id+".jpg",
 thumbnailUrl:"https://upload.wikimedia.org/wikipedia/commons/thumb/"+id+".jpg",
 pageUrl:"https://commons.wikimedia.org/wiki/File:"+id+".jpg",source:"Wikimedia Commons"});
const quote="Ancient Egyptians honored domestic cats, and Bastet was a deity represented with feline symbolism. ";
const long=[quote.repeat(2),quote.repeat(2),quote.repeat(2),quote.repeat(2),quote.repeat(2)].join(" ");

test("three-part information narrative makes real intro, detail, conclusion without extra filler",()=>{
 const text=["Egyptian art sometimes depicted cats near temples.",
  "The feline imagery connected to protection and domestic life.",
  "Bastet was a goddess associated with such symbols, not merely an ordinary cat.",
  "People could revere the deity while treating the physical animal differently.",
  "Descriptions of Egyptian traditions should distinguish individual animals from divine representation.",
  "Overall, the central distinction is between honored cats and worship of the deity."].join(" ");
 const source=planHudHudSpokenPassages(text);
 const scenes=buildHudHudStoryboard({role:"assistant",content:text});
 const passages=scenes.filter(s=>s.kind==="passage");
 assert.equal(passages.length,source.length);
 assert.deepEqual(passages.map(s=>s.act),
  passages.length===3?["intro","informative","outro"]:
  passages.length===4?["intro","informative","informative","outro"]:
  ["intro","intro","informative","informative","outro"]);
 for(const part of passages){
  assert.equal(text.slice(part.range.start,part.range.end),part.narration);
  assert.equal(part.fullText,text);
  assert.ok(part.actPhotoCap===3||part.actPhotoCap===20);
  assert.equal(part.actVideoCap,part.act==="outro"?3:0);
 }
});

test("a five-card script has two intro information cards, two detailed cards and one outro",()=>{
 const segments=Array.from({length:5},(_,index)=>({
  start:index*5,end:index*5+4,text:["AAAA","BBBB","CCCC","DDDD","EEEE"][index]
 }));
 const plan=planHudHudCinematicPassages("AAAA BBBB CCCC DDDD EEEE",segments);
 assert.deepEqual(plan.map(x=>x.act),["intro","intro","informative","informative","outro"]);
 assert.deepEqual(plan.map(x=>x.actIndex),[0,1,0,1,0]);
 assert.deepEqual(plan.map(x=>x.actLength),[2,2,2,2,1]);
 assert.deepEqual(plan.map(x=>x.actVideoCap),[0,0,0,0,3]);
});

test("long numbered points stay intact in five information cards, not 12 photo slides",()=>{
 const response=Array.from({length:12},(_,i)=>
  (i+1)+". The "+["first","second","third"][i%3]+" evidence point explains topic "+(i+1)+
  " accurately with more details and no invented references.").join("\n");
 const raw=planHudHudSpokenPassages(response);
 assert.equal(raw.length,12);
 const plan=planHudHudCinematicPassages(response,raw);
 assert.equal(plan.length,5);
 assert.deepEqual(plan.map(x=>x.act),["intro","intro","informative","informative","outro"]);
 const full=buildHudHudStoryboard({role:"assistant",content:response});
 const chapters=full.filter(s=>s.kind==="passage");
 assert.equal(chapters.length,5);
 assert.ok(chapters.some(s=>s.narration.includes("12. The")));
 assert.equal(chapters[0].range.start,0);
 assert.equal(chapters.at(-1).range.end,response.length);
 for(const chapter of chapters)assert.equal(chapter.narration,response.slice(chapter.range.start,chapter.range.end));
});

test("quiet recap uses only already sourced images and at most 3 photos",()=>{
 const images=[photo("Egyptian museum cat figure","cat1"),
  photo("Bastet bronze statue","cat2"),photo("Ancient Egyptian cat relief","cat3"),
  photo("Temple architecture","temple"),photo("Bronze relief detail","bronze")];
 assert.deepEqual(hudHudCinematicRecapImages(images,100),images.slice(0,3));
 assert.equal(hudHudCinematicRecapImages([images[0],images[0],images[1]]).length,2);
 assert.deepEqual(hudHudCinematicRecapImages(images,0),[]);
 const scenes=buildHudHudStoryboard({role:"assistant",content:long,images});
 assert.equal(scenes[0].kind,"image");
 assert.equal(scenes[1].kind,"image-expanded");
 assert.equal(scenes.at(-1).kind,"gallery");
 assert.equal(scenes.at(-1).images.length,3);
 const passages=scenes.filter(s=>s.kind==="passage");
 assert.ok(passages.length>=3&&passages.length<=5);
 assert.ok(scenes.indexOf(scenes.at(-1))>scenes.indexOf(passages.at(-1)));
});

test("short image requests preserve the existing photo-first browsing experience",()=>{
 const images=[photo("Cats sleeping","catA"),photo("Cats sitting","catB"),
  photo("Cats climbing","catC")];
 const slides=buildHudHudStoryboard({role:"assistant",content:"Here are real photos of cats.",
  images,presentation:{kind:"image",query:"cats"}});
 assert.equal(slides[0].kind,"image");
 assert.equal(slides[1].kind,"image-expanded");
 assert.equal(slides[2].kind,"gallery");
 assert.ok(slides.filter(x=>x.kind==="passage").length===0);
});

test("invalid offsets fail closed and no Shahada-style speech captions or UI controls are overwritten",()=>{
 assert.deepEqual(planHudHudCinematicPassages("ABCD",[{start:0,end:3,text:"Wrong"}]),[]);
 const home=readFileSync(new URL("../app/search/search-hudhud-live-words.css",import.meta.url),"utf8");
 const word=readFileSync(new URL("../app/lib/hudhud-live-words.ts",import.meta.url),"utf8");
 const stage=readFileSync(new URL("../app/lib/hudhud-storyboard.ts",import.meta.url),"utf8");
 assert.match(home,/shcLiveNarratedText/);
 assert.match(home,/shcSpokenWordPop/);
 assert.match(word,/showComplete/);
 assert.match(stage,/hudHudSlideWindow\(slides,offset,6\)/);
 assert.match(stage,/planHudHudCinematicPassages\(reply,passages\)/);
 assert.doesNotMatch(stage,/fetch\(|localStorage/);
});
