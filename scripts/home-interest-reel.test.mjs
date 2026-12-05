import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {
 emptyInterestMemory,noteInterestSearch,noteInterestSlide,parseInterestMemory,
 interestCategory,interestWeight,buildInterestReel,INTEREST_REEL_MIX
} from "../app/search/home-interest-engine.ts";

const NOW=Date.UTC(2026,11,3,18);
const picture=(topic,n)=>({
 title:topic+" photograph "+n,topic,
 imageUrl:"https://images.example.org/"+topic+n+".jpg",
 pageUrl:"https://example.org/photos/"+topic+n,source:"Example"
});
const originals=Array.from({length:30},(_,i)=>picture(["Nature","Wildlife","Cities"][i%3],i));

test("private interest memory starts empty and rejects stale, malformed or unsafe stored photographs",()=>{
 const memory=emptyInterestMemory();
 assert.deepEqual(memory.interests,[]);
 assert.deepEqual(buildInterestReel(memory,{},originals,6,NOW).map(photo=>photo.origin),
  Array(6).fill("original"));
 const unsafe={version:1,firstQuery:"cats",interests:[
  {query:"cats",lastAt:NOW-46*86400000},
  {query:"animals",lastAt:NOW,firstAt:NOW,searches:1,watched:0}
 ],watchedImages:[{query:"cats",title:"Wrong",imageUrl:"http://localhost/x",pageUrl:"https://example.org/x",at:NOW}]};
 const filtered=parseInterestMemory(unsafe,NOW);
 assert.deepEqual(filtered.interests.map(entry=>entry.query),["animals"]);
 assert.deepEqual(filtered.watchedImages,[]);
});
test("first search gets an initial boost, but repeat searches and watched slides can outvote it",()=>{
 let memory=noteInterestSearch(emptyInterestMemory(),"Tell me about pandas",NOW-15000);
 memory=noteInterestSearch(memory,"Tell me about the Moon",NOW-9000);
 const first=memory.interests.find(x=>x.query.includes("pandas"));
 const second=memory.interests.find(x=>x.query.includes("Moon"));
 assert.ok(interestWeight(first,memory.firstQuery,NOW)>interestWeight(second,memory.firstQuery,NOW));
 memory=noteInterestSearch(memory,"Tell me about the Moon",NOW);
 memory=noteInterestSlide(memory,"Tell me about the Moon",picture("Astronomy",1),NOW);
 memory=noteInterestSlide(memory,"Tell me about the Moon",picture("Astronomy",2),NOW);
 memory=noteInterestSlide(memory,"Tell me about the Moon",picture("Astronomy",3),NOW);
 assert.ok(interestWeight(memory.interests.find(x=>x.query.includes("Moon")),memory.firstQuery,NOW)>
   interestWeight(memory.interests.find(x=>x.query.includes("pandas")),memory.firstQuery,NOW));
});
test("rerenders do not turn one submitted search into dozens of apparent preferences",()=>{
 let memory=noteInterestSearch(emptyInterestMemory(),"How old is the universe?",NOW);
 memory=noteInterestSearch(memory,"How old is the universe?",NOW+2000);
 assert.equal(memory.interests[0].searches,1);
 memory=noteInterestSearch(memory,"How old is the universe?",NOW+6000);
 assert.equal(memory.interests[0].searches,2);
 assert.equal(memory.interests.length,1);
});
test("one question, related watched photos and original Explore all enter the reel",()=>{
 let memory=noteInterestSearch(emptyInterestMemory(),"pandas",NOW);
 memory=noteInterestSearch(memory,"lions",NOW+5000);
 memory=noteInterestSlide(memory,"pandas",picture("Animals",2),NOW+6000);
 const pandaPhotos=Array.from({length:10},(_,i)=>picture("Pandas",i));
 const lionPhotos=Array.from({length:10},(_,i)=>picture("Lions",i));
 const reel=buildInterestReel(memory,{pandas:pandaPhotos,lions:lionPhotos},originals,10,NOW+7000);
 assert.equal(reel.length,10);
 assert.deepEqual(INTEREST_REEL_MIX,{search:0.4,watched:0.3,original:0.3});
 assert.ok(reel.some(p=>p.origin==="search"&&p.query==="pandas"));
 assert.ok(reel.some(p=>p.origin==="search"&&p.query==="lions"));
 assert.ok(reel.some(p=>p.origin==="watched"&&p.query==="pandas"));
 assert.ok(reel.some(p=>p.origin==="original"||p.origin==="related"));
 assert.ok(reel.every(p=>p.imageUrl.startsWith("https://")));
});
test("no searched image never becomes a false picture of the searched subject",()=>{
 const memory=noteInterestSearch(emptyInterestMemory(),"The Avengers movie cast",NOW);
 const reel=buildInterestReel(memory,{},originals,10,NOW);
 assert.ok(reel.length>0);
 assert.equal(reel.some(p=>p.origin==="search"),false);
 assert.ok(reel.every(p=>p.topic!=="The Avengers movie cast"));
 assert.equal(interestCategory("The Avengers movie cast"),"Movies");
 assert.equal(interestCategory("Egyptian cats"),"Animals");
 assert.equal(interestCategory("space telescope"),"Astronomy");
});
test("private interest data remains scoped but Home uses editorial ambient imagery during idle",()=>{
 const hook=readFileSync(new URL("../app/search/useHomeInterestReel.ts",import.meta.url),"utf8");
 const stack=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 assert.match(hook,/scope==="guest-home"\?window\.sessionStorage:window\.localStorage/);
 assert.match(hook,/scope\.startsWith\("member:"\)/);
 assert.match(hook,/cached=readPhotoCache\(scope\)/);
 assert.match(hook,/if\(!idle\|\|!isEnabled\(scope\)/);
 assert.match(stack,/HOME_AMBIENT_PHOTOS\.filter\(photo=>/);\n assert.match(stack,/HUDHUD_AESTHETIC_STILLS/);
 assert.doesNotMatch(stack,/useHomeInterestReel\(/);
 assert.match(stack,/if\(!idleMotionActive\)return/);
 assert.match(stack,/idleClipStarted\.current\|\|Date\.now\(\)-shownAt<18000/);
 assert.match(stack,/prefers-reduced-motion: reduce/);
 assert.match(stack,/onIdlePhotoQuery\(galleryPhoto\.query\)/);
 assert.match(stack,/const basePhotoUrl=displayedPreview\?/);
});
