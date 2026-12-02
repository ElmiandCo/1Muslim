import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chooseHudHudThinkingAck,hudHudThoughtfulQuestion} from "../app/lib/hudhud-conversation-flow.ts";

const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("HudHud gives rare thoughtful acknowledgments, not constant praise",()=>{
 assert.equal(hudHudThoughtfulQuestion("Hello"),false);
 assert.equal(hudHudThoughtfulQuestion("Can you please show me a photograph of a cat?"),false);
 assert.equal(hudHudThoughtfulQuestion("Why does the evidence change when we also consider the second witness?"),true);
 assert.match(chooseHudHudThinkingAck("Why does the evidence change when we also consider the second witness?",1),/Good question/);
 assert.equal(chooseHudHudThinkingAck("What does the Quran say?",0),"Bismillah.");
});

test("default premium voice avoids device speech and silently hands off scenes",()=>{
 const audio=read("app/lib/hudhud-ai-voice-player.ts");
 const full=read("app/hudhud/page.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(audio,/allowNativeFallback!==true/);
 assert.match(audio,/nextAt=ctx.currentTime\+0\.16/);
 assert.match(audio,/playExcitedChirp/);
 assert.doesNotMatch(full,/await player\.playTransitionWhoosh\(\)/);
 assert.doesNotMatch(home,/await player\.playTransitionWhoosh\(\)/);
 assert.match(full,/hudHudThoughtfulQuestion\(message\)/);
 assert.match(home,/hudHudThoughtfulQuestion\(question\)/);
});

test("research correction guidance keeps existing evidence and adab",()=>{
 const server=read("app/api/discover/ask/route.ts");
 assert.match(server,/Research follow-ups:/);
 assert.match(server,/preserve valid earlier evidence/);
 assert.match(server,/Respectful Islamic personality/);
 assert.match(server,/never assert you are human/);
});

test("membership only previews billing without Stripe charges",()=>{
 const page=read("app/membership/page.tsx");
 const demo=read("app/membership/MembershipCheckoutPreview.tsx");
 assert.match(page,/<MembershipCheckoutPreview\/>/);
 assert.match(demo,/\$5\.99/);
 assert.match(demo,/\$9\.99\/month/);
 assert.match(demo,/\$100\.00/);
 assert.match(demo,/sponsorCount\*100/);
 assert.match(demo,/You have not been charged/);
 assert.doesNotMatch(demo,/fetch\(|stripe\.checkout|window\.location/);
});
