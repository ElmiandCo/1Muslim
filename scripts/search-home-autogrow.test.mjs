import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {HOME_SEARCH_MIN_HEIGHT,HOME_SEARCH_MAX_HEIGHT,homeSearchComposerHeight,homeSearchLift,homeSearchEnterSubmits} from "../app/search/home-search-composer.ts";

const member=readFileSync(new URL("../app/search/SearchMemberHome.tsx",import.meta.url),"utf8");
const css=readFileSync(new URL("../app/search/search-home-autogrow.css",import.meta.url),"utf8");

test("Home search stays compact for one line and grows to content up to viewport-aware cap",()=>{
 assert.equal(HOME_SEARCH_MIN_HEIGHT,40);
 assert.equal(HOME_SEARCH_MAX_HEIGHT,240);
 assert.equal(homeSearchComposerHeight(20,700),40);
 assert.equal(homeSearchComposerHeight(110,700),110);
 assert.equal(homeSearchComposerHeight(320,700),240);
 assert.equal(homeSearchComposerHeight(700,300),144);
 assert.equal(homeSearchComposerHeight(Number.NaN,500),40);
 assert.equal(homeSearchComposerHeight(-10,500),40);
 assert.equal(homeSearchComposerHeight(500,200),100);
 assert.equal(homeSearchLift(40),0);
 assert.ok(homeSearchLift(120)>0);
 assert.ok(homeSearchLift(500)<=30);
});
test("mobile Return creates line; desktop Enter submits; Shift+Enter and IME never submit",()=>{
 assert.equal(homeSearchEnterSubmits("Enter",false,false,true),true);
 for(const args of [["Enter",true,false,true],["Enter",false,true,true],["Enter",false,false,false],["a",false,false,true]]){
  assert.equal(homeSearchEnterSubmits(...args),false,JSON.stringify(args));
 }
});
test("personalized homepage search uses a multiline composer and resizes on speech/typing/viewport changes",()=>{
 assert.match(member,/import "\.\/search-home-autogrow\.css";/);
 assert.match(member,/const userInput=useRef<HTMLTextAreaElement>\(null\)/);
 assert.match(member,/<textarea ref=\{userInput\}/);
 assert.match(member,/rows=\{1\}/);
 assert.match(member,/maxLength=\{900\}/);
 assert.match(member,/onChange=\{e=>setSearch\(e\.target\.value\)\}/);
 assert.match(member,/homeSearchEnterSubmits/);
 assert.match(member,/window\.visualViewport\?\.addEventListener\("resize",resize\)/);
 assert.match(member,/window\.visualViewport\?\.removeEventListener\("resize",resize\)/);
 assert.match(member,/node\.style\.overflowY=node\.scrollHeight>height\+1\?"auto":"hidden"/);
 assert.match(member,/setComposerHeight\(old=>old===height\?old:height\)/);
 assert.match(member,/className="smhSubmit"/);
 assert.match(member,/data-expanded=\{composerHeight>58\?"true":"false"\}/);
 assert.match(member,/style=\{\{transform:"translateY\(-"\+homeSearchLift\(composerHeight\)\+"px\)"\}\}/);
 assert.doesNotMatch(member,/<input ref=\{userInput\}/);
});
test("smooth lift, multiline wrap, scroll cap, dark mode and reduced-motion are scoped",()=>{
 assert.match(css,/\.smhPage \.smhSearchForm\[data-expanded="true"\]/);
 assert.match(css,/transform:translateY/);
 assert.match(css,/transition:height/);
 assert.match(css,/overflow-wrap:anywhere;white-space:pre-wrap/);
 assert.match(css,/max-height:min\(240px,48dvh\)/);
 assert.match(css,/\.smhPage\.smhNight \.smhInputWrap textarea/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/transition:none!important/);
});
