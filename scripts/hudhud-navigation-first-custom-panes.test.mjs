import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {paneShareFromPinch,nextPaneSplit} from "../app/search/hudhud-pane-camera.ts";
import {rotatedDock,nearestDock} from "../app/search/useHudHudControlDock.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("both panes resize continuously with a bounded complementary share",()=>{
 assert.equal(paneShareFromPinch(50,1.5,"top"),75);
 assert.equal(paneShareFromPinch(50,.5,"top"),25);
 assert.equal(paneShareFromPinch(50,1.5,"bottom"),25);
 assert.equal(paneShareFromPinch(50,.5,"bottom"),75);
 assert.equal(paneShareFromPinch(50,2,"top"),80);
 assert.equal(paneShareFromPinch(50,2,"bottom"),20);
 assert.equal(nextPaneSplit(false,"top"),75);assert.equal(nextPaneSplit(false,"bottom"),25);assert.equal(nextPaneSplit(true,"top"),50);
});
test("first orb action is independent of the microphone, and uses the real orb",()=>{
 const gate=read("app/search/HomeIntroBoundary.tsx");
 assert.ok(gate.includes('import HudHudNanoOrb from "../components/HudHudNanoOrb"'));
 assert.ok(gate.includes('if(selectedTopic==="kaaba"){'));
 assert.ok(gate.includes('if(captured){launchTopic("kaaba");return}'));
 assert.ok(gate.includes('aria-label="Enter Home" onClick={enter}'));
 assert.ok(gate.includes("<HudHudNanoOrb listening="));
});
test("pane gestures have a single owner and preserve logical swap",()=>{
 const cam=read("app/search/hudhud-pane-camera.ts"),media=read("app/search/hudhud-media-gestures.ts"),css=read("app/search/hudhud-dual-home.css");
 assert.ok(cam.includes('root.dispatchEvent(new Event("hudhud:split-pinch-start"))'));
 assert.ok(media.includes('host.addEventListener("hudhud:split-pinch-start"'));
 assert.ok(cam.includes("toggleUserSplit(pane)"));
 assert.ok(css.includes("calc(100% - var(--hh-user-split,50%))"));
 assert.ok(css.includes("--gap:6px"));
 assert.ok(css.includes("object-fit:cover!important"));
});
test("both control surfaces have four edge docks, pointer capture, accessible keyboard moves and longer visibility",()=>{
 const hook=read("app/search/useHudHudControlDock.ts"),pane=read("app/search/HudHudPaneControls.tsx"),media=read("app/search/HudHudMediaControls.tsx"),css=read("app/search/hudhud-control-dock.css"),layer=read("app/components/HudHudLayeredPresentation.tsx");
 assert.ok(hook.includes('["bottom","left","top","right"]'));assert.ok(hook.includes("setPointerCapture(event.pointerId)"));
 assert.ok(hook.includes('ArrowUp:"top"'));assert.ok(hook.includes("rotatedDock"));
 assert.ok(pane.includes('useHudHudControlDock("mic"'));assert.ok(pane.includes('useHudHudControlDock("presentation"'));
 assert.ok(media.includes('useHudHudControlDock("media"'));
 assert.ok(media.includes("setVisible(false), 3000"));assert.ok(layer.includes("setTransportVisible(false)},2000"));
 assert.ok(css.includes("background:transparent!important"));assert.ok(css.includes("rotate(var(--hh-dock-angle,90deg))"));
});

test("dock edges snap and rotate in quarter turns",()=>{
 assert.equal(nearestDock(.5,.94),"bottom");assert.equal(nearestDock(.04,.5),"left");
 assert.equal(nearestDock(.5,.03),"top");assert.equal(nearestDock(.96,.5),"right");
 assert.equal(rotatedDock("bottom",90),"left");assert.equal(rotatedDock("bottom",180),"top");
 assert.equal(rotatedDock("bottom",270),"right");assert.equal(rotatedDock("bottom",360),"bottom");
 assert.equal(rotatedDock("right",-90),"top");
});

