import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudHomeMediaBound} from "../app/lib/hudhud-home-media-bound.ts";
import {hudHudSupportItems,hudHudSocialOnlyQuery} from "../app/lib/hudhud-support-items.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const media={top:145,height:216},stage={top:100,height:340},current={x:0,y:0};
const sample={title:"Cat life expectancy and care",url:"https://example.org/cat-care",description:"Information about cats",thumbnailUrl:"https://example.org/cat.jpg",kind:"web"};

test("scrolling the entire page cannot grant extra photo movement below the pricing row",()=>{
 const before=hudHudHomeMediaBound({x:.2,y:.39},current,stage,media,400);
 const shifted=hudHudHomeMediaBound({x:.2,y:.39},current,{top:-370,height:340},
  {top:-325,height:216},-70);
 assert.equal(before.point.y,shifted.point.y);
 assert.equal(before.overBoundary,shifted.overBoundary);
 assert.ok(before.point.y<.39);
 assert.equal(before.overBoundary,true);
});
test("safe image placement near the boundary stays where user leaves it",()=>{
 const allowed=hudHudHomeMediaBound({x:.15,y:.07},current,stage,media,400);
 assert.deepEqual(allowed.point,{x:.15,y:.07});
 assert.equal(allowed.overBoundary,false);
 const repeat=hudHudHomeMediaBound(allowed.point,allowed.point,stage,
  {top:media.top+allowed.point.y*stage.height,height:media.height},400);
 assert.deepEqual(repeat.point,allowed.point);
});
test("invalid geometry is safe, no reset or scroll-driven forced move",()=>{
 const desired={x:.14,y:.33};
 assert.deepEqual(hudHudHomeMediaBound(desired,current,{top:0,height:0},media,400),
 {point:desired,overBoundary:false});
});
test("simple greetings and single pronouns do not manufacture irrelevant results",()=>{
 for(const q of ["hi","Hello!","Assalamu Alaikum","you","thanks","Are you listening?"]){
  assert.equal(hudHudSocialOnlyQuery(q),true,q);
  assert.deepEqual(hudHudSupportItems(q,[sample]),[]);
 }
 assert.equal(hudHudSocialOnlyQuery("Can you explain cats"),false);
});
test("normal searches can show one real result instead of obligatory three",()=>{
 const more=[sample,{...sample,title:"Cat care guide",url:"https://example.net/cats"}];
 const shown=hudHudSupportItems("how long do cats live",more);
 assert.equal(shown.length,1);
 assert.equal(shown[0].href,sample.url);
 assert.equal(shown[0].thumbnailUrl,sample.thumbnailUrl);
 assert.equal(shown[0].kind,"source");
 assert.equal(hudHudSupportItems("cat sources and research",more).length,2);
});
test("Quran and video intentions offer real existing app navigation, not false sources",()=>{
 const quran=hudHudSupportItems("read Surah Al-Fatiha in the Quran",[sample]);
 assert.equal(quran[0].href,"/quran-library");
 assert.equal(quran[0].kind,"quran");
 const movies=hudHudSupportItems("watch DeepWatch videos",[sample]);
 assert.equal(movies[0].href,"/deepwatch");
 assert.equal(movies[0].kind,"deepwatch");
 const blended=hudHudSupportItems("watch a video recitation of Quran",[sample]);
 assert.deepEqual(blended.map(x=>x.kind),["quran","deepwatch","source"]);
});
test("malformed and insecure external sources are excluded",()=>{
 const all=hudHudSupportItems("learn about cats",[
  {...sample,url:"javascript:alert(1)"},{...sample,url:"http://example.org/x"},sample
 ]);
 assert.deepEqual(all.map(x=>x.href),[sample.url]);
 assert.equal(hudHudSupportItems("hello there",[]).length,0);
});
test("existing two-card stage layout and result dimensions not modified",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const hook=read("app/components/useHudHudCardPositions.ts");
 const bottom=read("app/search/SearchHomeTopResults.tsx");
 assert.match(hook,/hudHudHomeMediaBound/);
 assert.match(hook,/const snapHome=kind==="media"&&Boolean\(drag\.current\?\.breached\)/);
 assert.match(hook,/const final=current\.breached\?\{x:0,y:0\}:onScreen\("media",target\.point\)/);
 assert.match(hook,/mediaPricingBottom\(\)/);
 assert.match(hook,/const final=current\.breached\?\{x:0,y:0\}:onScreen\("media",target\.point\)/);
 assert.match(hook,/hudHudClampCardToViewport/);
 assert.match(card,/className="shcPhotoEntrance"/);
 assert.match(bottom,/const entries=\(data\?\.results\|\|\[\]\)\.filter/);
 assert.match(bottom,/hudHudSupportItems\(query,entries\)/);
 assert.match(bottom,/className="smhEditorialResult smhRelatedLinkCard"/);
 assert.doesNotMatch(read("app/lib/hudhud-support-items.ts"),/fetch\(|localStorage|sessionStorage/);
});
