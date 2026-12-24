import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudVoiceSettledPlan as plan} from "../app/lib/hudhud-voice-live-draft.mjs";
import {hudHudOfferedFollowup as offer,hudHudResolveOfferedFollowup as answer} from "../app/lib/hudhud-offered-followup.mjs";
import {approvedPlayback} from "../app/lib/hudhud-approved-playback.ts";
import {hudHudListeningCue as cue} from "../app/lib/hudhud-listening-yield.ts";
import {welcomeDemo} from "../app/lib/hudhud-conversational-welcome.ts";

test("personal turns and checks stay out of public search while explicit requests retain their subject",()=>{
 for(const words of ["How are you doing?","Can you hear me?","I feel lonely","Thanks","I want to talk about my day"]){
  assert.equal(plan(words).kind,"chat",words);assert.equal(plan(words).topic,"");
 }
 for(const words of ["I was wondering if you could","I want to see","Tell me about","Show me Mars and"]){
  assert.equal(plan(words).autoSubmit,false,words);
 }
 for(const words of ["Show me a video about the moon","Could you show me photos of a dog?","Explain the northern lights","Give me a presentation on whales"]){
  assert.equal(plan(words).kind,"search",words);assert.ok(plan(words).topic);
 }
 assert.equal(plan("Show me cats, actually show me dogs").topic,"dogs");
});
test("choices are scoped, ordered and expire, and yes alone cannot choose between two alternatives",()=>{
 const options=offer("Mars","Would you like photos or a summary?","Mars",100);
 assert.equal(answer(options,"yes",110).kind,"clarify");
 assert.match(answer(options,"first",115).query,/photographs of Mars/);
 assert.match(answer(options,"the second one",130).query,/summary about Mars/);
 assert.equal(answer(options,"no",145).kind,"decline");
 assert.equal(answer(options,"first",200000).kind,"new-turn");
 assert.equal(answer(null,"second",151).kind,"none");
 assert.equal(offer("my bank account","Would you like photos or details?"),null);
});
test("playback requires the approved source and exact canonical provider identity",()=>{
 const allowed={videoId:"abcdefghijk",source:"Approved DeepWatch",url:"https://www.youtube.com/watch?v=abcdefghijk"};
 assert.equal(approvedPlayback(allowed),true);
 for(const patch of [{source:"Brave Video Search"},{source:"YouTube Video Search"},{videoId:"abcdefghijx"},{url:allowed.url+"&redirect=attack"}])
  assert.equal(approvedPlayback({...allowed,...patch}),false);
});
test("one cue in a quiet gap, no second acknowledgment and no cue on an unfinished thought",()=>{
 const ctx={quietMs:700,voiceEnabled:true,alreadyAcknowledged:false,visible:true};
 assert.equal(cue("I am feeling overwhelmed today",ctx),"I hear you.");
 assert.equal(cue("I am feeling overwhelmed today",{...ctx,alreadyAcknowledged:true}),null);
 assert.equal(cue("I am feeling overwhelmed because",ctx),null);
 assert.equal(cue("I finally passed the exam",{...ctx,quietMs:100}),null);
});
test("both Home owners keep mic permission separate, hold unfinished speech locally and use one demonstration",()=>{
 const read=file=>readFileSync(new URL("../app/"+file,import.meta.url),"utf8");
 const member=read("search/SearchMemberHome.tsx"),guest=read("search/SearchGuestHudHudHome.tsx");
 const card=read("search/SearchHudHudCardStack.tsx"),caption=read("lib/use-hudhud-guest-voice-caption.ts");
 assert.match(welcomeDemo,/One Muslim.*1Shop.*game, Future City.*Open Space.*PuLsE.*1News.*Halal filter.*Stories/);
 for(const source of [member,guest]){
  assert.match(source,/stopWelcome=/);assert.doesNotMatch(source,/enableWelcome=/);assert.match(source,/userSpeaking.current/);
 }
 assert.match(card,/liveTranscript:"",question/);
 assert.doesNotMatch(card,/hudHudPublicPersonMention\(liveTranscript\)/);
 assert.match(member,/if\(!finalChunk\)return/);
 assert.match(caption,/if\(finals.join\(" "\).trim\(\)!==raw\)\{pending=null;return\}/);
 const cueSource=read("search/HudHudWelcomeCue.tsx");
 assert.doesNotMatch(cueSource,/hhTapCluster|>Tap<|setReady/);
 assert.doesNotMatch(read("search/hudhud-welcome-cue.css")+read("components/hudhud-flight-binding.ts"),/hhTapCluster|hhTapPop/);
 assert.match(member,/smhHeaderSpeaker/);
 const guestHome=read("search/SearchGuestLanding.tsx"),drawer=read("search/HomeAccountDrawer.tsx");
 assert.match(guestHome,/<HomeDrawerHeaderEntry[^\n]*audio=\{\{speaker:\{enabled:voiceOn,onToggle:onToggleVoice\}/);
 assert.match(drawer,/smhHeaderSpeaker smhHomeDrawerToggle/);
 assert.match(drawer,/aria-pressed=\{audio\.speaker\.enabled\} onClick=\{audio\.speaker\.onToggle\}/);
 assert.match(cueSource,/hhTourStop/);
 assert.doesNotMatch(cueSource,/getUserMedia|startRecognition|ensureListening/);
});
test("an early speaker gesture prevents the old travel timer from reopening its prompt",()=>{
 const member=readFileSync(new URL("../app/search/SearchMemberHome.tsx",import.meta.url),"utf8");
 assert.match(member,/soundIntroGate.current&&\s*setAudioIntroPhase\("ready"\)/);
 assert.match(member,/onBoundary:startupGreeting\?index=>/);
});
