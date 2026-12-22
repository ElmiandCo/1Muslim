import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("one controlled direction field, explicit mic, AI prompt improvement and truthful rendering",()=>{
 const s=read("app/search/HudHudCreatorStudio.tsx"),d=read("app/search/StoriesDirectorInput.tsx");
 assert.equal((s.match(/<StoriesDirectorInput\b/g)||[]).length,1);
 assert.doesNotMatch(s,/What would you like to create\?|Open existing upload & post editor|Direct with HudHud/);
 assert.doesNotMatch(d,/Speak to HudHud|Voice is only activated/);
 assert.ok(d.includes('aria-label="Improve with AI"'));assert.ok(d.includes("instance.start()"));
 assert.ok(d.includes("ref.current!==instance"));assert.ok(d.includes("prefers-reduced-motion"));
 assert.ok(s.includes("current===snapshot"));assert.ok(s.includes("video rendering not connected"));
});
test("adaptive media and scoped selected-state motion",()=>{
 const c=read("app/search/hudhud-creator-studio.module.css"),s=read("app/search/HudHudCreatorStudio.tsx");
 assert.ok(c.includes("aspect-ratio:var(--portrait-ratio,1)"));assert.ok(s.includes("img.naturalWidth/img.naturalHeight"));assert.ok(c.includes("compartmentIn"));assert.ok(c.includes("prefers-reduced-motion:reduce"));
});
test("avatar publishing is explicit, owner-bound, uses existing storage and preserves settings",()=>{
 const a=read("app/search/stories-avatar.ts"),s=read("app/search/HudHudCreatorStudio.tsx");
 assert.ok(s.includes("public 1Muslim profile avatar"));assert.ok(a.includes("user.id!==memberId"));
 assert.ok(a.includes('storage.from("avatars").upload(path,file'));assert.ok(a.includes("...cfg,adminAvatarUrl:url,selectedAvatarUrl:url"));
 assert.ok(a.includes('query.eq("avatar_config",JSON.stringify(original))'));assert.ok(a.includes('url.origin!==window.location.origin'));
 assert.ok(a.includes('url.pathname!=="/api/hudhud/stories-portraits"'));assert.ok(a.includes("upsert:false"));
 assert.ok(s.includes("Private library synced"));assert.ok(s.includes("Project text stays in this browser session"));
});

test("release excludes lab workers and shows the equipped avatar from real profile state",()=>{const s=read("app/search/HudHudCreatorStudio.tsx"),p=read("app/stories/page.tsx");assert.doesNotMatch(s,/stories-pilot-|stories-screenplay-draft|prepareStudioScreenplay/);assert.ok(p.includes("config.selectedAvatarUrl"));assert.ok(s.includes("Saved conversations"));assert.ok(s.includes("not account files yet"));assert.ok(s.includes("liveProject.current!==snapshot"))});
