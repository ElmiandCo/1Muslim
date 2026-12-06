import test from "node:test";
import assert from "node:assert/strict";
import {hudHudSearchAcknowledgement,hudHudReadyCue,hudHudVoiceCommitDelay} from "../app/lib/hudhud-response-handoff.mjs";
test("explicit cat photo request gets truthful instant searching cue",()=>{
 assert.match(hudHudSearchAcknowledgement("Hey, show me photos of cats"),/photos of cats/i);
 assert.match(hudHudSearchAcknowledgement("Hey, show me photos of cats"),/searching/);
 assert.equal(hudHudReadyCue(),"Yep, it's ready.");
});
test("private and conversational replies cannot trigger a public-search filler",()=>{
 assert.equal(hudHudSearchAcknowledgement("Search my password and account"),"");
 assert.equal(hudHudSearchAcknowledgement("I need someone to listen","chat"),"");
});
test("high confidence voice commits in one second, long or corrected turns wait",()=>{
 assert.equal(hudHudVoiceCommitDelay({confidence:"high",autoSubmit:true,words:7,baseMs:1800}),1000);
 assert.equal(hudHudVoiceCommitDelay({confidence:"high",autoSubmit:true,words:30,baseMs:2600}),2600);
 assert.equal(hudHudVoiceCommitDelay({confidence:"high",autoSubmit:true,words:7,corrected:true,baseMs:2050}),2050);
 assert.equal(hudHudVoiceCommitDelay({confidence:"medium",autoSubmit:true,words:6,baseMs:1800}),1800);
});
