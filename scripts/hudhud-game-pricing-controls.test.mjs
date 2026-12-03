import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const controls=read("app/components/HudHudGameControls.tsx");
const canvas=read("app/components/SharedGameLobby.tsx");
const card=read("app/search/SearchHudHudCardStack.tsx");
const css=read("app/search/search-hudhud-game-stage.css");

test("game brand transition is clipped to the existing IMAGE card, not a full-screen portal",()=>{
 assert.match(card,/className="shcPhotoFloat"/);
 assert.match(card,/className="shcGameIntro"/);
 assert.doesNotMatch(card,/createPortal/);
 assert.match(css,/\.shcPhotoFloat>\.shcGameIntro\{position:absolute;inset:0/);
 assert.doesNotMatch(css,/\.shcGameIntro\{position:fixed/);
 assert.match(card,/hudhudGamePhase==="closing"/);
 assert.match(card,/setHudHudGamePhase\("revealing"\)/);
 assert.match(card,/onSceneReady=\{\(\)=>setGameSceneReady\(true\)\}/);
});
test("action controls use 3 quiet white pricing-style tiles, left/right arrangement and small exit X",()=>{
 assert.match(controls,/shcGameActionTile/);
 assert.match(controls,/shcGameAnalogTile/);
 assert.match(controls,/shcGameAltitudeTile/);
 assert.match(controls,/className="shcGameExit"/);
 assert.doesNotMatch(controls,/<Hold label="Forward"|<Hold label="Backward"|<Hold label="Left"|<Hold label="Right"/);
 assert.match(css,/\.shcGameActionTile\{background:linear-gradient\(165deg,#ebf5fc,#e4f1fa\)/);
 assert.match(css,/\.shcGameTile\{display:flex/);
 assert.match(css,/grid-template-columns:minmax\(0,1\.42fr\)/);
});
test("the embedded joystick preserves proportional movement and release safety in existing worlds",()=>{
 assert.match(controls,/gameAnalogVector\(event\.clientX/);
 assert.match(controls,/onPointerCancel=\{finish\} onLostPointerCapture=\{finish\}/);
 assert.match(controls,/sendHudHudGameControl\(\{type:"analog",x:0,y:0,active:false\}\)/);
 assert.match(canvas,/embeddedAnalogActive\.current=payload\.active/);
 assert.match(canvas,/stickPointer\.current!==null\|\|\(embedded&&embeddedAnalogActive\.current\)/);
 assert.match(canvas,/sceneReadyCallback\.current\?\.\(\)/);
});
test("original pricing slides and Command Center are restored after exit",()=>{
 assert.match(card,/const gameShowing=hudhudGamePhase!=="off"/);
 assert.match(card,/\{!isAnswerMode&&<nav className="shcTierChooser"/);
 assert.match(card,/\{gameShowing&&<HudHudGameControls onExit=\{exitGame\}/);
 assert.match(css,/\.shcStableRoot\[data-hudhud-game="closing"\]>.shcStack>.shcTierChooser/);
 assert.match(css,/shcPricingCardsReturn/);
});
