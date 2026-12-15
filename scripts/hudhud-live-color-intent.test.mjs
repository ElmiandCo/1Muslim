import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 hudHudLiveColorCue,hudHudNextHeldColor,HUDHUD_NAMED_COLORS
} from "../app/lib/hudhud-live-color-intent.ts";
const read=(file)=>readFileSync(new URL("../"+file,import.meta.url),"utf8");

test("spoken color requests use exact CSS swatches without photographs",()=>{
 for(const [spoken,name,hex] of [
  ["red","red","#ff0000"],["red, red, red, red, red","red","#ff0000"],
  ["show me the color white","white","#ffffff"],
  ["show me the color black","black","#000000"],
  ["show me the color blue","blue","#0000ff"],
  ["Show me the colour GREEN","green","#008000"],
  ["change the background to yellow","yellow","#ffff00"],
  ["show the color purple","purple","#800080"],
  ["color orange","orange","#ffa500"],
  ["show me white, show me black, show me blue","blue","#0000ff"],
  ["red blue green","green","#008000"]
 ]){
  assert.equal(hudHudLiveColorCue(spoken)?.name,name,spoken);
  assert.equal(hudHudLiveColorCue(spoken)?.hex,hex,spoken);
 }
 assert.equal(HUDHUD_NAMED_COLORS.white,"#ffffff");
 assert.equal(HUDHUD_NAMED_COLORS.black,"#000000");
});

test("ordinary discussion of colored objects cannot hijack the media director",()=>{
 for(const spoken of [
  "Tell me about blue whales","I am feeling blue","What is the Red Sea?",
  "show me photos of red roses","show me a red panda","photos of yellow flowers",
  "We visited the White House","The sky is blue","my password is blue",
  "What is white privilege?","white shirts","show me an orange cat",
  "The red color is my favorite","how to paint cars blue"
 ]){
  assert.equal(hudHudLiveColorCue(spoken),null,spoken);
 }
});

test("color stage remains held during silence and unrelated interims",()=>{
 const initial=hudHudLiveColorCue("show me the color black");
 assert.equal(hudHudNextHeldColor(initial,"")?.name,"black");
 assert.equal(hudHudNextHeldColor(initial,"um, wait")?.name,"black");
 assert.equal(hudHudNextHeldColor(initial,"show me the color white")?.hex,"#ffffff");
});

test("color stage is a user-controlled accessible hold, not a carousel",()=>{
 const stage=read("app/components/HudHudLiveColorStage.tsx");
 const css=read("app/components/hudhud-live-color-stage.css");
 assert.match(stage,/onClick=\{\(\)=>\{const color=shown\.name;setShown\(null\);setPrevious\(null\);onExplore\(color\)\}\}/);
 assert.match(stage,/if\(!cue\)\{setShown\(null\);setPrevious\(null\);return;\}/);
 assert.doesNotMatch(stage,/fullscreen=true|hudLiveColorFullscreen/);
 assert.match(stage,/aria-label=\{"Tap to explore the color "/);
 assert.doesNotMatch(stage,/fetch\(|new Audio|SpeechRecognition|localStorage|sessionStorage/);
 assert.match(css,/position:absolute;inset:0/);
 assert.match(stage,/position:"absolute",inset:0,width:"100%",height:"100%"/);
 assert.match(css,/\.shcPhotoFloat:has\(> \.hudLiveColorStage\)/);
 assert.match(css,/contain:paint/);
 assert.match(css,/\.shcPhotoFloat > \.hudLiveColorStage\.hudLiveColorFullscreen/);
 assert.match(css,/position:absolute!important;inset:0!important/);
 assert.match(css,/border-radius:inherit/);
 assert.match(css,/shcPhotoFloat > \.hudLiveColorStage/);
 assert.doesNotMatch(css,/position:fixed|100dvh|100vh|100vw/);
 assert.match(css,/hudLiveColorAppear 250ms/);
 assert.match(css,/var\(--hud-live-previous\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(css,/background-image|url\(/);
});

test("requested solid colors stay inside the existing photo, preserving Home controls",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const composer=read("app/search/HudHudMessengerComposer.tsx");
 assert.match(home,/className="shcPhotoFloat"/);
 assert.match(home,/<HudHudLiveColorStage cue=\{heldColorCue\}/);
 assert.match(home,/setHeldColorCue\(privateConversation\?null:hudHudLiveColorCue\(question\)\)/);
 assert.equal((home.match(/<HudHudLiveColorStage/g)||[]).length,1);
 assert.match(home,/className="shcTierChooser"/);
 assert.match(home,/className="shcRestoredCommandDock"/);
 assert.match(composer,/aria-label="Open member Messenger with your unsent draft"/);
 assert.match(composer,/Switch HudHud to Arabic/);
});
