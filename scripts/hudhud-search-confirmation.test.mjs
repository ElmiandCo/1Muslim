import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudVoiceSearchReview,hudHudSearchReviewPrompt,hudHudSearchPreferenceRead,hudHudSearchPreferenceRecord}
 from "../app/lib/hudhud-voice-search-review.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("The Avengers movie is actionable but asks before an unfamiliar auto-search",()=>{
 const choice=hudHudVoiceSearchReview("The avengers movie");
 assert.deepEqual(choice,{kind:"confirm",query:"The avengers movie"});
 assert.match(hudHudSearchReviewPrompt(choice.query),/green arrow/);
 assert.equal(hudHudVoiceSearchReview("I want to talk about the Avengers movie").kind,"submit");
 assert.equal(hudHudVoiceSearchReview("Tell me about Avengers").kind,"pass"); // Existing full query flow owns it.
});
test("yes clicks the existing search request; no clears instead of submitting",()=>{
 assert.deepEqual(hudHudVoiceSearchReview("Yes","The Avengers movie"),{kind:"submit",query:"The Avengers movie",confirmed:true});
 assert.deepEqual(hudHudVoiceSearchReview("click the green button","The Avengers movie"),{kind:"submit",query:"The Avengers movie",confirmed:true});
 assert.deepEqual(hudHudVoiceSearchReview("No, not the Avengers movie","The Avengers movie"),{kind:"clear",query:"",confirmed:false});
 assert.equal(hudHudVoiceSearchReview("no").kind,"pass");
 assert.equal(hudHudVoiceSearchReview("yes").kind,"pass");
 assert.equal(hudHudVoiceSearchReview("Can you explain how this works?","The Avengers movie").dismissPending,true);
});
test("repeated positive confirmations teach confident auto-search without recording transcripts",()=>{
 const map=new Map();
 const store={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
 assert.equal(hudHudVoiceSearchReview("The Avengers movie","",hudHudSearchPreferenceRead(store,"member-a")).kind,"confirm");
 hudHudSearchPreferenceRecord(store,"member-a","confirm");
 hudHudSearchPreferenceRecord(store,"member-a","confirm");
 assert.equal(hudHudVoiceSearchReview("The Avengers movie","",hudHudSearchPreferenceRead(store,"member-a")).kind,"submit");
 assert.equal(hudHudVoiceSearchReview("The Avengers movie","",hudHudSearchPreferenceRead(store,"member-b")).kind,"confirm");
 hudHudSearchPreferenceRecord(store,"member-a","decline");
 assert.equal(hudHudVoiceSearchReview("The Avengers movie","",hudHudSearchPreferenceRead(store,"member-a")).kind,"confirm");
 const saved=[...map.values()].join(" ");
 assert.doesNotMatch(saved,/Avengers|movie|utterance|transcript/i);
});
test("no implicit risky or accidental public query, no local storage when disabled",()=>{
 for(const phrase of ["My bank account movie","I hate the Avengers movie","yes","no","um","wait","Can you tell me what movie this is?"]){
  assert.equal(hudHudVoiceSearchReview(phrase).kind,"pass",phrase);
 }
 const store={getItem:()=> "off",setItem:()=>{throw Error("should not write")}};
 assert.deepEqual(hudHudSearchPreferenceRead(store,"person"),{confirmations:0,declines:0});
 assert.doesNotThrow(()=>hudHudSearchPreferenceRecord(store,"person","confirm"));
});
test("closed speech drawer is hidden and inert while preserving unsent draft; silent voice tag fades",()=>{
 const shelf=read("app/search/HudHudSpeechShelf.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-speech-shelf.css");
 assert.match(shelf,/useState<HudHudShelfMode>\("hidden"\)/);
 assert.match(shelf,/child\.inert=mode==="hidden";child\.hidden=mode==="hidden"/);
 assert.match(css,/\.shcSpeechShelf\[data-mode="hidden"\]>:not\(\.shcSpeechShelfGrip\)\{display:none!important;pointer-events:none!important\}/);
 assert.match(card,/data-voice-active=\{voiceIndicatorActive\?"true":"false"\}/);
 assert.match(card,/const voiceIndicatorActive=Boolean\(interimWords\|\|speaking\)/);
 assert.match(css,/\[data-voice-active="false"\]/);
});
test("member and guest use existing recognizer, arrow pipeline and pending correction",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/lib/use-hudhud-guest-voice-caption.ts");
 const home=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(member,/hudHudVoiceSearchReview\(raw,pendingSearchReview.current,searchHabit.current\)/);
 assert.match(member,/pendingSearchReview.current=review.query/);
 assert.match(member,/noteSearchChoice\("confirm"\)/);
 assert.match(member,/setSearch\("".*?\)/);
 assert.match(member,/liveVoiceSubmit.current\(query,"hudhud"\)/);
 assert.match(guest,/hudHudVoiceSearchReview\(full,pendingSearch.current,searchHabit.current\)/);
 assert.match(guest,/callbacks.current.onQuestion\(searchReview.query,"search",searchReview.query\)/);
 assert.doesNotMatch(home,/onPreview:topic=>\{onVoiceQuestion\?\.\(topic\)\}/);
 // This feature adds no recognizer; other existing media features are untouched.
});
