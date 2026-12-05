import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
import {hudHudDirectionScene} from "../app/lib/hudhud-direction-intent.mjs";

test("Qibla and prayer requests open the Kaaba direction view",()=>{
 for(const q of ["Can I see the Qibla?","what direction do I pray in?",
  "Which way should I face for salah?","Show me the direction to Makkah",
  "Hey HudHud, where is the Kaaba direction?"])
  assert.equal(hudHudDirectionScene(q),"qibla",q);
});
test("general directions show compass without falsely labeling a destination Qibla",()=>{
 for(const q of ["Hey, can I see the compass?","What direction is north?",
  "Show directions to the park","How do I navigate east?"])
  assert.equal(hudHudDirectionScene(q),"compass",q);
 assert.equal(hudHudDirectionScene("What is weather?","Head northeast then turn left."),"compass");
 assert.equal(hudHudDirectionScene("can I see the compass","Qibla is the direction Muslims pray toward."),"compass");
 assert.equal(hudHudDirectionScene("Show me the Qibla compass","It points toward the Kaaba."),"qibla");
});
test("unrelated conversation doesn't open a motion/location UI",()=>{
 for(const q of ["Can you hear me?","Tell me about cats","Explain prayer times",
  "What happened in Makkah's history?","I have a question about my phone"])
  assert.equal(hudHudDirectionScene(q),null,q);
 assert.equal(hudHudDirectionScene("",""),null);
});

test("HudHud Qibla scene has no controls inside the top photo region",()=>{
 const source=read("app/components/ProfileQiblaCompass.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-qibla-preview.css");
 // The embedded visual is a div rather than a disguised click-to-permit button.
 assert.match(source,/<div className="qcnCompass qcnCompassDisplay">\{compassVisual\}<\/div>/);
 assert.match(source, /\{!embedded&&<button type="button" className="qcnInfo"/);
 assert.match(source, /\{!embedded&&<div className="qcnGuidance"/);
 assert.match(source, /\{!embedded&&<div className="qcnCockpit"/);
 assert.doesNotMatch(source, /qcnEmbeddedBearing/);
 // Profile's stand-alone Qibla tools must remain available there.
 assert.match(source, /\{!embedded&&<nav className="qcnControls"/);
 // Only the separate lower Search Home button row handles compass/location actions.
 assert.match(stack, /directionMode\?<nav className="shcTierChooser shcDirectionActions"/);
 for(const item of [">Location</button>",">Compass</button>",'className="shcDirectionAction shcDirectionHeading"'])
   assert.ok(stack.includes(item),item);
 assert.doesNotMatch(stack,/Prayer times ↗<\/Link>/);
 assert.match(stack,/onHeadingUpdate=\{setLiveCompassHeading\}/);
 assert.match(stack,/Math.round\(liveCompassHeading\)\+"° "\+hudHudHeadingCardinal\(liveCompassHeading\)/);
 assert.match(source,/const bearing=useMemo\(\(\)=>coords\?bearingToKaaba\(coords.latitude,coords.longitude\):null,\[coords\]\)/);
 assert.match(source,/onHeadingUpdate\(value\)/);
 assert.match(source,/KAABA<\/text>/);
 assert.match(source,/\{!embedded&&<span className="qcnForward">YOUR PHONE<\/span>\}/);
 assert.match(css,/\.qcnEmbedded \.qcnCompassWrap\{/);
 assert.match(css,/container-type:size/);
 assert.match(css,/\.qcnEmbedded \.qcnCockpit,\s*\.qcnEmbedded \.qcnControls\{display:none!important\}/);
 assert.match(css,/grid-template-rows:auto auto minmax\(0,1fr\)/);
 assert.match(css,/\.qcnEmbedded \.qcnGuidance,/);
 assert.match(css,/\.shcDirectionHeading strong\{/);
});

test("HudHud knows and launches its real compass instead of denying it",async()=>{
 const {HUDHUD_COMPASS_CAPABILITY,hudHudCompassFeatureReply}=await import("../app/lib/hudhud-direction-intent.mjs");
 for(const q of ["Can I see the compass?","Do you have a compass?","Show me Qibla","What direction do I pray in?"]){
  const answer=hudHudCompassFeatureReply(q);
  assert.ok(answer?.includes("compass"),q);
  assert.doesNotMatch(answer,/\b161°|44°|GPS is allowed|permission granted/i);
 }
 assert.equal(hudHudCompassFeatureReply("Explain the history of compasses"),null);
 assert.equal(hudHudCompassFeatureReply("Tell me about the Kaaba"),null);
 assert.ok(HUDHUD_COMPASS_CAPABILITY.includes("DOES have a built-in live compass"));
 assert.match(read("app/api/discover/ask/route.ts"),/hudHudCompassFeatureReply\(message\)/);
 assert.match(read("app/api/hudhud-premium/route.ts"),/HUDHUD_COMPASS_CAPABILITY/);
 assert.match(read("app/search/SearchGuestHudHudHome.tsx"),/!hudHudDirectionScene\(activeQuestion\)/);
});
