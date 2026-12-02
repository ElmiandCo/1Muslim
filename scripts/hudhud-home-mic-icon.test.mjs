import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=(file)=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const css=read("app/search/search-home-editorial-fit.css");
const page=read("app/search/SearchMemberHome.tsx");

test("HudHud home send button remains the exact same working form submit",()=>{
 assert.match(page,/<form className=\{"smhSearchForm"[\s\S]*?onSubmit=\{submit\}/);
 assert.match(page,/<button className="smhSubmit" type="submit" disabled=\{!search\.trim\(\)\|\|thinking\}/);
 assert.match(page,/const submit=\(e:FormEvent<HTMLFormElement>\)=>\{e\.preventDefault\(\);runQuestion\(search,"search"\)\}/);
 assert.match(page,/aria-label=\{awaitingConfirmation\?"Confirm your spoken answer and send to HudHud":"Ask HudHud"\}/);
 assert.match(css,/\.smhPage\.smhEditorialFit \.smhSearchForm \.smhSubmit\{/);
 assert.match(css,/\.smhPage\.smhEditorialFit \.smhSearchForm \.smhSubmit::before\{/);
});

test("mic artwork remains 22px inside the original 35px send arrow box",()=>{
 const base=read("app/search/search-member-home.css");
 assert.match(base,/\.smhSubmit\{display:grid;place-items:center;flex:0 0 35px;width:35px;height:35px/);
 assert.match(css,/font-size:0!important/);
 assert.match(css,/width:22px;height:22px;flex:0 0 22px/);
 assert.match(css,/data:image\/svg\+xml/);
 assert.match(css,/-webkit-mask:url/);
 assert.match(css,/mask:url/);
 assert.doesNotMatch(css,/\.smhSubmit\s*\{[^}]*cursor:pointer/);
});

test("mic communicates states with tasteful animation, not fake recording permissions",()=>{
 assert.match(css,/:has\(\.smhVoiceLineListening\) \.smhSearchForm \.smhSubmit/);
 assert.match(css,/\.smhSearchForm\.smhReadyToSend \.smhSubmit/);
 assert.match(css,/\.smhSearchForm:focus-within \.smhSubmit:not\(:disabled\)/);
 assert.match(css,/@keyframes smhMicIconEnter/);
 assert.match(css,/@keyframes smhMicSoftGlow/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/@media\(forced-colors:active\)/);
 assert.match(css,/\.smhSearchForm>\.dsHudHudIdleHint\{display:none!important\}/);
 assert.match(page,/onToggleMic=/);
 // The styled submit button does NOT request the microphone or change voice consent.
 assert.match(page,/const toggleMic=\(\)=>\{/);
 assert.match(page,/setPaused\(true\);stopRecognition\(\)/);
});
