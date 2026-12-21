import test from "node:test";
import assert from "node:assert/strict";
import {resolveFusion,fusionIntent,hudHudTitle} from "../app/lib/hudhud-fusion.ts";
import {hudHudQuranAnalyticsIntent} from "../app/lib/hudhud-quran-analytics-intent.ts";
import {QURAN_VERSE_COUNTS} from "../app/lib/quran-analytics-data.ts";
test("swiped verse takes precedence over stale photo and original topic",()=>{
 const scene={verse:"2:228",photo:"Desert",subject:"Quran 2:227"};
 assert.deepEqual(resolveFusion("go back to the previous one",scene),{kind:"verse",key:"2:227",step:-1});
 assert.equal(resolveFusion("Open that verse",scene).key,"2:228");
 assert.match(resolveFusion("Explain this part",scene).text,/2:228.*commentary/);
 for(const [index,size] of QURAN_VERSE_COUNTS.entries()){
  assert.equal(resolveFusion("next ayah",{verse:(index+1)+":"+size}).key,null);
  assert.equal(resolveFusion("previous verse",{verse:(index+1)+":1"}).key,null);
 }
});
test("analytics commands operate on the currently visible graph",()=>{
 assert.equal(hudHudQuranAnalyticsIntent("Open Qur’an Journey"),true);
 assert.equal(hudHudQuranAnalyticsIntent("Quran 2:228"),false);
 assert.deepEqual(resolveFusion("make that bigger",{analytics:true}),{kind:"size",expanded:true});
 assert.deepEqual(resolveFusion("next graph",{analytics:true}),{kind:"chart",step:1});
});
test("distinguish expansion, simplification, replay and a replacement question",()=>{
 const scene={subject:"Planets",photo:"Saturn",count:5,slide:2};
 assert.match(resolveFusion("show me more",scene).text,/new details.*Saturn/);
 assert.match(resolveFusion("I’m confused",scene).text,/simple steps.*Saturn/);
 assert.equal(resolveFusion("play that again",scene).kind,"replay");
 assert.equal(resolveFusion("previous one",scene).index,1);
 assert.equal(resolveFusion("go back to the previous image",scene).kind,"photo");
 assert.equal(resolveFusion("show me something similar",{}),null);
 assert.equal(fusionIntent("tell me more about Rome"),null);
 assert.equal(hudHudTitle("Can you tell me about Jupiter?"),"Jupiter");
});
test("Arabic voice controls share the selected reader and photo context",()=>{
 assert.equal(resolveFusion("يا هدهد الآية التالية",{verse:"2:227"}).key,"2:228");
 assert.equal(resolveFusion("الصورة السابقة",{photo:"Saturn",count:3}).kind,"photo");
 assert.equal(fusionIntent("اشرح هذا الجزء؟"),"explain");
 assert.equal(fusionIntent("تكبير"),"expand");
});
