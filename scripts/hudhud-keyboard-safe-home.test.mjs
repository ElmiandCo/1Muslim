import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {HUDHUD_HOME_EDITABLE_SELECTOR,hudHudHomeEntryFocused} from "../app/lib/hudhud-home-keyboard.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("only Home search and editable name focus locks cards before iPhone keyboard animates",()=>{
 assert.equal(hudHudHomeEntryFocused(null),false);
 assert.equal(hudHudHomeEntryFocused(undefined),false);
 assert.match(HUDHUD_HOME_EDITABLE_SELECTOR,/\.smhSearchForm input/);
 assert.match(HUDHUD_HOME_EDITABLE_SELECTOR,/\.smhNameDialog input/);
 assert.equal(hudHudHomeEntryFocused({matches:selector=>selector.includes(".smhSearchForm input")}),true);
 assert.equal(hudHudHomeEntryFocused({matches:selector=>selector.includes(".smhNameDialog input")}),true);
 assert.equal(hudHudHomeEntryFocused({matches:()=>false}),false);
});
test("Safari keyboard focus freezes original stage height and never changes saved drag coordinates",()=>{
 const hook=read("app/components/useHudHudCardPositions.ts");
 assert.match(hook,/document\.addEventListener\("focusin",onFocus,true\)/);
 assert.match(hook,/document\.addEventListener\("focusout",onBlur,true\)/);
 assert.match(hook,/window\.visualViewport\?\.addEventListener\("resize",onViewport\)/);
 assert.match(hook,/root\.style\.setProperty\("--hld-keyboard-stage-height",Math\.round\(height\)\+"px"\)/);
 assert.match(hook,/root\.dataset\.keyboardLocked="true"/);
 assert.match(hook,/if\(element\.dataset\.keyboardLocked==="true"\|\|homeInputFocused\(\)\)return/);
 assert.match(hook,/if\(root\.dataset\.keyboardLocked==="true"\|\|homeInputFocused\(\)\)return/);
 assert.match(hook,/root\.removeAttribute\("data-keyboard-locked"\)/);
 assert.match(hook,/root\.style\.removeProperty\("--hld-keyboard-stage-height"\)/);
 assert.match(hook,/removeEventListener\("focusin",onFocus,true\)/);
 assert.match(hook,/removeEventListener\("focusout",onBlur,true\)/);
 assert.match(hook,/if\(homeInputFocused\(\)\)\{lock\(\);return\}/);
 assert.match(hook,/current>=originalViewportHeight-65/);
 assert.match(hook,/performance\.now\(\)-releaseStartedAt<1100/);
 assert.doesNotMatch(hook,/setPositions\(zero\(\)\).*onFocus/s);
});
test("search and mic toolbar remain above photo without stealing photo gestures elsewhere",()=>{
 const css=read("app/search/search-member-home.css");
 const hook=read("app/components/useHudHudCardPositions.ts");
 assert.match(css,/\.smhPage\.dsPage\.dsHomeMode \.smhResponseSpace\s*\{\s*z-index:1;isolation:isolate/);
 assert.match(css,/\.smhPage\.dsPage\.dsHomeMode \.smhWelcome\s*\{\s*z-index:20/);
 assert.match(css,/\.smhPage\.dsPage\.dsHomeMode \.smhWelcome \.hhrPanel\s*\{\s*z-index:31/);
 assert.match(css,/\.shcStableRoot\[data-keyboard-locked="true"\]\s*\{\s*height:var\(--hld-keyboard-stage-height\)!important/);
 assert.match(hook,/hudHudClampCardToViewport\(/);
 assert.match(hook,/hudHudShouldDragPhoto\(/);
 assert.match(hook,/onPointerDown:start,onPointerMove:move,onPointerUp:finish/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
