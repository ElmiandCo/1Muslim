import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const profile=readFileSync(new URL("../app/profile/page.tsx",import.meta.url),"utf8");
const styles=readFileSync(new URL("../app/components/global-settings-canvas.css",import.meta.url),"utf8");
const canvas=readFileSync(new URL("../app/components/GlobalSettingsCanvas.tsx",import.meta.url),"utf8");

test("Identity and avatar Settings remain embedded in the same sheet",()=>{
 assert.match(canvas,/SettingsEmbedContext\.Provider value=\{panel as ProfileTab\}/);
 assert.match(canvas,/<ProfileEditor\/>/);
 assert.match(profile,/embeddedEditorTab\?"Your details":"Edit Profile"/);
 assert.match(profile,/\(!embeddedEditorTab\|\|tab==="profile"\)/);
 assert.match(profile,/\{!embeddedEditorTab&&<button type="button" className="ghost profileEditorClose"/);
 assert.match(canvas,/aria-label="Close settings"/);
});

test("manual Save appears only for embedded Identity, not auto-saving avatar/appearance",()=>{
 assert.match(profile,/\(!embeddedEditorTab\|\|tab==="profile"\)&&<div className="profileEditorToolbar"/);
 assert.match(profile,/Save<span className="profileEditorSaveExtended"> changes/);
 assert.match(profile,/Changes save automatically/);
});

test("Posts & Videos remains on actual profile, not the embedded editor",()=>{
 assert.match(profile,/<ProfileContentSections userId=\{profile\.id\} initialTab="posts"\/>/);
 assert.match(profile,/<ProfileContentSections userId=\{profile\.id\} initialTab="videos"\/>/);
 assert.doesNotMatch(profile,/<ProfileContentSections userId=\{profile\.id\}\/>/);
});

test("night mode restores readable field labels and mobile layout is full-width",()=>{
 assert.match(styles,/Embedded identity cleanup/);
 assert.match(styles,/\.gscNight \.gscInlineProfile/);
 assert.match(styles,/\.profileEditor \.formGrid\{\s*grid-template-columns:minmax\(0,1fr\)!important/);
 assert.match(styles,/color:#edf5f0!important/);
 assert.match(styles,/input,textarea,select\):disabled/);
 assert.match(styles,/prefers-reduced-motion:reduce/);
});
