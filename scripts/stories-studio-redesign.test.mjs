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

import {readStoryDraftIndex,putStoryDraft,STORY_DRAFT_LIMIT} from "../app/search/stories-studio-library.ts";
test("My Library stores bounded real session drafts and replaces only the same project",()=>{
 const raw=JSON.stringify({mode:"video",story:"A scene",script:"Draft"});
 let rows=putStoryDraft([],"first","First",raw,1);rows=putStoryDraft(rows,"second","Second",raw,2);rows=putStoryDraft(rows,"first","Renamed",raw,3);
 assert.deepEqual(readStoryDraftIndex(JSON.stringify(rows)).map(v=>[v.id,v.title]),[["first","Renamed"],["second","Second"]]);assert.deepEqual(readStoryDraftIndex("{broken"),[]);assert.throws(()=>putStoryDraft([],"bad/id","Test",raw,4));
 for(let i=0;i<STORY_DRAFT_LIMIT-2;i++)rows=putStoryDraft(rows,"id-"+i,"Project",raw,10+i);assert.equal(rows.length,STORY_DRAFT_LIMIT);assert.throws(()=>putStoryDraft(rows,"extra","New",raw,99),/Library is full/);assert.ok(rows.some(row=>row.id==="first"));
});
test("character creation shares the director and the library describes actual storage",()=>{
 const s=read("app/search/HudHudCreatorStudio.tsx"),d=read("app/search/StoriesDirectorInput.tsx"),w=read("app/stories/StoriesWorkspace.tsx"),p=read("app/stories/page.tsx");
 assert.ok(s.includes('mode={characterEditor?"character":project.mode}'));assert.ok(d.includes('mode==="character"?400'));assert.ok(s.includes("putStoryDraft("));assert.ok(s.includes("reopenDraft(row)"));assert.ok(s.includes("account file storage is not connected yet"));assert.ok(w.includes("client.auth.onAuthStateChange"));assert.ok(w.includes("launch&&authorized"));assert.ok(p.includes("config.selectedAvatarUrl"));assert.ok(s.includes("data-fit={fitImage}"));
});

test("combined Studio retains existing writing and image paths plus review-only screenplay integration, not the lab renderer",()=>{const s=read("app/search/HudHudCreatorStudio.tsx");assert.doesNotMatch(s,/stories-pilot-|composeStoriesBestCut|composeStoriesPilot|ATLASCLOUD_API_KEY|\/api\/[^"\s]*stories-pilot/);assert.ok(s.includes("prepareStudioScreenplay"));assert.ok(s.includes("applyStudioScreenplay"));assert.ok(s.includes("undoStudioScreenplay"));assert.ok(s.includes("liveProject.current!==snapshot"));assert.ok(s.includes("liveProject.current!==project"));assert.ok(s.includes("Saved HudHud conversations"));assert.ok(s.includes("video rendering not connected"));});

test("selected scene reuses the one director with an isolated local command and explicit review",()=>{
 const s=read("app/search/HudHudCreatorStudio.tsx");
 assert.ok(s.includes('key={sceneEditing?"scene:"+sceneTarget:"story"}'));
 assert.ok(s.includes('sceneEditing?sceneInstruction:project.story'));
 assert.ok(s.includes('else if(sceneEditing)proposeSceneDirection(text)'));
 assert.ok(s.includes('onImprove={sceneEditing?undefined:'));
 assert.ok(s.includes('applyStoriesSceneEdit(source,currentSceneReview.proposal,true)'));
 // Dismiss and superseding input must revoke even a stale, stored proposal.
 assert.match(s,/const dismissSceneDirection=\(\)=>\{\s*if\(sceneEditReview\)discardStoriesSceneEdit\(sceneEditReview\.proposal\);\s*setSceneEditReview\(null\)/);
 assert.match(s,/if\(!isSceneReviewCommandPrefix\(value\)\)\{if\(sceneEditReview\)discardStoriesSceneEdit\(sceneEditReview\.proposal\);setSceneEditReview\(null\)\}/);
 assert.match(s,/if\(decision==="reject"\)\{dismissSceneDirection\(\);return\}/);
 assert.match(s,/if\(decision==="accept"\)\{if\(currentSceneReview\)acceptSceneDirection\(\)/);
 assert.ok(s.includes('undoStoriesSceneEdit(source,currentSceneUndo.applied)'));
 assert.ok(s.includes('No generation or charge.'));
});
