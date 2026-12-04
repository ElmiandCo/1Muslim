import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rankHudHudBeatPhotos,buildHudHudFilmstrip} from "../app/lib/hudhud-smart-photo-filmstrip.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("scene director chooses exact-source captions above vague provider galleries",()=>{
 const photos=[
  {src:"https://example.org/generic.jpg",title:"500+ Stunning Photos to Download",source:"Unsplash"},
  {src:"https://example.org/volcano.jpg",title:"Mount Fuji volcano above the Japanese clouds",source:"Wikimedia Commons"},
  {src:"https://example.org/lake.jpg",title:"Mountain Lake travel gallery",source:"Unsplash"},
  {src:"https://example.org/fuji2.jpg",title:"Japan Mount Fuji mountain eruption history",source:"Museum"}
 ];
 const ranked=rankHudHudBeatPhotos(photos,"Mount Fuji is a volcanic mountain in Japan.","Tell me about Mount Fuji");
 assert.equal(ranked[0].title.includes("Fuji"),true);
 assert.ok(ranked.indexOf(photos[0])>ranked.indexOf(photos[1]));
});
test("up to 10 upcoming photographs retain original storyboard indices and favor breadth",()=>{
 const scenes=Array.from({length:6},(_,i)=>({src:"https://photos.example.org/s"+i+".jpg",title:"Slide "+i}));
 const extras=scenes.map((scene,index)=>Array.from({length:4},(_,i)=>({
  src:"https://photos.example.org/s"+index+"-alt"+i+".jpg",title:"Exact slide "+index+" view "+i
 })));
 const previews=buildHudHudFilmstrip(scenes,extras,0,10);
 assert.equal(previews.length,10);
 assert.deepEqual(previews.slice(0,5).map(item=>item.sceneIndex),[1,2,3,4,5]);
 assert.equal(previews[5].sceneIndex,1);
 assert.equal(previews[5].option,2);
 assert.equal(new Set(previews.map(item=>item.photo.src)).size,10);
 assert.ok(previews.every(item=>item.sceneIndex>0));
});
test("no unrelated, invalid or duplicated photos are padded just to reach 10",()=>{
 const scenes=[
  {src:"https://photos.example.org/previous.jpg",title:"Previous"},
  {src:"https://photos.example.org/fuji.jpg?v=1",title:"Fuji"},
  null,
  {src:"https://photos.example.org/moon.jpg",title:"Moon"}
 ];
 const extras=[
  [],[{src:"https://photos.example.org/fuji.jpg?v=2",title:"Duplicate Fuji"}],[],
  [{src:"",title:"Invalid"},{src:"https://photos.example.org/detail.jpg",title:"Moon details"}]
 ];
 const previews=buildHudHudFilmstrip(scenes,extras,0,10);
 assert.deepEqual(previews.map(item=>item.photo.title),["Fuji","Moon","Moon details"]);
 assert.deepEqual(previews.map(item=>item.sceneIndex),[1,3,3]);
 assert.equal(buildHudHudFilmstrip(scenes,extras,0,1).length,1);
 assert.equal(buildHudHudFilmstrip([],[],0,10).length,0);
});
test("even on the final slide, verified alternate angles remain selectable",()=>{
 const photo={src:"https://photos.example.org/photo.jpg",title:"Exact picture"};
 const alt={src:"https://photos.example.org/alt.jpg",title:"Another verified view"};
 const result=buildHudHudFilmstrip([photo],[ [photo,alt] ],0,10);
 assert.equal(result.length,2);
 assert.equal(result[1].sceneIndex,0);
});
test("photo count and intelligence are increased only for Search Home; other screens retain original safety contracts",()=>{
 const component=read("app/components/HudHudLayeredPresentation.tsx");
 const hook=read("app/search/useHudHudTopicImages.ts");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-stable-presentation.css");
 assert.match(component,/staticHomeMedia\?10:0/);
 assert.match(component,/rankHudHudBeatPhotos\(mediaPhotos,beat,visualQuestion\)/);
 assert.match(component,/hudHudPhotoIsRelevant\(item.title,visualQuestion,beat\)/);
 assert.match(component,/hudHudCarBrandMatches\(item.title,beat\)/);
 assert.match(component,/hudHudPhotoMatchesBeatCategory\(item.title,category\)/);
 assert.match(component,/hudHudApprovedPlaceVisual\(src!,visualQuestion,line.content,item.pageUrl\)/);
 assert.match(hook,/minimumImageTarget=0/);
 assert.match(hook,/Math.max\(decision.photoTarget,minimumImageTarget/);
 assert.match(home,/shcRestoredCommandDock/);
 assert.match(css,/scroll-snap-type:x proximity/);
 assert.match(css,/data-next-photo-rail="true"/);
 assert.doesNotMatch(component,/\.slice\(0,10\).*Math\.random/);
});
