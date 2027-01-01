import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudMiddleLiveCaption,hudHudUniquePresentationLinks} from "../app/lib/hudhud-live-middle-caption.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("spoken visualizer captions follow the narrator's real word cursor",()=>{
 const narration="First sentence introduces the historical context and the topic. Second sentence moves on to another detail. Third and final segment.";
 const start=hudHudMiddleLiveCaption(narration,0);
 const middle=hudHudMiddleLiveCaption(narration,75);
 const end=hudHudMiddleLiveCaption(narration,narration.length-10);
 assert.notEqual(start,middle);
 assert.notEqual(middle,end);
 assert.match(end,/final/i);
 assert.equal(hudHudMiddleLiveCaption("",20),"");
});

test("presentation source links have no fake idle defaults or duplicate publishers",()=>{
 assert.deepEqual(hudHudUniquePresentationLinks([]),[]);
 const links=hudHudUniquePresentationLinks([
  {title:"Google",url:"https://profiles.google.com/a"},
  {title:"Google",url:"https://profiles.google.com/a#section"},
  {title:"Google",url:"https://profiles.google.com/b"},
  {title:"Google Search",url:"https://www.google.com/search?q=test"},
  {title:"Example report",url:"https://example.org/report"},
  {title:"Unsafe",url:"javascript:alert(1)"}
 ]);
 assert.deepEqual(links.map(x=>x.title),["Google","Example report"]);
});

test("original transport and scrub are portaled rather than recreated",()=>{
 const media=read("app/search/HudHudMediaControls.tsx");
 const dual=read("app/search/HudHudDualMedia.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const middle=read("app/search/HudHudHomeVisualizer.tsx");
 assert.match(media,/createPortal\(controlDock,controlHost\)/);
 assert.equal((media.match(/className="hhControlDock"/g)||[]).length,1);
 assert.equal((media.match(/className="hhScrubTrack"/g)||[]).length,1);
 assert.match(dual,/controlHost=\{props\.controlHost\}/);
 assert.match(stack,/controlHost=\{triple&&hasReply&&presentationVisible&&!activePlayer\?visualizerControlHost:null\}/);
 assert.match(middle,/data-speaking=\{presenting&&speaking&&!paused\?"true":"false"\}/);
 assert.match(middle,/shownLinks\.length>0&&<aside/);
 assert.doesNotMatch(middle,/Qur’an",url:"\/quran-library"/);
});
