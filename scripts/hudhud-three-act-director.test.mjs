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
  ["intro","informative","informative","informative","outro"]);
 for(const part of passages){
  assert.equal(text.slice(part.range.start,part.range.end),part.narration);
  assert.equal(part.fullText,text);
  assert.ok(part.actPhotoCap===3||part.actPhotoCap===20);
  assert.equal(part.actVideoCap,part.act==="outro"?3:0);
 }
});

test("a five-card script retains three detailed sections and one original conclusion",()=>{
 const segments=Array.from({length:5},(_,index)=>({
  start:index*5,end:index*5+4,text:["AAAA","BBBB","CCCC","DDDD","EEEE"][index]
 }));
 const plan=planHudHudCinematicPassages("AAAA BBBB CCCC DDDD EEEE",segments);
 assert.deepEqual(plan.map(x=>x.act),["intro","informative","informative","informative","outro"]);
 assert.deepEqual(plan.map(x=>x.actIndex),[0,0,1,2,0]);
 assert.deepEqual(plan.map(x=>x.actLength),[1,3,3,3,1]);
 assert.deepEqual(plan.map(x=>x.actVideoCap),[0,0,0,0,3]);
});

test("twelve numbered topics become TEN deep information slides, not two",()=>{
 const response=Array.from({length:12},(_,i)=>
  (i+1)+". The "+["first","second","third"][i%3]+" evidence point explains topic "+(i+1)+
  " accurately with more details and no invented references.").join("\n");
 const raw=planHudHudSpokenPassages(response);
 assert.equal(raw.length,12);
 const plan=planHudHudCinematicPassages(response,raw);
 assert.equal(plan.length,12);
 assert.deepEqual(plan.map(x=>x.act),[
  "intro",...Array(10).fill("informative"),"outro"]);
 assert.equal(plan.filter(x=>x.act==="informative").length,10);
 assert.deepEqual(plan.filter(x=>x.act==="informative").map(x=>x.actIndex),
  [0,1,2,3,4,5,6,7,8,9]);
 const full=buildHudHudStoryboard({role:"assistant",content:response});
 const chapters=full.filter(s=>s.kind==="passage");
 assert.equal(chapters.length,12);
 assert.ok(chapters.some(s=>s.narration.includes("12. The")));
 assert.equal(chapters[0].range.start,0);
 assert.equal(chapters.at(-1).range.end,response.length);
 for(const chapter of chapters)assert.equal(chapter.narration,response.slice(chapter.range.start,chapter.range.end));
});


test("short topic lists remain natural; 7–12 topics get 5–10 deep chapters",()=>{
 for(let total=2;total<=12;total++){
  const text=Array.from({length:total},(_,i)=>"Topic "+(i+1)+".").join(" ");
  const parts=Array.from(text.matchAll(/Topic \d+\./g),m=>({
   start:m.index,end:m.index+m[0].length,text:m[0]
  }));
  const plan=planHudHudCinematicPassages(text,parts);
  assert.equal(plan.length,total,"Never fabricate or lose information slides");
  const actual=plan.filter(x=>x.act==="informative").length;
  if(total>=7)assert.equal(actual,total-2, "At least five detailed cards for seven real topics");
  assert.equal(plan.map(x=>x.text).join(" "),text);
 }
});

test("18 numbered topics use 10 deep information slides without losing a single point",()=>{
 const response=Array.from({length:18},(_,i)=>(
  (i+1)+". Numbered concept "+(i+1)+" has independently described evidence.")).join("\n");
 const raw=planHudHudSpokenPassages(response);
 assert.equal(raw.length,18);
 const planned=planHudHudCinematicPassages(response,raw);
 assert.equal(planned.length,13);
 assert.deepEqual(planned.map(x=>x.act),[
  "intro","intro",...Array(10).fill("informative"),"outro"]);
 assert.equal(planned.filter(x=>x.act==="informative").length,10);
 assert.ok(planned.some(x=>x.text.includes("1. Numbered")));
 assert.ok(planned.some(x=>x.text.includes("18. Numbered")));
 assert.equal(planned.at(-1).end,response.length);
 const narration=buildHudHudStoryboard({role:"assistant",content:response})
  .filter(x=>x.kind==="passage");
 assert.equal(narration.length,13);
 // Every original numbered point survives, once, in source order.
 const joined=narration.map(x=>x.narration).join("\n");
 for(let i=1;i<=18;i++)assert.match(joined,new RegExp(
  "(?:^|\\n)"+i+"\\. Numbered concept "+i+"\\b"
 ));
 assert.equal(narration[0].range.start,0);
 assert.equal(narration.at(-1).range.end,response.length);
});

test("one or two short sentences never get padded into five deep slides",()=>{
 assert.deepEqual(planHudHudCinematicPassages("Hi.",[{start:0,end:3,text:"Hi."}])
  .map(x=>x.act),["intro"]);
 const text="A beginning. An explanation.";
 const pieces=[{start:0,end:12,text:"A beginning."},
  {start:13,end:text.length,text:"An explanation."}];
 assert.deepEqual(planHudHudCinematicPassages(text,pieces).map(x=>x.act),
  ["intro","informative"]);
});

test("twenty-five numbered subjects remain present and get ten substantive information chapters",()=>{
 const reply=Array.from({length:25},(_,i)=>
  (i+1)+". Numbered subject "+(i+1)+" has unique explanatory evidence and context.").join("\n");
 const selected=planHudHudSpokenPassages(reply);
 assert.equal(selected.length,25);
 const plan=planHudHudCinematicPassages(reply,selected);
 assert.equal(plan.length,13);
 assert.equal(plan.filter(x=>x.act==="informative").length,10);
 const all=plan.map(x=>x.text).join("\n");
 for(let i=1;i<=25;i++)assert.match(all,new RegExp(
  "(?:^|\\n)"+i+"\\. Numbered subject "+i+"\\b"
 ));
 assert.equal(plan.at(-1).end,reply.length);
});

test("a long unnumbered multipart explanation is not crushed into two deep slides",()=>{
 const answer=Array.from({length:49},(_,i)=>
  "Section "+(i+1)+" explains a different example in context, including its mechanism, history, impact, and practical significance.").join(" ");
 assert.ok(answer.length>=3800&&answer.length<7000);
 const selected=planHudHudSpokenPassages(answer);
 assert.equal(selected.length,12);
 const plan=planHudHudCinematicPassages(answer,selected);
 assert.equal(plan.filter(x=>x.act==="informative").length,10);
 assert.equal(plan[0].start,0);
 assert.equal(plan.at(-1).end,answer.length);
 for(const part of plan)assert.equal(answer.slice(part.start,part.end),part.text);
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
