import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {hudHudAdaptiveScale} from "../app/lib/hudhud-adaptive-type.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("short-answer scale is bounded by actual word length and number",()=>{
 assert.equal(hudHudAdaptiveScale("Allah"),"solo");
 assert.equal(hudHudAdaptiveScale("One."),"solo");
 assert.equal(hudHudAdaptiveScale("Astaghfirullah"),"solo-long");
 assert.equal(hudHudAdaptiveScale("استغفرالله"),"solo-long");
 assert.equal(hudHudAdaptiveScale("Allah is One."),"brief");
 assert.equal(hudHudAdaptiveScale("HudHud can show a source-backed answer."),"compact");
 assert.equal(hudHudAdaptiveScale("X".repeat(80)),"standard");
 assert.equal(hudHudAdaptiveScale(""),"standard");
 assert.equal(hudHudAdaptiveScale("This is a very long explanation that includes many different sentences and enough text to exceed the compact display limit, so it has to remain readable in the existing text panel rather than becoming enormous."),"standard");
});
test("verified religious evidence never becomes cinematic one-word type",()=>{
 for(const context of ["narration","verse","hadith"])assert.equal(hudHudAdaptiveScale("Allah",context),"standard");
});
test("actual Home speech card keeps fixed design and separate scrollable emphasis",()=>{
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 const focus=read("app/hudhud/HudHudFocusStage.tsx");
 const focusCss=read("app/hudhud/hudhud-focus.css");
 assert.match(layered,/scene\?\.kind==="answer"\?"answer":"narration"/);
 assert.match(layered,/className="hldTextScroll" data-hud-reply-scale=\{answerScale\}/);
 assert.match(css,/overflow-y:auto;overscroll-behavior:contain/);
 assert.match(css,/data-hud-reply-scale="solo-long"/);
 assert.match(css,/font-size:clamp\(24px,6vw,34px\)/);
 assert.doesNotMatch(css,/39vw/);
 assert.match(focus,/hudHudAdaptiveScale\(clean\)/);
 assert.match(focusCss,/\.hudReplySoloLong/);
});
