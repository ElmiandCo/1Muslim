import test from "node:test";
import assert from "node:assert/strict";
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
});
test("unrelated conversation doesn't open a motion/location UI",()=>{
 for(const q of ["Can you hear me?","Tell me about cats","Explain prayer times",
  "What happened in Makkah's history?","I have a question about my phone"])
  assert.equal(hudHudDirectionScene(q),null,q);
 assert.equal(hudHudDirectionScene("",""),null);
});
