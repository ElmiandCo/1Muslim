import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ENTRY_ORBIT_TOPICS as ENTRY_TOPICS,entryOrbitPoint,qiblaMagneticCapture} from "../app/lib/hudhud-entry-launch.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("all six visible destinations have visible names and independent vector icons",()=>{
 const orbit=read("app/search/HomeEntryOrbitMenu.tsx");
 assert.ok(orbit.includes('className="hhEntryOrbitLabel">{item.label}'));
 assert.ok(orbit.includes('<EntryDestinationIcon id={item.id}/>'));
 assert.ok(!orbit.includes("{item.icon}"));
 for(const {id} of ENTRY_TOPICS)assert.ok(orbit.includes('id==="'+id+'"'),id);
 assert.ok(orbit.includes('data-soft-lock={selected!=="kaaba"}'));
});
test("ordinary destinations dock gently inside the orbit while Kaaba uses real alignment",()=>{
 for(let active=0;active<ENTRY_TOPICS.length;active++){
  const p=entryOrbitPoint(active,active,ENTRY_TOPICS[active].id);
  assert.ok(Math.abs(p.x-50)<.0001);
  assert.equal(p.y,active===0?11:16);
  for(let i=0;i<ENTRY_TOPICS.length;i++){const n=entryOrbitPoint(i,active,ENTRY_TOPICS[active].id);assert.ok(n.x>=7&&n.x<=93&&n.y>=7&&n.y<=93)}
 }
 assert.equal(qiblaMagneticCapture(false,false,0),false);
 const gate=read("app/search/HomeIntroBoundary.tsx"),css=read("app/search/hudhud-entry.css");
 assert.ok(gate.includes("captured=navigationStarted&&selectedTopic===\"kaaba\"&&direction.aligned"));
 assert.ok(gate.includes('data-qibla-captured={captured}'));
 assert.ok(css.includes('hhEntryQiblaPhotoPulse'));
 assert.ok(css.includes('hhEntryQiblaDialPulse'));
 assert.ok(css.includes('hhEntryFeatureSnap .38s'));
 assert.ok(entryOrbitPoint(0,5,"shop").y!==16);
 assert.ok(css.includes("max-width:34%;width:34%"));
 assert.ok(css.includes("@container(max-width:230px)"));
 assert.ok(gate.includes('className="hhEntryStatusRow"'));
});
test("closed entrance paints an opaque viewport, hides mounted Home and reveals only after Enter",()=>{
 const gate=read("app/search/HomeIntroBoundary.tsx"),css=read("app/search/hudhud-entry.css");
 assert.ok(gate.includes("createPortal(<section"));
 assert.ok(gate.includes("setPortalTarget(document.body)"));
 assert.ok(gate.includes('data-hudhud-entry-open","true"'));
 assert.ok(gate.includes('root.removeAttribute("data-hudhud-entry-open")'));
 assert.ok(gate.includes("setRevealed(true);setOpen(false)"));
 assert.ok(gate.includes('inert={open||undefined}'));
 assert.ok(css.includes('.hhEntryHost[data-ready=false]>.hhEntryHome{visibility:hidden!important;opacity:0!important;'));
 assert.ok(css.includes('height:100dvh;background:var(--gate-bg)'));
 assert.ok(css.includes('data-entered=true]>.hhEntryHome{animation:hhEntryHomeReveal'));
 assert.ok(css.includes('html[data-hudhud-entry-open=true] body'));
 assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'));
});

test("Qibla focus collapses and unlocks the other destinations, with independently floating transparent icons",()=>{
 const gate=read("app/search/HomeIntroBoundary.tsx"),orbit=read("app/search/HomeEntryOrbitMenu.tsx"),css=read("app/search/hudhud-entry.css"),player=read("app/search/HomeEntryPromoDock.tsx");
 assert.ok(gate.includes("setNavigationFocused(true);direction.enable()"));
 assert.ok(gate.includes("releaseDirection();return"));
 assert.ok(gate.includes("setNavigationFocused(false);setQiblaPrompt(false)"));
 assert.ok(gate.includes("focused={navigationFocused}"));
 assert.ok(orbit.includes('focused&&item.id!=="kaaba"'));
 assert.ok(orbit.includes('data-collapsed={hidden} disabled={hidden}'));
 assert.ok(css.includes('button[data-collapsed=true]'));
 assert.ok(css.includes("hhEntryOrbitFloat"));
 assert.ok(orbit.includes("--float-time"));
 assert.ok(!gate.includes("setAdActive(true)"));
 assert.ok(gate.includes("setAdActive(false);setAdLeaving(false);return false"));
 assert.ok(!gate.includes("<HomeEntryPromoDock"));assert.ok(gate.includes('className="hhEntryWatchAdAction"'));
 assert.ok(gate.includes('src="/videos/1muslim-commercial.mp4"'));
});


test("one welcome orb, no completed-answer overlays, and normal transport remains available",()=>{
 const gate=read("app/search/HomeIntroBoundary.tsx"),css=read("app/search/hudhud-entry-commercial.css");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.equal((gate.match(/<HudHudNanoOrb\b/g)||[]).length,1);
 assert.ok(!gate.includes("hhEntryIntroOrb"));
 assert.ok(gate.includes("data-single-orb={introActive&&!adLeaving}"));
 assert.ok(gate.includes('className="hhEntryWordmark"'));
 assert.ok(gate.includes("speaking={introSpeaking} soundLevel={introEnergy}"));
 assert.ok(gate.includes("detail.fraction>=.5||detail.finished"));
 assert.ok(gate.includes("onEnded={()=>setWatchAd(false)}"));
 assert.ok(gate.includes("onClick={activateDirection}"));
 assert.ok(css.includes("grid-template-rows:minmax(0,0fr) minmax(0,1fr)"));
 assert.ok(css.includes("grid-row:2;grid-column:1"));
 assert.ok(!css.includes("hhEntryIntroOrb"));
 assert.ok(!stack.includes('className="hhRecap"'));
 assert.ok(!stack.includes("Tap to ask another question"));
 assert.ok(stack.includes("!hasReply&&!completed&&idleDeck&&!welcomeActive"));
 assert.ok(stack.includes("<HudHudCanvasMicCue"));
 assert.ok(stack.includes('data-topic-placeholder="true"'));assert.ok(stack.includes("Retry topic image search"));assert.ok(!stack.includes("Verified image unavailable"));
 assert.ok(stack.includes("<HudHudDualMedia"));
 assert.ok(stack.includes("<HudHudPaneControls"));
 assert.ok(stack.includes('className="shcNarrationControl"'));
 assert.ok(!read("app/search/hudhud-adaptive.css").includes(".hhRecap"));
 assert.ok(!read("app/search/hudhud-pane-exchange.ts").includes(".hhRecap"));
});
