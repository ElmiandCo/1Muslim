import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudChoiceReply,hudHudOfferedFollowup,hudHudResolveOfferedFollowup,HUDHUD_FOLLOWUP_TTL_MS} from "../app/lib/hudhud-offered-followup.mjs";
const src=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("An explicit photo offer converts a final yes into the previous public subject",()=>{
 const pending=hudHudOfferedFollowup("Show me photos of Savannah cats","Here are Savannah cats. Would you like me to show you more photos?","Savannah cat",1000);
 assert.equal(pending?.kind,"photos");
 const extra=hudHudOfferedFollowup("Show me cats","Would you like to see more photos of cats? If you say yes, I will show them.","cat",1000);
 assert.equal(extra?.kind,"photos","Last trailing say-yes sentence must not hide the real offered action");
 assert.equal(hudHudResolveOfferedFollowup(pending,"yes",2000).query,"Show me more real photographs of Savannah cat.");
 for(const answer of ["yeah","yep","yes please","sure go ahead","okay","do it","Hey HudHud, yes"]){
  assert.equal(hudHudResolveOfferedFollowup(pending,answer,2000).kind,"submit",answer);
 }
});
test("No is a local acknowledgement; new subject, stale offer and no offer are inert",()=>{
 const offer=hudHudOfferedFollowup("What is a tiger?","Tigers are big cats. Do you want to see more images?","tiger",1000);
 assert.equal(hudHudResolveOfferedFollowup(offer,"no thanks",2000).kind,"decline");
 assert.equal(hudHudResolveOfferedFollowup(offer,"tell me about elephants",2000).kind,"new-turn");
 assert.equal(hudHudResolveOfferedFollowup(offer,"yes",1000+HUDHUD_FOLLOWUP_TTL_MS+1).kind,"new-turn");
 assert.equal(hudHudResolveOfferedFollowup(null,"yes").kind,"none");
 assert.equal(hudHudChoiceReply("Yes, I need to talk about my account"),null);
});
test("A real offered explanation continues without replaying generic yes",()=>{
 const offer=hudHudOfferedFollowup("Why do rockets fly?","Rockets generate thrust. Would you like to go deeper and learn more about this?","rocket",100);
 assert.equal(offer?.kind,"explain");
 assert.match(hudHudResolveOfferedFollowup(offer,"sure",500).query,/Continue explaining Why do rockets fly/);
});
test("No synthetic action when assistant did not actually ask, or when privacy is involved",()=>{
 assert.equal(hudHudOfferedFollowup("photos of dogs","Dogs love to play.", "dog"),null);
 assert.equal(hudHudOfferedFollowup("my medical records","Would you like to see more photos?", "medical records"),null);
 assert.equal(hudHudOfferedFollowup("what is a bird","Would you like to see more photos?", ""),null);
});
test("Member, guest and both recognition lanes use the pending offer",()=>{
 const member=src("app/search/SearchMemberHome.tsx"),guest=src("app/search/SearchGuestHudHudHome.tsx"),hook=src("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(member,/pendingAssistantOffer\.current=hudHudOfferedFollowup/);
 assert.match(member,/if\(request\?\.turn\?\.photoReference&&!homePhotoRequest\(request\.turn\)\)pendingAssistantOffer\.current=null/);
 assert.match(member,/if\(pendingAssistantOffer\.current&&hudHudChoiceReply\(raw\)\)/);
 assert.match(member,/const offerTurn=Boolean\(pendingAssistantOffer\.current&&hudHudChoiceReply\(spoken\)\)/);
 assert.match(guest,/followupExpected:Boolean\(pendingAssistantOffer\.current\)/);
 assert.match(guest,/const offered=hudHudResolveOfferedFollowup/);
 assert.match(hook,/if\(followup\.current&&hudHudChoiceReply\(full\)\)/);
 assert.match(hook,/callbacks\.current\.onQuestion\(full,"chat"\)/);
});

test("Member barge-in accepts yes/no only with a live offer without restarting its mic",()=>{
 const barge=src("app/lib/use-hudhud-barge-in.ts"),member=src("app/search/SearchMemberHome.tsx");
 assert.match(barge,/acceptShortReply&&hudHudChoiceReply\(text\)/);
 assert.match(barge,/shortReply\.current=acceptShortReply/);
 assert.match(barge,/\},\[enabled\]\)/);
 assert.match(member,/acceptShortReply:Boolean\(pendingAssistantOffer\.current\)/);
});


test("a short yes executes a real previously offered public character visual",()=>{
 const offer=hudHudOfferedFollowup("Tell me about Iron Man",
  "Iron Man is a Marvel character. Want to see more?","Iron Man",1000);
 assert.equal(offer?.kind,"photos");
 assert.equal(hudHudResolveOfferedFollowup(offer,"yeah",1100).kind,"submit");
 assert.match(hudHudResolveOfferedFollowup(offer,"yes please",1100).query,
  /photographs of Iron Man/);
 assert.equal(hudHudResolveOfferedFollowup(offer,"no",1100).reply,"Okay.");
});

test("studio posters are not blanket-rejected, but orphan yes cannot search",()=>{
 const offer=hudHudOfferedFollowup("Tell me about Disney films",
  "Would you like to see more movie posters?","Disney movies",1200);
 assert.equal(offer?.kind,"photos");
 assert.match(hudHudResolveOfferedFollowup(offer,"sure",1300).query,/Disney movies/);
 assert.equal(hudHudResolveOfferedFollowup(null,"yes",1300).kind,"none");
 assert.equal(hudHudOfferedFollowup("show me my private account",
  "Would you like more photos?", "account",1200),null);
});


test("actual answer policy neither invents copyright refusal nor pads yes with thanks",()=>{
 const route=src("app/api/discover/ask/route.ts");
 assert.match(route,/Disney, Pixar, Marvel, Iron Man/);
 assert.match(route,/do NOT create a blanket copyright ban/);
 assert.match(route,/provider, rights\/terms, attribution, exact-title relevance/);
 assert.match(route,/Never say 'I cannot display copyrighted images' as a universal rule/);
 assert.match(route,/An affirmative answer to a concrete prior offer should result in the specified action/);
 assert.match(route,/thank you for the response/);
});

test("natural confirmations execute the actual offered task, without unrelated keyword searches",()=>{
 const offered=hudHudOfferedFollowup("Show me elephants",
  "Elephants communicate through low rumbles. Would you like to see more real photos?", "elephant",1000);
 for(const phrase of ["Yeah, okay, do it.","Yes, that's what I want!","Okay, go for it.",
  "Yeah please show them","Sure, let's do it","Yes, go ahead now"]){
  assert.equal(hudHudResolveOfferedFollowup(offered,phrase,1100).kind,"submit",phrase);
 }
 for(const phrase of ["Yeah, I guess maybe something else","I'm going to do it","Yes I want your password",
  "Yes, but open my bank account","No, do it","Maybe that's it"]){
  assert.notEqual(hudHudResolveOfferedFollowup(offered,phrase,1100).kind,"submit",phrase);
 }
});
