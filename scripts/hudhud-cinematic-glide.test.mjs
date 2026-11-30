import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {planHudHudSpokenPassages,buildHudHudStoryboard} from "../app/lib/hudhud-storyboard.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const full=[
 "Assalamu alaikum, it sounds like you are asking about a major moment in the Prophet's life.",
 "There are many different events people might be referring to, so I want to understand the exact time and place.",
 "The historical setting includes the people around him and the responsibilities of those who learned his message.",
 "If you mean the first revelation, it was a central turning point that Muslims remember as the beginning of the Qur'anic revelation.",
 "There is also additional background that readers can consider, but we do not need to read every detail out loud.",
 "Could you clarify whether you mean the first revelation, or a different moment in his life?"
].join(" ");

test("narrated explanation preserves causal middle points in original source order",()=>{
 const parts=planHudHudSpokenPassages(full);
 assert.ok(parts.length>=5&&parts.length<=22);
 assert.equal(parts[0].text,"Assalamu alaikum, it sounds like you are asking about a major moment in the Prophet's life.");
 assert.ok(parts.some(p=>/If you mean the first revelation/.test(p.text)));
 assert.match(parts.at(-1).text,/Could you clarify/);
 assert.ok(parts.some(p=>/historical setting/.test(p.text)),"context must not vanish");
 assert.deepEqual(parts.map(p=>p.start),[...parts.map(p=>p.start)].sort((a,b)=>a-b));
 for(const part of parts)assert.equal(full.slice(part.start,part.end),part.text);
 const scenes=buildHudHudStoryboard({role:"assistant",content:full});
 assert.equal(scenes.filter(scene=>scene.kind==="passage").length,parts.length);
 for(const scene of scenes){
  assert.equal(scene.fullText,full);
  assert.equal(scene.narration,full.slice(scene.range.start,scene.range.end));
 }
 assert.ok(scenes.some(scene=>scene.narration.includes("additional background")),"spoken overview retains connecting details");
});

test("brief answers remain their existing large concise single-slide replies",()=>{
 const scene=buildHudHudStoryboard({role:"assistant",content:"Salaam! How may I help you today?"});
 assert.deepEqual(scene.map(s=>s.kind),["answer"]);
 assert.deepEqual(planHudHudSpokenPassages("Hi. Hello?"),[]);
});

test("mixed sourced imagery and long explanation remain ONE answer with distinct slides",()=>{
 const image={title:"An outdoor landscape",imageUrl:"https://commons.wikimedia.org/cat.jpg",
  thumbnailUrl:"https://commons.wikimedia.org/cat-small.jpg",pageUrl:"https://commons.wikimedia.org/wiki/Cat",source:"Wikimedia Commons"};
 const scenes=buildHudHudStoryboard({role:"assistant",content:full,
  images:[image],presentation:{kind:"image",query:"landscape"}});
 assert.equal(scenes[0].kind,"image");
 assert.equal(scenes[1].kind,"image-expanded");
 assert.equal(scenes.filter(scene=>scene.kind==="passage").length,planHudHudSpokenPassages(full).length);
 assert.ok(scenes.length<=24,"longer answers are bounded without clipping at eight scenes");
});

test("animated green marker persists between narrated passages and scrolls inside the response only",()=>{
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 const css=read("app/hudhud/hudhud-storyboard.css");
 assert.match(stage,/function HudHudStoryPassage/);
 assert.match(stage,/data-hud-current-passage/);
 assert.match(stage,/hudStoryGlideBar/);
 assert.match(stage,/scrollTo\(\{top:next,behavior:reduce\?"instant":"smooth"\}\)/);
 assert.match(stage,/currentScene\.kind==="passage"\?"passage":currentScene\.kind==="image"/);
 assert.match(stage,/HudHudStoryCaption text=\{part\.text\} activeChar=\{activeChar\}/);
 assert.match(stage,/aria-live="off"/);
 assert.match(css,/hudStoryArticleSentence\.hudStoryArticleSpoken/);
 assert.match(css,/\.hudStoryGlideBar/);
 assert.match(css,/transition:transform \.64s/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test("subtle slide wind uses existing primed audio context, never bypasses mute, never runs on reduced motion",()=>{
 const player=read("app/lib/hudhud-ai-voice-player.ts");
 const page=read("app/hudhud/page.tsx");
 assert.match(player,/async function playTransitionWhoosh/);
 assert.match(player,/const ctx=context;/);
 assert.match(player,/ctx\.state!=="running"/);
 assert.match(player,/const seconds=\.25/);
 assert.match(player,/linearRampToValueAtTime\(\.043/);
 assert.match(player,/sources\.add\(source\)/);
 assert.match(player,/playTransitionWhoosh,dispose/);
 assert.match(page,/if\(index>0&&audible&&hudHudVoiceEnabled\(\)/);
 assert.match(page,/matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
 assert.match(page,/await player\.playTransitionWhoosh\(\)/);
 assert.match(page,/if\(storyRun\.current!==run\|\|document\.hidden\)return/);
 assert.match(page,/setSpeechPending\(true\)/);
 assert.doesNotMatch(player,/\/api\/hudhud\/whoosh|new Audio\(["']\/.*wind/i);
});
