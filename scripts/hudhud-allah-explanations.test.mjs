import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudAllahQuestionGuidance} from "../lib/server/hudhud-allah-question.ts";
const source=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("Allah questions receive a Qur'an-grounded Muslim monotheism answer on every account",()=>{
 for(const q of ["Tell me about Allah","Is God real?","Who is God?","Why worship the Creator?",
  "Explain the Most High in Deuteronomy 32:8","What is Eloah?","What does tawhid mean?",
  "Did Jesus call God Allah?","Al-A'la and Allah"]) {
  const guidance=hudHudAllahQuestionGuidance(q);
  assert.ok(guidance.length>100,q);
  assert.match(guidance,/Qur'an 112:1-4/,q);
  assert.match(guidance,/only One worthy of worship/,q);
  assert.match(guidance,/Muslim standpoint|Islamic conviction/,q);
 }
});

test("No uninvited religious script for unrelated questions, images or tech phrases",()=>{
 for(const q of ["Tell me about Toyota Supra","Show me hyenas and elephants",
  "weather in Minneapolis","How can I learn Power Apps?","banana surfing Hawaii",
  "Tell me about God mode in Windows 11","Godzilla movie trailers",
  "God of War gameplay","How can I prepare an invoice?","What is a content creator?",
  "Who is the creator of Python?","Who created Minecraft?","What does creator mode mean?",
  "Which creator made the Toyota Supra?"]){
  assert.equal(hudHudAllahQuestionGuidance(q),"",q);
 }
});

test("Distinguish the Hebrew Most High title from Arabic Allah and compare Jesus accurately",()=>{
 const prompt=hudHudAllahQuestionGuidance("Why Allah? Deuteronomy 32:8 and Jesus in Aramaic");
 assert.match(prompt,/HEBREW Elyon \(Most High\)/);
 assert.match(prompt,/32:9 uses YHWH/);
 assert.match(prompt,/neither verse literally spells Arabic 'Allah'/);
 assert.match(prompt,/not a Greek word/);
 assert.match(prompt,/Arabic 'al-A'la' is a title/);
 assert.match(prompt,/Hebrew Eloah, Aramaic\/Syriac Alaha and Arabic Allah/);
 assert.match(prompt,/Mark 15:34/);
 assert.match(prompt,/not a recorded utterance of the Arabic word 'Allah'/);
 assert.match(prompt,/Jews and Christians do not generally recognize Muhammad as a prophet/);
});

test("Faithful but nonhuman HudHud bird joke respects Qur'an and doesn't claim a soul",()=>{
 const p=hudHudAllahQuestionGuidance("Does Allah receive me and you? And Sulayman had a hudhud bird?");
 assert.match(p,/Qur'an 29:57 and 28:88/);
 assert.match(p,/Qur'an 27:20-28/);
 assert.match(p,/HudHud is an AI assistant, not a human/);
 assert.match(p,/NOT assert that this software or its photons are a living soul/);
 assert.match(p,/a playful brief joke about a hoopoe bird/);
});

test("Live HudHud member, guest, premium and web-search routes use same checked prompt",()=>{
 const discover=source("app/api/discover/ask/route.ts");
 const premium=source("app/api/hudhud-premium/route.ts");
 const web=source("app/api/web-search/summary/route.ts");
 assert.match(discover,/const allahQuestionGuidance=hudHudAllahQuestionGuidance\(message\)/);
 assert.match(discover,/\s+allahQuestionGuidance,/);
 assert.match(premium,/hudHudAllahQuestionGuidance\(message\)/);
 assert.match(premium,/allahQuestionGuidance\?\[\{role:"system"/);
 assert.match(web,/hudHudAllahQuestionGuidance\(query\)/);
 assert.match(web,/Use only supplied cited web excerpts for independent historical\/linguistic claims/);
});
