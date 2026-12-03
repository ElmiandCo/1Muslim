import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudPublicTopicsInAnswer,hudHudPublicBeatFocus} from "../app/lib/hudhud-public-scene-topics.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("every paragraph, list item and numbered point can contribute its own exact public scene subject",()=>{
 const text="Prophet Sulayman learned about birds.\n2. An ant warned the colony.\n- Dinosaurs differ from chickens.\nForests and waterfalls are habitats.";
 assert.deepEqual(hudHudPublicTopicsInAnswer(text).slice(0,6).map(t=>t.id),
  ["birds","ants","dinosaurs","chickens","forests","waterfalls"]);
 assert.equal(hudHudPublicBeatFocus("3. An ant warned the colony.")?.id,"ants");
 assert.equal(hudHudPublicBeatFocus("4. Volcanoes can erupt.")?.id,"volcanoes");
 assert.equal(hudHudPublicBeatFocus("Here is a verified Qur'an ayah.")?.id,undefined);
});
test("no private, unverified persons or scripture can be constructed into an image query",()=>{
 const topics=hudHudPublicTopicsInAnswer("Ants, birds, dinosaurs, chickens, volcanoes, lions, elephants.");
 assert.ok(topics.every(t=>!/\b(?:Prophet|Allah|president|password|account)\b/i.test(t.query)));
 assert.equal(hudHudPublicBeatFocus("Lions are hunting.")?.caption.test("Elephant in a grassland"),false);
 assert.equal(hudHudPublicBeatFocus("An ant warned the group.")?.caption.test("Ant colony close-up"),true);
 assert.ok(hudHudPublicTopicsInAnswer(("Ants, lions, dinosaurs, chickens, birds, volcanoes, forests, oceans, giraffes, tigers, whales, penguins, Mars, Saturn. ").repeat(3)).length<=12);
});
test("image retrieval AND downstream image acceptance use the current narration subject",()=>{
 const plan=read("app/lib/hudhud-media-director.ts");
 const gate=read("app/lib/hudhud-media-relevance.ts");
 const visual=read("app/lib/hudhud-scene-visual.ts");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const hook=read("app/search/useHudHudTopicImages.ts");
 assert.match(plan,/hudHudPublicTopicsInAnswer\(answer,12\)/);
 assert.match(gate,/hudHudPublicBeatFocus\(passage\)/);
 assert.match(gate,/beatSubject\.caption\.test\(title\)/);
 assert.match(visual,/HUDHUD_PUBLIC_PHOTO_TOPICS/);
 assert.match(home,/hudHudPublicBeatFocus\(scene\.narration\)/);
 assert.match(home,/beatSubject\?null:sourceImages\[0\]/);
 assert.match(stage,/hudHudPublicTopicsInAnswer\(line\.content,12\)/);
 assert.match(stage,/scenes\.some\(part=>hudHudPhotoIsRelevant\(photo\.title,visualQuestion,part\.narration\)\)/);
 assert.match(hook,/decision\.topics\.slice\(0,10\)/);
 assert.match(hook,/Math\.min\(3,subjects\.length\)/);
 assert.match(hook,/inflight\.get\(key\)/);
});
