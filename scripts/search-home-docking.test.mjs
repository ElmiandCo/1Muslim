import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("member Home replays dock on every route entry without replaying first-visit speech",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(home,/pendingGreeting\.current=fresh/);
 assert.match(home,/setArriving\(!reduced\(\)\)/);
 assert.doesNotMatch(home,/setArriving\(fresh&&!reduced\(\)\)/);
 assert.match(home,/hiddenSince\.current=Date\.now\(\)/);
 assert.match(home,/requestAnimationFrame\(\(\)=>\{/);
 assert.match(home,/setArriving\(false\)/);
 assert.match(home,/setArriving\(true\)/);
 assert.match(home,/if\(elapsed<500\|\|reduced\(\)\)return/);
 assert.match(home,/document\.addEventListener\("visibilitychange",onVisibility\)/);
 assert.match(home,/window\.addEventListener\("pageshow",onPageShow\)/);
 assert.match(home,/if\(!event\.persisted\|\|reduced\(\)\)return/);
});

test("name, search, and green listening status move together first",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const css=read("app/search/search-member-home.css");
 const name=read("app/search/SearchDraggableDisplayName.module.css");
 assert.ok(home.indexOf('<SearchDraggableDisplayName')<home.indexOf('className="smhSearchForm"'));
 assert.ok(home.indexOf('className="smhSearchForm"')<home.indexOf('className={"smhVoiceLine"'));
 assert.match(css,/\.smhPage\.dsPage\.dsHomeMode\.smhArriving \.smhWelcome\{\s*animation:smhUnifiedDock/);
 assert.match(css,/@keyframes smhUnifiedDock/);
 assert.match(css,/margin-top:clamp\(4px,\.9vh,10px\)/);
 assert.match(name,/height:clamp\(91px,12dvh,112px\)/);
 assert.match(name,/touch-action:none/);
 assert.doesNotMatch(css,/\.smhExplore\s*\{[^}]*position:fixed/);
});

test("presentation photo glides at 500ms and narration follows at 720ms",()=>{
 const css=read("app/search/search-member-home.css");
 assert.match(css,/\.smhPage\.dsPage\.dsHomeMode\.smhArriving \.shcStack\[data-has-reply="false"\] \.shcPhotoEntrance\{/);
 assert.match(css,/animation:smhPhotoDock 940ms[^\n]*500ms both/);
 assert.match(css,/animation:smhNarrationDock 940ms[^\n]*720ms both/);
 assert.match(css,/@keyframes smhPhotoDock/);
 assert.match(css,/@keyframes smhNarrationDock/);
 assert.match(css,/shcIdleBackExit 44s/);
 assert.match(css,/shcIdleFrontExit 44s/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\),\(update:slow\)/);
});

test("whole identity area responds to pinch and drag while Explore stays below the dock",()=>{
 const movable=read("app/search/SearchDraggableDisplayName.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 const css=read("app/search/search-member-home.css");
 const rail=read("app/search/SearchFeatureRails.tsx");
 assert.match(movable,/const MAX_SIZE=54/);
 assert.match(movable,/return <div ref=\{zone\}/);
 assert.match(movable,/onPointerDown=\{start\} onPointerMove=\{move\} onPointerUp=\{end\}/);
 assert.match(movable,/source\.setPointerCapture\(event\.pointerId\)/);
 assert.match(movable,/const \[a,b\]=\[\.\.\.touches\.current\.values\(\)\]/);
 assert.match(css,/\.smhPage\.dsPage\.dsHomeMode \.smhExplore\{\s*margin-top:auto;flex:0 0 auto;position:relative/);
 assert.ok(home.indexOf('className="smhResponseSpace"')<home.indexOf('className="smhExplore"'));
 assert.match(rail,/label:"Messenger",detail:"Your 1Muslim conversations",href:"\/messages",icon:"message"/);
 assert.match(rail,/href=\{item\.href\}/);
});
