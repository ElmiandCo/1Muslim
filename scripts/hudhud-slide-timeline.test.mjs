import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {hudHudSlideWindow,isHudHudSlide,insertHudHudMediaInterlude,interleaveHudHudMediaIntoText,selectHudHudNarrationBeats} from "../app/lib/hudhud-slide-timeline.ts";

const text=(id,n=1)=>({id,kind:"text",text:"A meaningful sentence. ".repeat(n)});
const photo={id:"photo1",kind:"image",imageUrl:"https://images.example.org/dog.jpg",alt:"A dog",sourceUrl:"https://example.org/dog",provenance:{kind:"retrieved",provider:"Approved image search"},narration:"Look at this photo."};
const video={id:"video1",kind:"video",deepwatchVideoId:"dw_817",title:"An approved DeepWatch episode",narration:"Watch this short section."};

test("expands beyond eight scenes with safe incremental windows",()=>{
 const scenes=Array.from({length:27},(_,i)=>text("s"+i));
 const found=[];let offset=0;
 do{const chunk=hudHudSlideWindow(scenes,offset,6);found.push(...chunk.slides);if(chunk.nextOffset===null)break;offset=chunk.nextOffset}while(true);
 assert.deepEqual(found,scenes);
 assert.equal(hudHudSlideWindow(scenes,24,6).nextOffset,null);
 assert.throws(()=>hudHudSlideWindow(scenes,0,100));
});

test("keeps exact explanation before and after a sourced photo",()=>{
 const original="The first sentence explains what happens. Then we return to the second sentence.";
 const slides=interleaveHudHudMediaIntoText([{id:"lesson",kind:"text",text:original,narration:original}], "lesson",43,photo);
 assert.deepEqual(slides.map(s=>s.kind),["text","image","text"]);
 assert.equal(slides[0].text+slides[2].text,original);
 assert.equal(slides[0].narration+slides[2].narration,original);
 assert.equal(slides[2].id,"lesson-continue");
 assert.equal(slides[1].sourceUrl,photo.sourceUrl);
});

test("supports a DeepWatch reference between existing slides",()=>{
 const original=[text("intro"),text("summary")];
 const appended=insertHudHudMediaInterlude(original,"intro",video);
 assert.deepEqual(appended.map(s=>s.id),["intro","video1","summary"]);
 assert.deepEqual(original.map(s=>s.id),["intro","summary"]);
 assert.throws(()=>insertHudHudMediaInterlude(appended,"intro",video),/Duplicate/);
});

test("rejects unsafe image links, absent provenance and arbitrary embed URLs",()=>{
 assert.equal(isHudHudSlide(photo),true);
 assert.equal(isHudHudSlide(video),true);
 assert.equal(isHudHudSlide({...photo,sourceUrl:"javascript:alert(1)"}),false);
 assert.equal(isHudHudSlide({...photo,imageUrl:"http://example.org/preview.jpg"}),false);
 assert.equal(isHudHudSlide({...photo,provenance:{kind:"retrieved"}}),false);
 assert.equal(isHudHudSlide({...video,deepwatchVideoId:"https://bad.example/watch"}),false);
 assert.throws(()=>interleaveHudHudMediaIntoText([text("intro")],"intro",0,photo),/Invalid narration/);
});

test("Arabic and other Unicode content are never generated or lost",()=>{
 const content="The Qur’an says: النصّ العربي. Follow the cited source.";
 const slides=interleaveHudHudMediaIntoText([{id:"verse-summary",kind:"text",text:content}],"verse-summary",28,photo);
 assert.equal(slides[0].text+slides[2].text,content);
 assert.equal(slides.length,3);
});


test("narrates more than eight source-exact passages without losing the ending",()=>{
 const lines=Array.from({length:35},(_,i)=>
  "Sentence "+(i+1)+" carries original information and supporting context. ");
 let cursor=0;
 const passages=lines.map(line=>{
  const part={start:cursor,end:cursor+line.trimEnd().length,text:line.trimEnd()};
  cursor+=line.length;
  return part;
 });
 const chosen=selectHudHudNarrationBeats(passages,lines.join("").length);
 assert.ok(chosen.length>8,"A long explanation should extend beyond the old eight-scene cap");
 assert.ok(chosen.length<=22,"Narration must remain bounded for latency and cost");
 assert.deepEqual(chosen[0],passages[0]);
 assert.deepEqual(chosen.at(-1),passages.at(-1));
 assert.deepEqual(chosen.map(s=>s.start),[...chosen.map(s=>s.start)].sort((a,b)=>a-b));
 for(const part of chosen)assert.equal(lines.join("").slice(part.start,part.end),part.text);
 const source=passages.map(p=>p.text);
 assert.deepEqual(selectHudHudNarrationBeats(passages,150).map(x=>x.text),source.slice(0,3));
});

test("production storyboard consumes timeline windows rather than truncating at scene eight",()=>{
 const source=readFileSync(new URL("../app/lib/hudhud-storyboard.ts",import.meta.url),"utf8");
 const player=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 assert.match(source,/hudHudSlideWindow\(slides,offset,6\)/);
 assert.match(source,/selectHudHudNarrationBeats\(parts,source.length\)/);
 assert.doesNotMatch(source,/return scenes\.slice\(0,8\)/);
 assert.match(player,/const scenes=buildHudHudStoryboard\(line\)/);
 assert.match(player,/for\(let index=first;index<scenes.length;index\+\+\)/);
});
