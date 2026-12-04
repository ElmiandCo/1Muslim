import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const page=readFileSync(new URL("../app/platform/page.tsx",import.meta.url),"utf8");
test("1Muslim.Live is explicitly positioned as AI-powered Muslim social media",()=>{
 assert.match(page,/title:"1Muslim\.Live \| AI-Powered Muslim Social Media Platform"/);
 assert.match(page,/AI-POWERED MUSLIM SOCIAL MEDIA PLATFORM/);
 assert.match(page,/A new era of Muslim social media/);
 assert.match(page,/profiles, followers, creator posts, videos, Messenger, calls and live broadcasts/);
 assert.match(page,/HudHud AI helps people explore the platform/);
 assert.match(page,/name:"1Muslim\.Live"/);
 assert.doesNotMatch(page,/1MuslimLive\.Com/);
});
test("unverified first or largest rankings are framed as ambition only",()=>{
 assert.match(page,/Our ambition: grow the world's largest/);
 assert.match(page,/That's our mission, not an independently verified size ranking/);
 assert.match(page,/comparisons such as “first” or “largest” require dated/);
 assert.doesNotMatch(page,/(?:we are|is) the (?:first|largest|biggest) (?:AI-powered )?Muslim/i);
});
test("branding edit does not change auth, billing or user data",()=>{
 assert.match(page,/href="\/auth"/);
 assert.match(page,/href="\/unlocked"/);
 assert.match(page,/href="\/growth"/);
 assert.match(page,/dangerouslySetInnerHTML=\{\{__html:JSON\.stringify\(jsonLd\)/);
});
