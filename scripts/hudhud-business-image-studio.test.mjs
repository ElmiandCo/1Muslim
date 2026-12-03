import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudExplicitImageRequest,hudHudProhibitedSacredDepiction} from "../app/lib/hudhud-image-creation.ts";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("creative commands create while ordinary photo search and explanations do not",()=>{
 assert.equal(hudHudExplicitImageRequest("Show me pictures of cats"),null);
 assert.equal(hudHudExplicitImageRequest("How do I design a logo?"),null);
 assert.equal(hudHudExplicitImageRequest("Don't create a logo"),null);
 assert.ok(hudHudExplicitImageRequest("Create a logo for my technology consulting company"));
 assert.ok(hudHudExplicitImageRequest("Could you generate a custom image of a mountain?"));
 assert.equal(hudHudExplicitImageRequest("Generate a transparent PNG logo")?.transparent,true);
 assert.equal(hudHudExplicitImageRequest("Design me an abstract blue company logo")?.transparent,false);
});

test("sacred likenesses are not generated and source-backed photo search remains separate",()=>{
 assert.equal(hudHudProhibitedSacredDepiction("Generate an image of Prophet Muhammad as a person"),true);
 assert.equal(hudHudProhibitedSacredDepiction("Generate a portrait of Allah"),true);
 assert.equal(hudHudProhibitedSacredDepiction("Design an abstract geometric business logo"),false);
});

test("one-time consent is private, signed by name, immutable and enforced by backend",()=>{
 const sql=read("supabase/migrations/20261201170000_hudhud_image_creation_consents.sql");
 const consent=read("app/api/hudhud/image-consent/route.ts");
 const generation=read("app/api/hudhud/image-generate/route.ts");
 assert.match(sql,/create table if not exists public.hudhud_image_creation_consents/);
 assert.match(sql,/user_id uuid primary key references auth.users/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/auth.uid\(\)/);
 assert.match(sql,/grant select, insert/);
 assert.doesNotMatch(sql,/grant.*update|for update/);
 assert.match(consent,/db.auth.getUser\(\)/);
 assert.match(consent,/body.accepted!==true/);
 assert.match(consent,/signer_name:name/);
 assert.match(consent,/advisory_version:"2026-12-01"/);
 assert.match(generation,/db.auth.getUser\(\)/);
 assert.match(generation,/\.from\("hudhud_image_creation_consents"\)/);
 assert.match(generation,/if\(!consent\)/);
 assert.match(generation,/hudHudProhibitedSacredDepiction/);
 assert.match(generation,/claim_search_api_quota/);
 assert.match(generation,/model,prompt:instruction/);
 assert.match(generation,/output_format:"png"/);
 assert.match(generation,/background:transparent\?"transparent":"auto"/);
 assert.match(generation,/data:image\/png;base64,/);
 assert.doesNotMatch(generation,/console\.(?:log|error)\(.*prompt/);
});

test("home and full HudHud route explicit requests to the same advisory and PNG card",()=>{
 const studio=read("app/components/HudHudImageStudio.tsx");
 const full=read("app/hudhud/page.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(full,/hudHudExplicitImageRequest\(message\)/);
 assert.match(home,/hudHudExplicitImageRequest\(question\)/);
 assert.match(full,/<HudHudImageStudio key=\{imageStudioPrompt\}/);
 assert.match(home,/<HudHudImageStudio key=\{imageStudioPrompt\}/);
 assert.match(full,/<HudHudCreatedImageCard image=\{createdImage\}/);
 assert.match(home,/<HudHudCreatedImageCard image=\{createdImage\}/);
 assert.match(studio,/Sahih al-Bukhari 5950/);
 assert.match(studio,/Skip explanation/);
 assert.match(studio,/type="checkbox" checked=\{checked\}/);
 assert.match(studio,/Agree & create/);
 assert.match(studio,/onCreatedRef.current\(item\)/);
 assert.match(studio,/download="hudhud-design.png"/);
 assert.match(studio,/stage==="ready"/);
 assert.match(studio,/stage==="failed"/);
 assert.doesNotMatch(studio,/SpeechSynthesisUtterance/);
});

test("business mode is genuinely practical and visuals no longer default to mountains",()=>{
 const api=read("app/api/discover/ask/route.ts");
 const visuals=read("app/lib/hudhud-presenter-plan.ts");
 assert.match(api,/capable professional business consultant/);
 assert.match(api,/budget/);
 assert.match(api,/riba and excessive uncertainty/);
 assert.match(api,/at most one specific follow-up/);
 assert.match(visuals,/business:\{day:/);
 assert.match(visuals,/business\|startup\|company\|entrepreneur/);
 assert.ok(visuals.indexOf("return ART.business")<visuals.indexOf("return ART.valley"));
});
