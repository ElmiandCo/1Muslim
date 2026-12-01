import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudFridayDateKey,fridayHudHudShouldShow,markFridayHudHudClicked}
 from "../app/lib/hudhud-friday-ownership-demo.ts";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("one-day ownership celebration uses America/Chicago Fridays, not visitor device time",()=>{
 assert.equal(hudHudFridayDateKey(new Date("2026-12-04T05:59:59Z")),null);
 assert.equal(hudHudFridayDateKey(new Date("2026-12-04T06:00:00Z")),"2026-12-04");
 assert.equal(hudHudFridayDateKey(new Date("2026-12-05T05:59:59Z")),"2026-12-04");
 assert.equal(hudHudFridayDateKey(new Date("2026-12-05T06:00:00Z")),null);
});

test("unacknowledged visitors can see the Friday demo; clicking suppresses that day only",()=>{
 const entries=new Map();
 const storage={getItem:key=>entries.get(key)??null,setItem:(key,value)=>{entries.set(key,value)}};
 const friday=new Date("2026-12-04T18:00:00Z");
 const nextFriday=new Date("2026-12-11T18:00:00Z");
 assert.equal(fridayHudHudShouldShow(storage,friday),true);
 markFridayHudHudClicked(storage,friday);
 assert.equal(fridayHudHudShouldShow(storage,friday),false);
 assert.equal(fridayHudHudShouldShow(storage,nextFriday),true);
 assert.equal(fridayHudHudShouldShow(storage,new Date("2026-12-06T18:00:00Z")),false);
});

test("Friday demo is a closable, optional celebration alongside Stop right there; not an access gate",()=>{
 const page=read("app/search/page.tsx");
 const scene=read("app/preview/shutdown/HudHudShutdownScene.tsx");
 const style=read("app/preview/shutdown/shutdown-scene.css");
 assert.match(page,/fridayHudHudShouldShow\(window\.localStorage\)/);
 assert.match(page,/markFridayHudHudClicked\(window\.localStorage\)/);
 assert.match(page,/params\.get\("fridayDemo"\)==="1"/);
 assert.match(page,/if\(fridayCelebration\)return <HudHudShutdownScene fridayCelebration onExit=\{dismissFridayIntro\}\/>/);
 assert.match(page,/params\.has\("intro"\)\|\|params\.has\("fridayDemo"\)\|\|params\.get\("auth"\)\|\|params\.get\("q"\)/);
 assert.match(scene,/headline:"Stop right there\."/);
 assert.match(scene,/headline:"Under New Ownership\."/);
 assert.match(scene,/We.re Celebrating!/);
 assert.match(scene,/Created by Elmi Inc\. Consulting/);
 assert.match(scene,/created by Elmi Inc\. Consulting/);
 assert.match(scene,/setPhase\("celebration"\)/);
 assert.match(scene,/href="\/hudhud"/);
 assert.match(scene,/Continue to Search/);
 assert.match(scene,/Exit introduction and return to home/);
 assert.match(scene,/aria-modal="true"/);
 assert.match(scene,/No account privileges, charges, or subscriptions are changed\./);
 assert.match(style,/\.hsFridayBird/);
 assert.match(style,/\.hsFridayActions/);
 assert.match(style,/@media\(max-width:680px\)/);
 assert.doesNotMatch(scene,/getUserMedia|checkout\.sessions|MediaRecorder/);
});
