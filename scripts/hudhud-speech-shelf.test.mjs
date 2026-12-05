import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudSpeechShelfNext,hudHudSpeechShelfHeight} from "../app/lib/hudhud-speech-shelf.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("the history shelf has three stable detents with ordered up/down swipes",()=>{
 assert.equal(hudHudSpeechShelfNext("hidden",-100),"half");
 assert.equal(hudHudSpeechShelfNext("half",-100),"full");
 assert.equal(hudHudSpeechShelfNext("full",100),"half");
 assert.equal(hudHudSpeechShelfNext("half",100),"hidden");
 assert.equal(hudHudSpeechShelfNext("hidden",100),"hidden");
 assert.equal(hudHudSpeechShelfNext("full",-100),"full");
 assert.equal(hudHudSpeechShelfNext("half",35),"half");
 assert.equal(hudHudSpeechShelfNext("half",-35),"half");
});
test("the drag follows the finger while clamping within the original pane",()=>{
 assert.equal(hudHudSpeechShelfHeight(150,-120,450),270);
 assert.equal(hudHudSpeechShelfHeight(150,300,450),28);
 assert.equal(hudHudSpeechShelfHeight(150,-999,450),450);
});
test("history is a shelf only inside docked HudHud, not a duplicate history or new page",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const shelf=read("app/search/HudHudSpeechShelf.tsx");
 const css=read("app/search/search-hudhud-speech-shelf.css");
 assert.match(card,/commandCenter\?<div className="shcSpeechWindow"/);
 assert.match(card,/dockedCommand&&editorial&&speechHistory\.length>0&&<HudHudSpeechShelf/);
 assert.match(card,/!\(dockedCommand&&editorial\)&&speechHistoryContent/);
 assert.match(card,/\.shcSpeechShelf,\.shcMessengerComposer/);
 assert.match(shelf,/onTouchStart=\{touchStart\}/);
 assert.match(shelf,/onTouchEnd=\{touchEnd\}/);
 assert.match(shelf,/onPointerMove=\{pointerMove\}/);
 assert.match(shelf,/first\.from==="full"&&deltaY>0&&first\.scrollTop>4/);
 assert.match(shelf,/aria-valuetext/);
 assert.match(css,/\.shcSpeechWindow/);
 assert.match(css,/\.shcSpeechShelf\[data-mode="full"\]/);
 assert.match(css,/\.shcSpeechShelf\[data-mode="hidden"\]/);
 assert.match(css,/\.shcSpeechShelfGripLine/);
 assert.match(css,/\.shcSpeechShelf>\.shcSpeechHistory/);
 assert.doesNotMatch(css,/\.shcPhotoEntrance|\.shcTierChooser/);
});
