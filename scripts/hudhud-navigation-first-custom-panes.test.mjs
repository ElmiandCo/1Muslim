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
 assert.ok(gate.includes('if(!navigationStarted&&selectedTopic==="kaaba"){activateDirection();return}'));
 assert.ok(gate.includes('if(selectedTopic!=="kaaba"||captured){launchTopic(selectedTopic);return}'));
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
