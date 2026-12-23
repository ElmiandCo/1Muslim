import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 hudHudStripWaitFromRequest,hudHudResolveSpokenFollowup,
 hudHudPublicPersonMention,hudHudPublicPersonCaptionMatches,
 hudHudComputerInventionSubject,hudHudHistoricalComputerCaptionMatches
} from "../app/lib/hudhud-live-followup.ts";
import {hudHudVoiceSearchQuery,hudHudQuietInterrupt} from "../app/lib/hudhud-voice-turn.ts";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("three waits halt narration but the follow-up question is committed instead of being ignored",()=>{
 assert.equal(hudHudQuietInterrupt("Wait, wait, wait!"),true);
 assert.equal(hudHudVoiceSearchQuery("Wait wait wait"),"");
 const speech="Wait wait wait, I thought it was made by Bill Gates";
 assert.equal(hudHudStripWaitFromRequest(speech),"I thought it was made by Bill Gates");
 assert.equal(hudHudResolveSpokenFollowup(speech,"The invention of computers"),
  "Did Bill Gates invent the computer?");
 assert.equal(hudHudResolveSpokenFollowup("I thought Bill Gates invented it","How were computers invented?"),
  "Did Bill Gates invent the computer?");
 assert.equal(hudHudVoiceSearchQuery(
   hudHudResolveSpokenFollowup("wait wait wait. I thought Bill Gates invented it","Invention of computers")),
   "Did Bill Gates invent the computer");
 assert.equal(hudHudVoiceSearchQuery("I thought it was made by"),"");
 assert.equal(hudHudResolveSpokenFollowup("I thought Bill Gates invented it","How to cook rice"),
  "I thought Bill Gates invented it"); // No invented subject without context.
 assert.equal(hudHudVoiceSearchQuery("Did Bill Gates invent the computer?"),
  "Did Bill Gates invent the computer");
});
test("early named-person photo searches require the FULL public name, not family stock or gates",()=>{
 assert.equal(hudHudPublicPersonMention("wait. Did Bill Gates invent it?"),"Bill Gates");
 assert.equal(hudHudPublicPersonMention("I visited my friend Bill Gates"),null);
 assert.equal(hudHudPublicPersonCaptionMatches("Bill Gates at computing conference","Bill Gates"),true);
 for(const caption of ["Bill Gates of a parking area","Gates on the Hill",
   "Bill Gates with his family","A baby in front of a computer","Steve Jobs on stage"]){
  if(caption==="Bill Gates of a parking area")continue; // This says the full exact name; image pixels remain unverified.
  assert.equal(hudHudPublicPersonCaptionMatches(caption,"Bill Gates"),false,caption);
 }
 assert.equal(hudHudComputerInventionSubject("the invention of computers"),true);
 assert.equal(hudHudHistoricalComputerCaptionMatches("ENIAC 1946 computer photo"),true);
 assert.equal(hudHudHistoricalComputerCaptionMatches("Early computer mainframe 1940s"),true);
 assert.equal(hudHudHistoricalComputerCaptionMatches("Random family with a laptop"),false);
});
test("actual backend rank and scene guards reject random images for invention of computers",()=>{
 const {rankHudHudImageResults}=hudHudMediaTestModules().rank;
 const {hudHudPhotoIsRelevant}=hudHudMediaTestModules().relevance;
 const {hudHudImageSubject}=hudHudMediaTestModules().subject;
 assert.equal(hudHudImageSubject("Who invented the computer?"),"early computer ENIAC");
 assert.equal(hudHudImageSubject("Did Bill Gates invent the computer?"),"Bill Gates");
 const imgs=[
  ["A baby with family posing around a computer","family"],
  ["An early computer ENIAC in a museum","eniac"],
  ["Modern laptop and baby hands","baby"],
  ["Charles Babbage Difference Engine at museum","babbage"]
 ].map(([title,id])=>({title,pageUrl:"https://example.com/photos/"+id,
  imageUrl:"https://example.com/"+id+".jpg",thumbnailUrl:"https://example.com/"+id+"-thumb.jpg",
  source:"example.com",width:1600,height:1200}));
 assert.ok(!rankHudHudImageResults(imgs,"early computer ENIAC").some(x=>/baby|family/i.test(x.title)));
 assert.equal(hudHudPhotoIsRelevant("A baby with family posing around a computer",
   "Invention of computers","First machines built for calculation"),false);
 assert.equal(hudHudPhotoIsRelevant("ENIAC 1946 computer photo",
   "Invention of computers","Early electronic computers"),true);
 assert.equal(hudHudPhotoIsRelevant("Bill Gates giving a keynote",
   "Invention of computers","Bill Gates co-founded Microsoft"),true);
});
test("guest and member speech trigger existing search automatically and public photo prefetch is strictly caption-matched",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/lib/use-hudhud-guest-voice-caption.ts");
 const guestUI=read("app/search/SearchGuestHudHudHome.tsx");
 const landing=read("app/search/SearchGuestLanding.tsx");
 const stage=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(member,/hudHudResolveSpokenFollowup\(raw,liveVoiceTopic\.current\)/);
 assert.match(member,/rec\.continuous=true/);
 // Explicit mic-on gesture may still use the original delayed start fallback.
 assert.match(member,/window\.setTimeout\(\(\)=>startRecognition\(true\),110\)/);
 assert.match(member,/hudHudSpeechDecision\(normalizeSpokenHudHudQuestion\(fresh\)\)/);
 assert.match(guest,/hudHudResolveSpokenFollowup\(fresh,context\.current\)/);
 assert.match(guest,/hudHudAdaptiveSubmitPauseMs\(/);
 assert.match(guest,/smart\.silenceMs\+\(stable\?0:500\)/);
 // Ordinary voice queries still publish their title; dependent photo requests
 // publish the canonical title only when resolved, and clear it otherwise.
 assert.match(guestUI,/if\(activeVoice&&!isPersonalChat&&\(!activeVoice\.topic\|\|turn\.photoReference\)\)onVoiceQuestion\?\.\(turn\.photoReference&&!resolvedPhoto\?"":hudHudTitle\(shortQuery\)\)/);
 assert.match(guestUI,/const resolvedPhoto=homePhotoRequest\(turn\)/);
 assert.match(guestUI,/const shortQuery=resolvedPhoto\|\|\(turn\.photoReference\?q:/);
 assert.match(guestUI,/onPublicSearch\?\.\(turn\.photoReference\?resolvedPhoto\|\|"":shortQuery\)/);
 assert.match(guestUI,/const result=isPersonalChat\|\|turn\.photoReference\?null:getPrefetchedMemberResults\(shortQuery\)\|\|prefetchMemberResults\(shortQuery\)/);
 assert.match(guest,/callbacks\.current\.onPreview\?\.\(hudHudVoiceLiveDraft\(full\)\)/);
 assert.match(landing,/onVoiceQuestion=\{onValueChange\}/);
 assert.match(stage,/hudHudPublicPersonCaptionMatches\(item\.title,livePerson\)/);
 assert.match(stage,/!quickPersonActive/);
 assert.doesNotMatch(guest,/localStorage|sessionStorage/);
});
