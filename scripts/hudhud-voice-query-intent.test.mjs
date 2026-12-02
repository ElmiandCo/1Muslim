import test from "node:test";
import assert from "node:assert/strict";
import {hudHudLocalVoiceQuery,hudHudReplaceSpokenTerm,HUDHUD_QUERY_SILENCE_MS,hudHudVoiceYes}
 from "../app/lib/hudhud-voice-query-intent.ts";

test("checks only after one second of silence",()=>{
 assert.equal(HUDHUD_QUERY_SILENCE_MS,1000);
});
test("does not search chatter about recognition",()=>{
 assert.equal(hudHudLocalVoiceQuery("Hey so if I was speaking you would be recording it in three places, and I like how that's working").action,"none");
 assert.equal(hudHudLocalVoiceQuery("I was explaining something, and you would be listening").action,"none");
});
test("extracts the user's actual later search request",()=>{
 const d=hudHudLocalVoiceQuery("Hey so I was speaking and I like how that's working, but I need you to search for how cats are faster than dogs");
 assert.equal(d.query,"how cats are faster than dogs");
 assert.equal(d.action,"submit");
});
test("changes the targeted noun instead of appending correction words",()=>{
 const d=hudHudLocalVoiceQuery("no wait wait before you search not Cats.. i mean dogs","How fast are cats?");
 assert.equal(d.action,"submit");
 assert.equal(d.query,"How fast are dogs?");
 assert.equal(hudHudReplaceSpokenTerm("Are cats faster than rabbits?","replace cats with dogs"),"Are dogs faster than rabbits?");
});
test("the latest question wins over earlier query",()=>{
 assert.equal(hudHudLocalVoiceQuery("Search for fast cats. Actually how old do cats get?").query,"how old do cats get?");
});
test("no premature sends during an unfinished correction",()=>{
 assert.equal(hudHudLocalVoiceQuery("wait").action,"hold");
 assert.equal(hudHudLocalVoiceQuery("No wait before you search").action,"hold");
 assert.equal(hudHudLocalVoiceQuery("I mean").action,"hold");
});
test("clear and approval are intentional actions, not searches",()=>{
 assert.equal(hudHudLocalVoiceQuery("Clear the search bar").action,"clear");
 assert.equal(hudHudLocalVoiceQuery("yes").action,"none");
 assert.equal(hudHudVoiceYes("go ahead"),true);
});
test("unsupported vague referent requires confirmation",()=>{
 const d=hudHudLocalVoiceQuery("How old is that?");
 assert.equal(d.action,"review");
});
