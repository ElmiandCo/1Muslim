import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("Home avatar, Settings and voice share the local profile path",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(home,/aria-label="Show my profile presentation" onClick=\{\(\)=>runQuestion\("show my profile","hudhud"\)\}/);
 assert.match(home,/aria-label="Settings"[\s\S]{0,180}if\(member\)runQuestion\("show my profile","hudhud"\)/);
 assert.match(home,/hudHudProfileSlideIntent\(text\)[\s\S]{0,200}setProfileSlideOpen\(true\)/);
 assert.match(home,/onClose=\{\(\)=>setProfileSlideOpen\(false\)\}/);
 assert.match(home,/onFocus=\{\(\)=>\{setProfileSlideOpen\(false\);setFocused\(true\)/);
 assert.match(home,/1muslim:profile-saved/);
});
test("Profile overview and settings are two separate Home panes with real data",()=>{
 const slide=read("app/search/HudHudProfileSlide.tsx"),css=read("app/search/hudhud-profile-slide.css"),home=read("app/search/SearchMemberHome.tsx");
 assert.match(slide,/hhProfilePane hhProfileOverview/);
 assert.match(slide,/hhProfilePane hhProfileSettings/);
 assert.doesNotMatch(slide,/Recent posts|limit\(3\)|select\("id,body,created_at"\)/);
 for(const field of ["followers","following","posts","videos","articles"])assert.match(slide,new RegExp("counts\\."+field));
 assert.match(home,/xp_total,city,state,country/);
 assert.match(slide,/<ProfileNextPrayer initialLocation=\{\{city,state,country\}\}/);
 assert.match(css,/grid-template-rows:minmax\(0,1fr\) minmax\(0,1fr\)/);
 assert.match(css,/@media\(orientation:landscape\)/);
 assert.match(css,/prefers-reduced-motion/);
});
test("All eight settings use the existing editor and return to Home on back",()=>{
 const slide=read("app/search/HudHudProfileSlide.tsx"),sheet=read("app/components/GlobalSettingsCanvas.tsx"),tiles=read("app/components/profile-settings-tiles.ts");
 for(const id of ["profile","avatar","header","live","shahada","analytics","hudhud","app"])assert.match(tiles,new RegExp('id:"'+id+'"'));
 assert.match(slide,/profileSettingsTiles\.map/);
 assert.match(slide,/new CustomEvent\("1muslim:open-settings",\{detail:\{section,returnToHomeProfile:true\}\}\)/);
 assert.match(sheet,/returnToHomeProfile\?setOpen\(false\):onOpenTab\("home"\)/);
 assert.match(sheet,/<SettingsEmbedContext.Provider/);
 assert.match(sheet,/<SettingsHudHudCenter\/>/);
 assert.match(sheet,/<AppSettings embedded\/>/);
});
