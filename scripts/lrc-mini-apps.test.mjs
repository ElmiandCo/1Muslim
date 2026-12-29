import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(path,"utf8");
const drawer=read("app/search/HomeAccountDrawer.tsx");
const launcher=read("app/search/LiveRecentsMiniApps.tsx");
const css=read("app/search/home-account-drawer.css");

test("one quick-launch grid shares the single LiveRecents drawer",()=>{
 assert.equal((drawer.match(/<LiveRecentsMiniApps\b/g)||[]).length,1);
 assert.equal((drawer.match(/<AccountRecentGroups\b/g)||[]).length,1);
 assert.match(drawer,/if\(!mounted\|\|!open\)return null/);
 assert.match(drawer,/<LiveRecentsMiniApps onNavigate=\{navigate\} onClose=\{onClose\}\/>/);
});

test("mini apps launch only existing first-party pages or the Home game event",()=>{
 for(const [label,path] of [
  ["1Shop","/shop"],["DeepWatch","/deepwatch"],["Stories","/stories"],
  ["1News","/qibla/newsroom"],["Qur’an","/quran-library"],
 ]){
  assert.ok(launcher.includes('label:"'+label+'"'),label);
  assert.ok(launcher.includes('href:"'+path+'"'),path);
 }
 assert.match(launcher,/event:HUDHUD_GAME_OPEN_EVENT/);
 assert.match(launcher,/onClose\(\);\s*requestAnimationFrame/);
 assert.match(launcher,/document\.querySelector\("\.hhPanes\[data-orb-mode\],\.hhPassThrough\[data-orb-mode\]"\)/);
 assert.match(launcher,/onNavigate\("\/onekid\/games"\);return/);
 assert.doesNotMatch(launcher,/(?:Your rewards|Your orders|\$0)/i);
});

test("mini apps have accessible controls and reduced-motion behavior",()=>{
 assert.match(launcher,/<nav className="smhDrawerMiniApps" aria-label="Explore 1Muslim">/);
 assert.match(launcher,/<button type="button" key=\{app.kind\}/);
 assert.match(launcher,/aria-label=\{"Open "\+app.label\}/);
 assert.match(css,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
