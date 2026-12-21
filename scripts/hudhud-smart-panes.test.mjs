import test from "node:test";
import assert from "node:assert/strict";
import {paneRequest} from "../app/lib/hudhud-pane-request.ts";
import {visualLock,visualEvidence} from "../app/lib/hudhud-open-visual-intent.ts";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
import {quarterTurn,dropPane} from "../app/search/hudhud-media-gestures.ts";
import {readFileSync} from "node:fs";

const {director,visualTrack}=hudHudMediaTestModules();
for(const [prompt,subject,yes,no] of [
 ["Tell me about a mountain lion","mountain lion",["Puma concolor","Cougar in the forest","mountain lions"],["mountain landscape","African lion","Puma shoes","sea lion"]],
 ["Where do sea lions live?","sea lion",["California sea lion colony"],["sea","lions","ocean waves"]],
 ["Show me a picture of a red panda","red panda",["Ailurus fulgens","Red pandas"],["red umbrella","giant panda","Python pandas"]],
 ["Tell me about New York","New York",["New York City","NYC skyline"],["York, England","New Orleans","New York Times logo"]],
 ["Show me an arctic fox","arctic fox",["Arctic fox in winter"],["snowy arctic landscape","red fox"]],
 ["Tell me about blue jays","blue jays",["Blue jay on a branch"],["Pelican","blue sky"]]
]){
 test("Retain the full visual subject for "+subject,()=>{
  assert.equal(visualLock(prompt),subject);
  const line="The sea, a lion, a mountain and a pelican are mentioned in passing.";
  const plan=director.planHudHudMedia(prompt,line);
  assert.equal(plan.subject.toLowerCase().replace(/s$/,""),subject.toLowerCase().replace(/s$/,""));
  assert.ok(plan.topics.every(t=>visualEvidence(t,subject)));
  assert.deepEqual(visualTrack.hudHudVisualKeywordCues(prompt,line),[]);
  for(const t of yes)assert.equal(visualEvidence(t,subject),true,t);
  for(const t of no)assert.equal(visualEvidence(t,subject),false,t);
 });
}
test("Only the corrected subject survives, photos from the previous topic fail closed",()=>{
 const revised=visualLock("Show me a mountain lion, actually I meant a sea lion");
 assert.equal(revised,"sea lion");
 assert.equal(visualEvidence("Mountain lion in Utah",revised),false);
 assert.equal(visualEvidence("Sea lion",visualLock("Show me a red panda")),false);
 assert.equal(visualLock("Show me my private pictures of a mountain lion"),null);
 assert.equal(visualLock("Compare a mountain lion and a sea lion"),null);
 assert.equal(visualLock("No photos of New York"),null);
});
test("Dual pins honor either layout and support deliberate replacement or release",()=>{
 const pair=paneRequest("Show me a photo of a cat in the top place and show me a photo of a tree in the bottom place and leave it there");
 assert.deepEqual(pair,{top:{name:"cat"},bottom:{name:"tree"}});
 assert.deepEqual(paneRequest("a tree on the right and a cat on the left"),pair);
 assert.deepEqual(paneRequest("blue on the top and red on the bottom"),paneRequest("left blue and right red"));
 assert.equal(paneRequest("blue on top and red on bottom").bottom.color,"#ff0000");
 assert.equal(paneRequest("Tell me more about birds",pair),null);
 assert.equal(paneRequest("Put blue on the left",pair,true).bottom.color,"#0000ff");
 assert.equal(paneRequest("Put blue on the left",pair,true).top.name,"cat");
 assert.equal(paneRequest("Get rid of these photos",pair),"clear");
 assert.deepEqual(paneRequest("Replace the top pane with a red panda",pair),{top:{name:"red panda"},bottom:pair.bottom});
});
test("Unpositioned, ambiguous and personal requests do not start pin lookups",()=>{
 for(const q of ["show two images","a cat on top and blue on top","my phone on the left and a tree on the right","the top of a mountain","my private account on top and blue on bottom","a prophet on top and red on bottom"])
  assert.equal(paneRequest(q),null,q);
});
test("Two panes snap to full quarter turns with no velocity overshoot away from the divider",()=>{
 assert.deepEqual([88,181,266,361,-91].map(quarterTurn),[90,180,270,360,-90]);
 assert.equal(dropPane(200,0,400),"top");assert.equal(dropPane(550,0,400),"bottom");
});
test("A deliberate center play owns initial audio, while seek and drag never request sound",()=>{
 const source=path=>readFileSync(new URL("../app/"+path,import.meta.url),"utf8");
 assert.match(source("components/HudHudClipPlayer.tsx"),/gestureRequired.current\|\|!activeRef.current\|\|document.hidden\)url.searchParams.set\("autoplay","0"\)/);
 assert.match(source("search/HudHudDualMedia.tsx"),/player\.playWithSound\(\)/);
 assert.doesNotMatch(source("search/hudhud-media-scrub.ts"),/playWithSound|unMute/);
 assert.equal(source("search/HudHudMediaControls.tsx").match(/className="hhCenterPlay"/g)?.length,1);
});
