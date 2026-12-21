import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const card=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");

test("idle HudHud Command Center never shows unsolicited access-card instruction",()=>{
 assert.doesNotMatch(card,/Choose an access card above to see what is included, or ask HudHud anything\./);
 assert.match(card,/welcomeActive&&welcomeText\?welcomeText:""/);
 assert.match(card,/idleCommand\|\|freeLimitReached\|\|!visibleCommandText\.trim\(\)\?null/);
});
test("remove only the filler; live HudHud narration and spoken user captions remain",()=>{
 assert.match(card,/const displayNarration=/);
 assert.match(card,/const liveCaption=/);
 assert.match(card,/shcInlineSpeech shcSpeakerUser/);
 assert.match(card,/shcRestoredCommandDock/);
 assert.match(card,/MEMBERSHIP_GUIDE\[plan\.id\]/);
});
