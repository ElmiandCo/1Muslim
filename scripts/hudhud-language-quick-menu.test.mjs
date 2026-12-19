import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudQuickMenuPosition,HUDHUD_QUICK_LANGUAGE_MENU_WIDTH,HUDHUD_QUICK_LANGUAGE_MENU_HEIGHT} from "../app/lib/hudhud-language-quick-menu.ts";

const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const menu=source("app/components/HudHudLanguageQuickMenu.tsx");
const css=source("app/components/hudhud-language-quick-menu.css");

test("popup sits 6px below the highlighted HudHud label without changing Home layout",()=>{
 assert.deepEqual(hudHudQuickMenuPosition({left:32,top:947,bottom:971},{width:832,height:1800}),{left:32,top:977});
 assert.equal(HUDHUD_QUICK_LANGUAGE_MENU_WIDTH,196);
 assert.equal(HUDHUD_QUICK_LANGUAGE_MENU_HEIGHT,148);
 assert.match(menu,/createPortal\(/);
 assert.match(css,/position:fixed/);
});
test("popup is kept on screen near the edge of an iPhone viewport",()=>{
 const p=hudHudQuickMenuPosition({left:355,top:500,bottom:526},{width:390,height:844});
 assert.ok(p.left>=8 && p.left+196<=382);
 assert.equal(p.top,532);
});
test("popup flips above its trigger when close to bottom of the viewport",()=>{
 const p=hudHudQuickMenuPosition({left:16,top:745,bottom:765},{width:390,height:844});
 assert.equal(p.top,591);
});
test("very narrow screens use bounded coordinates rather than negative left",()=>{
 const p=hudHudQuickMenuPosition({left:-900,top:-70,bottom:-40},{width:240,height:300});
 assert.ok(p.left>=8&&p.top>=8);
});
test("tiny two-choice menu honors user request: English OR Arabic only",()=>{
 assert.match(menu,/role="radiogroup"/);
 assert.match(menu,/data-hudhud-lang="en"/);
 assert.match(menu,/data-hudhud-lang="ar"/);
 assert.match(menu,/>English</);
 assert.match(menu,/>العربية</);
 assert.doesNotMatch(menu,/data-hudhud-lang="auto"/);
});
test("menu reuses Home's existing device-local voice preference and event, no new request",()=>{
 assert.match(menu,/setHudHudLanguage\(value\)/);
 assert.match(menu,/HUDHUD_LANGUAGE_EVENT/);
 assert.match(menu,/hudHudLanguage\(\)/);
 assert.doesNotMatch(menu,/fetch\(|localStorage|MediaRecorder|getUserMedia|speechSynthesis|router\.push/);
});
test("outside tap and small X close while selecting a language stays open",()=>{
 assert.match(menu,/document\.addEventListener\("pointerdown",outside,true\)/);
 assert.match(menu,/document\.removeEventListener\("pointerdown",outside,true\)/);
 assert.match(menu,/menu\.current\?\.contains\(node\)/);
 assert.match(menu,/trigger\.current\?\.contains\(node\)/);
 assert.match(menu,/Close language settings/);
 assert.match(menu,/onClick=\{\(\)=>close\(true\)\}/);
 assert.match(menu,/Owner wants the tiny selector to remain until outside tap or X/);
});
test("keyboard Escape/arrow keys and accessible language controls",()=>{
 assert.match(menu,/aria-haspopup="dialog"/);
 assert.match(menu,/aria-expanded=\{open\}/);
 assert.match(menu,/aria-checked=\{language==="en"\}/);
 assert.match(menu,/aria-checked=\{language==="ar"\}/);
 assert.match(menu,/event\.key==="Escape"/);
 assert.match(menu,/ArrowDown/);
 assert.match(menu,/focus\(\)/);
 assert.match(css,/:focus-visible/);
 assert.match(css,/forced-colors:active/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("no unrelated photos, prices, cards, microphone controls or source metadata are edited",()=>{
 for(const needle of [".shcPhotoEntrance",".shcTierChooser",".shcMemberRate","Stripe","Supabase","onCommandCenterTap"]){
  assert.doesNotMatch(css,new RegExp(needle.replaceAll(".","\\.")));
 }
 assert.match(menu,/e\.g\. <HudHudLanguageQuickMenu label=\{status\}\/>/);
});
