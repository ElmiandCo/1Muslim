import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const entry=readFileSync(new URL("../app/search/hudhud-entry.ts",import.meta.url),"utf8");
const member=readFileSync(new URL("../app/search/SearchMemberHome.tsx",import.meta.url),"utf8");
const guest=readFileSync(new URL("../app/search/SearchGuestHudHudHome.tsx",import.meta.url),"utf8");
const publicGreeting=entry.match(/export const HOME_ENTRY_WELCOME="([^"]+)"/)?.[1];
const memberGreeting=entry.match(/export const HOME_ENTRY_STORIES_WELCOME="([^"]+)"/)?.[1];
test("public welcome announces Stories preview without promising unfinished capabilities",()=>{
 assert.match(publicGreeting,/Stories by HudHud/);assert.match(publicGreeting,/Sign in to use the studio/);assert.doesNotMatch(publicGreeting,/render movies|animated presenters|custom voices/i);assert.match(publicGreeting,/Tap Enter/);
});
test("eligible members are invited to create and direct in Stories; guests retain preview wording",()=>{
 assert.match(memberGreeting,/save their portraits/);assert.match(memberGreeting,/direct your stories by voice/);assert.match(memberGreeting,/open Stories/);
 assert.match(member,/entry\?\(!GUEST_MAINTENANCE&&Boolean\(member\?\.id\)\?HOME_ENTRY_STORIES_WELCOME:HOME_ENTRY_WELCOME\)/);
 assert.match(guest,/entry\?HOME_ENTRY_WELCOME:greeting/);
});

test("guest and member spoken introductions mention 1News without expanding access",()=>{
 assert.match(publicGreeting,/Sign in to use the studio and explore 1News for sourced reporting and community stories when account services are available/);
 assert.match(memberGreeting,/explore 1News for sourced reporting, technology, and community stories/);
 assert.match(publicGreeting,/Stories by HudHud/);assert.match(memberGreeting,/Stories by HudHud/);
 assert.match(publicGreeting,/Tap Enter/);assert.match(memberGreeting,/Tap Enter/);
});