import {parseHudHudLocalAction} from "../app/lib/hudhud-member-actions.ts";
test("owner screenshot: explicit 1News and Quran app commands use the real closed route allowlist",()=>{
 for(const q of ["open 1News","Open One News","HudHud, please open 1News","could you open the newsroom page?"]){
  assert.deepEqual(parseHudHudLocalAction(q),{kind:"navigate",href:"/qibla/newsroom"},q);
 }
 for(const q of ["open the Qur’an","open Quran app","open Quran reader"]){
  assert.deepEqual(parseHudHudLocalAction(q),{kind:"navigate",href:"/quran-library"},q);
 }
 assert.deepEqual(parseHudHudLocalAction("switch to Pulse"),{kind:"navigate",href:"/pulse"});
 assert.deepEqual(parseHudHudLocalAction("open Messenger"),{kind:"navigate",href:"/messages"});
 assert.deepEqual(parseHudHudLocalAction("open DeepWatch"),{kind:"navigate",href:"/deepwatch"});
 for(const q of ["what is 1News","open https://evil.example","open 1News/article","open Quran 2:255","open Messenger thread Alice"]){assert.equal(parseHudHudLocalAction(q),null,q)}
 assert.match(read("app/qibla/newsroom/page.tsx"),/1News/);
 for(const path of ["app/search/SearchGuestHudHudHome.tsx","app/search/SearchMemberHome.tsx"]){assert.match(read(path),/parseHudHudLocalAction\(/)}
});
test("expanded conversation keeps its upper visual and dismisses only overlay chrome",()=>{
 const shelf=read("app/search/HudHudSpeechShelf.tsx"),cam=read("app/search/hudhud-pane-camera.ts"),css=read("app/search/search-hudhud-speech-shelf.css");
 assert.ok(shelf.includes('onClick={toggleConversation}'));
 assert.ok(shelf.includes("onClick={dismissOverlay}"));
 assert.ok(shelf.includes("data-inline-reading={inlineReading}"));
 const dismiss=shelf.match(/const dismissOverlay=\(\)=>\{([\s\S]*?)\n \};/)?.[1];assert.ok(dismiss);assert.match(dismiss,/setInlineReading\(true\)/);assert.doesNotMatch(dismiss,/setMode|setDragHeight|dispatchEvent|scrollTo|\.scrollTop|reset\(/);
 assert.ok(shelf.includes('target.closest(".shcSpeechHistory")'));
 assert.ok(cam.includes('setUserSplit(nextPaneSplit(false,"bottom"),"expanded")'));
 assert.ok(cam.includes('root.addEventListener("hudhud:toggle-conversation-pane",toggleConversationPane)'));
 assert.ok(cam.includes('root.removeEventListener("hudhud:toggle-conversation-pane",toggleConversationPane)'));
 assert.ok(shelf.includes('child.inert=mode==="hidden"'));
 assert.ok(css.includes('inset:0 0 auto auto!important'));
 assert.ok(css.includes('background:#4c5960!important'));
 assert.ok(shelf.includes('new CustomEvent("hudhud:restore-chat-split",{detail:mode})'));
 assert.ok(cam.includes('root.addEventListener("hudhud:restore-chat-split",restoreChatEvent)'));
 assert.ok(cam.includes('root.removeEventListener("hudhud:restore-chat-split",restoreChatEvent)'));
 assert.ok(cam.includes('delete root.dataset.focusPane;clearUserSplit();'));
 assert.ok(css.includes('grid-template-rows:minmax(0,38fr) 6px minmax(0,62fr)!important'));
 assert.ok(css.includes('grid-area:1/1/2/2!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important'));
 assert.ok(css.includes('grid-template-columns:minmax(0,38fr) 6px minmax(0,62fr)!important'));
 assert.ok(css.includes('width:44px;height:44px'));
 assert.doesNotMatch(shelf,/conversation\.reset|onReset\(|getUserMedia|SpeechRecognition/);
});

import {desktopDockTarget} from "../app/search/hudhud-desktop-docking.ts";
test("desktop drop intent snaps to full top, compact bottom right and freely aligned in-between zones",()=>{
 assert.deepEqual(desktopDockTarget(.91,.1),{mode:"stack",slot:"top",width:100,start:1,align:"center"});
 assert.deepEqual(desktopDockTarget(.9,.9),{mode:"stack",slot:"bottom",width:56,start:45,align:"right"});
 assert.equal(desktopDockTarget(.04,.5).mode,"side");assert.equal(desktopDockTarget(.96,.5).slot,"bottom");
 const mid=desktopDockTarget(.67,.65);assert.equal(mid.mode,"stack");assert.ok(mid.width>=56&&mid.width<=100);assert.ok(mid.start>=1&&mid.start+mid.width<=101);
 const controls=read("app/search/DesktopWorkspaceControls.tsx"),gestures=read("app/search/hudhud-media-gestures.ts");
 assert.ok(controls.includes('root.addEventListener("hudhud:desktop-dock",dock)'));assert.ok(gestures.includes('new CustomEvent("hudhud:desktop-dock"'));assert.ok(controls.includes('other logical pane keeps its previous shape'));
});
test("only successful audible pane exchanges emit a quiet cue; no recording or narration restart",()=>{
 const cue=read("app/search/hudhud-pane-chirp.ts"),media=read("app/search/HudHudDualMedia.tsx");
 assert.ok(cue.includes("hudHudVoiceEnabled()"));assert.ok(cue.includes("hudHudSpeakerOptedIn()"));assert.doesNotMatch(cue,/getUserMedia|SpeechRecognition|HOME_ENTRY_NARRATE/);
 assert.ok(media.includes("if(duration>0&&props.speakerOn!==false)hudHudPaneChirp()"));assert.ok(media.includes('transfer("top",undefined,true,720)'));
});
