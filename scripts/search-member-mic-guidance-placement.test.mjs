import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("member microphone instruction is rendered above search, beside Say anything",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const row=home.indexOf('<div className="smhHeardRow">');
 const guidance=home.indexOf('className="smhMicGuidance"');
 const menu=home.indexOf("<HudHudHeardReview compactHomeMenu");
 const search=home.indexOf('<form className={"smhSearchForm"');
 assert.ok(row>=0&&guidance>row&&menu>guidance&&search>menu,"instruction and menu precede Search");
 const below=home.slice(search);
 assert.doesNotMatch(below,/Yes, enable HudHud microphone/);
  assert.match(home,/onClick=\{ensureMicListening\}/);
  assert.match(home,/Yes, enable HudHud microphone/);
 assert.match(home,/voiceError&&!voiceNeedsTap\?/);
 assert.ok(home.indexOf('button type="button" className={"smhMicGuidance smhError')<search,"actionable voice error above Search");
});

test("responsive guidance fits the existing member menu row; guest design stays unchanged",()=>{
 const css=read("app/search/search-member-home.css");
 const guest=read("app/search/SearchGuestLanding.tsx");
 assert.match(css,/\.smhPage\.smhEditorialFit:not\(\.smhGuestMemberParity\) \.smhWelcome \.smhHeardRow\{/);
 assert.match(css,/\.smhHeardRow \.smhMicGuidance\{/);
 assert.match(css,/flex:1 1 auto;min-width:0/);
 assert.match(css,/overflow-wrap:break-word/);
 assert.match(css,/@media\(max-width:650px\)/);
 assert.doesNotMatch(guest,/smhMicGuidance/);
});
