import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const controls=read("app/components/HudHudGameControls.tsx");
const canvas=read("app/components/SharedGameLobby.tsx");
const card=read("app/search/SearchHudHudCardStack.tsx");
const css=read("app/search/search-hudhud-game-stage.css");

test("brand morph stays in existing photo card and waits for WebGL first frame",()=>{
 assert.match(card,/className="shcPhotoFloat"/);
 assert.match(card,/className="shcGameIntro"/);
 assert.doesNotMatch(card,/createPortal/);
 assert.match(css,/\.shcPhotoFloat>\.shcGameIntro\{position:absolute;inset:0/);
 assert.doesNotMatch(css,/\.shcGameIntro\{position:fixed/);
 assert.match(card,/hudhudGamePhase==="closing"/);
 assert.match(card,/setHudHudGamePhase\("revealing"\)/);
 assert.match(card,/onSceneReady=\{\(\)=>setGameSceneReady\(true\)\}/);
});
test("Boost, one-tap Blaster, analog, and small exit X mimic original 3 pricing buttons",()=>{
 assert.match(controls,/<Action label="Boost" icon="⚡" action="boost"\/>/);
 assert.match(controls,/<Action label="Blaster" icon="✦" action="fire"\/>/);
 assert.match(controls,/shcGameAnalogTile/);
 assert.match(controls,/className="shcGameExit"/);
 assert.match(controls,/aria-pressed=\{action==="boost"\?selected:undefined\}/);
 assert.match(controls,/shcGameTierSelected/);
 assert.doesNotMatch(controls,/<Action label="Shield"|<Action label="Hand"|shcGameAltitudeTile|<Hold label=/);
 assert.match(css,/\.shcGameTierButton\{/);
 assert.match(css,/background:rgba\(250,252,253,\.92\);color:#324950/);
 assert.match(css,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});
test("embedded joystick still moves proportionally, and touch controls are in game canvas",()=>{
 assert.match(controls,/gameAnalogVector\(event\.clientX/);
 assert.match(controls,/onPointerCancel=\{finish\} onLostPointerCapture=\{finish\}/);
 assert.match(controls,/sendHudHudGameControl\(\{type:"analog",x:0,y:0,active:false\}\)/);
 assert.match(canvas,/embeddedAnalogActive\.current=payload\.active/);
 assert.match(canvas,/stickPointer\.current!==null\|\|\(embedded&&embeddedAnalogActive\.current\)/);
 assert.match(canvas,/gameTouchIsSecondTap\(lastEmbeddedTap\.current/);
 assert.match(canvas,/gameTouchWasDrag\(touch\.startX/);
 assert.match(canvas,/onPointerUp=\{up\} onPointerCancel=\{cancel\} onLostPointerCapture=\{cancel\}/);
 assert.match(canvas,/embeddedFlightDescending\.current=true/);
 assert.match(canvas,/sceneReadyCallback\.current\?\.\(\)/);
});
test("flight coach appears at ten seconds and the successful hold gets a second lesson",()=>{
 assert.match(card,/window\.setTimeout\(\(\)=>\{\s*if\(!gameHasFlown\.current\)setGameTouchCoach\("first-hint"\);\s*\},10000\)/);
 assert.match(card,/gameTouchCoach==="first-hint"\?"Tap to jump · double-tap and HOLD to fly"/);
 assert.match(card,/gameTouchCoach==="takeoff"\?"You’re flying!/);
 assert.match(card,/onFlightTutorialStep=\{onFlightTutorialStep\}/);
});
test("exit interpolates exact old Home pricing height and rows before removing game state",()=>{
 assert.match(card,/const gameShowing=hudhudGamePhase!=="off"/);
 assert.match(card,/\{!isAnswerMode&&<nav className="shcTierChooser"/);
 assert.match(card,/\{gameShowing&&<HudHudGameControls onExit=\{exitGame\}/);
 assert.match(css,/\.shcStableRoot\[data-hudhud-game="closing"\]>.shcStack>.shcTierChooser/);
 assert.match(css,/shcPricingCardsReturn/);
 assert.match(css,/transition:grid-template-rows 1\.25s/);
 assert.match(css,/\[data-hudhud-game="closing"\]>.shcStack\{\s*grid-template-rows:minmax\(190px,1fr\) 64px 148px/);
});
