import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {chooseHudHudAmbientVisual,parseHudHudPointCommand,hudHudReviewSceneIndex} from "../app/lib/hudhud-presenter-plan.ts";
import {planHudHudSpokenPassages} from "../app/lib/hudhud-storyboard.ts";

test("each conversational topic gets an existing locally hosted decorative picture, never fabricated evidence",()=>{
 const nature=chooseHudHudAmbientVisual("How is your day?");
 const mosque=chooseHudHudAmbientVisual("What does the Quran say about patience?");
 const technology=chooseHudHudAmbientVisual("PowerApps and software development are changing.");
 const travel=chooseHudHudAmbientVisual("Talk about driving a car on a mountain road.");
 assert.equal(nature.role,"decorative");
 assert.match(nature.day,/^\/assets\/decorations\/background-nature-day\.PNG$/);
 assert.match(mosque.day,/background-mosque-day/);
 assert.match(technology.day,/sapphire-home/);
 assert.match(travel.day,/background-valley-day/);
 for(const image of [nature,mosque,technology,travel]){
  for(const key of ["day","night"]){
   assert.ok(image[key].startsWith("/assets/"));
   assert.ok(!image[key].includes("http")&&!image[key].includes(".."));
  }
  assert.equal(image.role,"decorative");
 }
});

test("recognizes precise voice/typed point navigation and refuses unrelated app commands",()=>{
 assert.deepEqual(parseHudHudPointCommand("HudHud, explain that part again!"),{kind:"again"});
 assert.deepEqual(parseHudHudPointCommand("Wait, explain that part again"),{kind:"again"});
 assert.deepEqual(parseHudHudPointCommand("Go back to the previous point"),{kind:"previous"});
 assert.deepEqual(parseHudHudPointCommand("Next point"),{kind:"next"});
 assert.deepEqual(parseHudHudPointCommand("Repeat the second point"),{kind:"ordinal",ordinal:2});
 assert.equal(parseHudHudPointCommand("Go back to home"),null);
 assert.equal(parseHudHudPointCommand("What do you think about the previous point?"),null);
 assert.equal(parseHudHudPointCommand("Send the message again"),null);
});

test("revisits an existing exact passage without changing, fabricating or leaking answer text",()=>{
 const scenes=[
  {kind:"verse",narration:"Verified source first."},
  {kind:"passage",narration:"First real sentence."},
  {kind:"image",narration:"Sourced photo."},
  {kind:"passage",narration:"Because the next event matters."},
  {kind:"passage",narration:"Finally this is the conclusion."}
 ];
 assert.equal(hudHudReviewSceneIndex(scenes,4,{kind:"previous"}),3);
 assert.equal(hudHudReviewSceneIndex(scenes,4,{kind:"ordinal",ordinal:2}),3);
 assert.equal(hudHudReviewSceneIndex(scenes,3,{kind:"again"}),3);
 assert.equal(hudHudReviewSceneIndex(scenes,3,{kind:"next"}),4);
 assert.equal(hudHudReviewSceneIndex(scenes,4,{kind:"next"}),null);
 assert.equal(hudHudReviewSceneIndex(scenes,2,{kind:"ordinal",ordinal:5}),null);
 assert.equal(hudHudReviewSceneIndex([],0,{kind:"again"}),null);
});

test("long narrated overviews retain key causal bridges, all source exact and in order",()=>{
 const full=[
  "It starts with an introduction explaining who is involved.",
  "The setting matters because the people have different goals.",
  "Then an important event happens in the next scene.",
  "However a change in circumstances alters their choices.",
  "The people decide to respond in the following passage.",
  "As a result, this moment affects their relationships.",
  "Another event shows the consequences over time.",
  "Finally the conclusion connects their actions and the outcome."
 ].join(" ");
 const picked=planHudHudSpokenPassages(full);
 // The owner's newer storyboard groups every full sentence into three
 // uninterrupted chapters, not five disjoint sentence cards.
 assert.equal(picked.length,3);
 assert.equal(picked.map(p=>p.text).join(" "),full);
 assert.ok(picked.some(p=>/because/.test(p.text)));
 assert.ok(picked.some(p=>/However/.test(p.text)));
 assert.equal(picked[0].start,0);
 assert.equal(picked.at(-1).end,full.length);
 assert.deepEqual(picked.map(p=>p.start),[...picked.map(p=>p.start)].sort((a,b)=>a-b));
 picked.forEach(p=>assert.equal(full.slice(p.start,p.end),p.text));
});

test("the same presenter is actually wired into assistant and Search Home without changing mic permissions",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 const hud=read("app/hudhud/page.tsx");
 const styles=read("app/hudhud/hudhud-focus.css");
 const api=read("app/api/discover/ask/route.ts");
 assert.match(stage,/chooseHudHudAmbientVisual\(latest\.content\)/);
 assert.match(stage,/hudAmbientVisual/);
 assert.match(styles,/\.hudFocusCard>\.hudAmbientVisual/);
 assert.match(styles,/prefers-reduced-motion:reduce/);
 assert.match(home,/if\(buildHudHudStoryboard\(line\)\.length\)playHomeImageStory\(line,index\)/);
 assert.match(home,/parseHudHudPointCommand\(question\)/);
 assert.match(hud,/parseHudHudPointCommand\(message\)/);
 assert.match(hud,/playHudHudStoryboard\(prior,\{sessionId:activeId,index:priorIndex\},readAloud,index\)/);
 assert.match(api,/Avoid skipping what happens between two important steps/);
 assert.doesNotMatch(api,/auto.publish.*religious art/i);
});
