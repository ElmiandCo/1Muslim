import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("HudHud mic and speaker have independent accessible controls with clear SVG icons",()=>{
 const ui=read("app/components/HudHudHeardReview.tsx");
 const css=read("app/components/hudhud-heard-review.css");
 assert.match(ui,/className="hhrAction hhrActionMic" onClick=\{onToggleMic\}/);
 assert.match(ui,/aria-pressed=\{listening\} aria-label=\{listening\?"Pause microphone":"Start microphone"\}/);
 assert.match(ui,/className="hhrAction hhrActionVoice" onClick=\{onToggleVoice\}/);
 assert.match(ui,/aria-pressed=\{voiceOn\} aria-label=\{voiceOn\?"Mute HudHud's voice":"Enable HudHud's voice"\}/);
 assert.match(ui,/<svg viewBox="0 0 24 24"/);
 assert.match(ui,/>\{listening\?"Pause mic":"Start mic"\}<\/span>/);
 assert.match(ui,/>\{voiceOn\?"Voice on":"Voice off"\}<\/span>/);
 assert.match(css,/\.hhrPanel \.hhrControlRow\{\s*display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.hhrPanel \.hhrActionVoice\[aria-pressed="true"\]\{/);
 assert.match(css,/\.hhrPanel \.hhrActionStop\{grid-column:1\/-1/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test("member speech card is ABOVE sibling media overlay for either front state",()=>{
 const root=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-cards.css");
 assert.match(root,/className="shcStableRoot" data-card-drag-enabled/);
 assert.match(root,/data-front=\{drag\.front\}/);
 assert.match(root,/className="shcVoiceEntrance"/);
 assert.match(root,/className="shcStoryOverlay"/);
 assert.match(css,/data-command-passage="true"\]\[data-presenting="true"\]\[data-front="media"\]>.shcStack,[\s\S]*?z-index:5;/);
 assert.match(css,/data-command-passage="true"\]\[data-presenting="true"\]>.shcStack\{[\s\S]*?z-index:8!important/);
 assert.match(css,/data-command-passage="true"\]\[data-presenting="true"\]>.shcStoryOverlay\{\s*z-index:3!important/);
 assert.match(css,/data-command-passage="true"\]\[data-presenting="true"\]>.shcStack>.shcVoiceEntrance\{[\s\S]*?z-index:35!important/);
 assert.match(css,/\.smhPage\.smhEditorialFit \.shcStableRoot \.hldDeck \.hldText\{\s*z-index:10!important/);
 assert.match(css,/\.smhPage\.smhEditorialFit \.shcStableRoot \.hldDeck \.hldMedia\{\s*z-index:2!important/);
});

test("only a short tap on member text grip triggers 1-second fading highlight",()=>{
 const hook=read("app/components/useHudHudCardPositions.ts");
 const css=read("app/search/search-magnetic-home.css");
 assert.match(hook,/const pulseTextGrip=\(button:HTMLButtonElement\)=>\{/);
 assert.match(hook,/if\(button\.closest<HTMLElement>\("\.shcStableRoot"\)\?\.dataset\.magneticHome!=="true"\)return/);
 assert.match(hook,/kind==="text"&&event\.type==="pointerup"&&moved<10/);
 assert.match(hook,/if\(event\.detail===0\)pulseTextGrip/);
 assert.match(hook,/event\.animationName==="shcTextGripTapFade"/);
 assert.match(css,/\.hldDragGrip\.hldGripTapReturn::after\{/);
 assert.match(css,/animation:shcTextGripTapFade 1s ease-out both/);
 assert.match(css,/@keyframes shcTextGripTapFade\{\s*0%\{opacity:1\}\s*100%\{opacity:0\}/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
