import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudSpeechDecision} from "../app/lib/hudhud-speech-decision.ts";
import {hudHudExplanationPrompt,hudHudPhotoOnlyPrompt,hudHudReleaseIntroForAnswer,hudHudCommitRecognizedQuestion} from "../app/lib/hudhud-explanation-voice-policy.ts";
const src=(name)=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
test("Explanatory questions speak; photos can remain quiet",()=>{
 assert.equal(hudHudExplanationPrompt("OK explain to me how cats became domesticated"),true);
 assert.equal(hudHudExplanationPrompt("Tell me about cats"),true);
 assert.equal(hudHudExplanationPrompt("Why did cats become pets?"),true);
 assert.equal(hudHudExplanationPrompt("How do cats behave?"),true);
 assert.equal(hudHudExplanationPrompt("Show me photos of cats"),false);
 assert.equal(hudHudPhotoOnlyPrompt("OK show me photos of cats"),true);
 assert.equal(hudHudPhotoOnlyPrompt("explain this photo"),false);
});
test("Explicit Voice off stays off; a real explanatory question releases intro gate",()=>{
 assert.equal(hudHudReleaseIntroForAnswer("explain cat domestication",true),true);
 assert.equal(hudHudReleaseIntroForAnswer("explain cat domestication",false),false);
 assert.equal(hudHudReleaseIntroForAnswer("show cat photos",true),false);
});
test("Any real follow-up with Voice ON releases the landing mute gate",()=>{
 assert.equal(hudHudReleaseIntroForAnswer("ants",true),true);
 assert.equal(hudHudReleaseIntroForAnswer("Here",true),true);
 assert.equal(hudHudReleaseIntroForAnswer("tell me about bats",true),true);
 assert.equal(hudHudReleaseIntroForAnswer("show me photos of bats",true),false);
 assert.equal(hudHudReleaseIntroForAnswer("Here",false),false);
});

test("Home editors can swipe any number of storyboard scenes and restart the selected voice",()=>{
 const member=src("app/search/SearchMemberHome.tsx");
 const guest=src("app/search/SearchGuestHudHudHome.tsx");
 const stack=src("app/search/SearchHudHudCardStack.tsx");
 const stage=src("app/components/HudHudLayeredPresentation.tsx");
 const css=src("app/components/hudhud-layered-presentation.css");
 assert.ok(stage.includes('className="hldSlideNavigator"'));
 assert.ok(stage.includes("{chosen+1} / {scenes.length}"));
 assert.ok(stage.includes('aria-label="Previous presentation slide"'));
 assert.ok(stage.includes('aria-label="Next presentation slide"'));
 assert.ok(stage.includes("onTouchStart={touchBegin} onTouchEnd={touchFinish}"));
 assert.ok(stage.includes("if(staticHomeMedia){go(dx<0?1:-1);return}"));
 assert.ok(stage.includes("if(!browsing||staticHomeMedia||videoPlaying||showMediaInfo)return"));
 assert.ok(stage.includes("if(onSelectSlide)onSelectSlide(next)"));
 assert.ok(stage.includes("onPlayFrom?.(chosen)"));
 assert.ok(stack.includes("onSelectSlide={onSelectSlide}"));
 assert.ok(member.includes("onSelectSlide={sceneIndex=>{"));
 assert.ok(member.includes("setHomeStoryboard(previous=>previous?{...previous,sceneIndex,activeChar:-1,playing:false}:previous)"));
 assert.ok(guest.includes("onSelectSlide={index=>{"));
 assert.ok(guest.includes("setStoryboard(previous=>previous?{...previous,sceneIndex:index,activeChar:-1,playing:false}:previous)"));
 assert.match(css,/\.hldSlideNavigator\{/);
 assert.match(css,/\.hldSlideReplay\{/);
 // The full-bleed hero and pricing row are not replaced for navigation.
 assert.ok(stack.includes('className="shcTierChooser"'));
 assert.ok(stack.includes('className="shcPhotoFloat"'));
});

test("A failed or stalled iPhone voice transport cannot leave Pause stuck on screen",()=>{
 const player=src("app/lib/hudhud-ai-voice-player.ts");
 const member=src("app/search/SearchMemberHome.tsx");
 const guest=src("app/search/SearchGuestHudHudHome.tsx");
 assert.ok(player.includes("startTimer=window.setTimeout(()=>finish(false),10000)"));
 assert.ok(player.includes("stallTimer=window.setTimeout(()=>signal.abort(),18000)"));
 assert.ok(member.includes("allowNativeFallback:true"));
 assert.ok(guest.includes("allowNativeFallback:true"));
 assert.ok(member.includes("if(!played){\n      // Never appear to be narrating through silent slides"));
 assert.ok(member.includes("setHomeStoryboard({...target,sceneIndex,activeChar:-1,playing:false})"));
 assert.ok(guest.includes("setStoryboard({...base,sceneIndex:i,activeChar:-1,playing:false})"));
 assert.ok(member.includes("playHomeImageStory(homeImageReply.current.line,homeImageReply.current.index,homeStoryboard?.sceneIndex??0)"));
});

test("Recognized voice requests complete once while bare Yes needs confirmation",()=>{
 assert.equal(hudHudCommitRecognizedQuestion("OK explain to me how cats became domesticated",""),"submit");
 assert.equal(hudHudCommitRecognizedQuestion("OK explain to me how cats became domesticated","OK explain to me how cats became domesticated"),"none");
 assert.equal(hudHudCommitRecognizedQuestion("yes",""),"choice");
 assert.equal(hudHudCommitRecognizedQuestion("OK",""),"choice");
 assert.equal(hudHudCommitRecognizedQuestion("show me photos of cats",""),"submit");
 assert.equal(hudHudCommitRecognizedQuestion("",""),"none");
});
test("Existing Home commits Safari silence when onend fails without duplicate billable turns",()=>{
 const member=src("app/search/SearchMemberHome.tsx");
 for(const contract of ['let spoken="",consumed="",pendingRecognizedDraft=""',"const finishRecognized=()=>","if(recognition.current!==rec)return","finishRecognized();","hudHudAdaptiveSubmitPauseMs({","hudHudReleaseIntroForAnswer(original,voiceOnRef.current)","onError={onAnswerError}","errorMessage={answerFailure}","playHomeImageStory(line,index)"])
  assert.ok(member.includes(contract),contract);
 assert.doesNotMatch(member,/try\{rec\.stop\(\)\}catch\{\}/);
});
test("Failed explanation is surfaced in existing movable glass speech card",()=>{
 const stage=src("app/profile/ProfileImmersiveStage.tsx");
 const stack=src("app/search/SearchHudHudCardStack.tsx");
 assert.ok(stage.includes("onErrorRef.current?.(message,q)"));
 assert.ok(stage.includes("I couldn't retrieve the explanation right now"));
 assert.ok(stack.includes("errorMessage.trim()"));
 assert.ok(stack.includes("shcVoiceCopy shcCommandCopy"));
});

test("Shared 100/day exhaustion no longer silences all members who have their own remaining turns",()=>{
 const api=src("app/api/discover/ask/route.ts");
 assert.ok(api.includes("HUDHUD_GLOBAL_DAILY_SAFETY_LIMIT"));
 assert.ok(api.includes("globalConfigured:1000"));
 assert.ok(api.includes("Math.max(500,Math.min(5000"));
 assert.ok(api.includes("reserve_hudhud_v2_turn"));
 assert.ok(!api.includes("Number(process.env.HUDHUD_DAILY_AI_LIMIT)||100"));
});

test("foreground speech routes personal dialogue, research, interruption and end without leaking interim speech",()=>{
 assert.deepEqual(hudHudSpeechDecision("Okay, that's enough"),{kind:"end",query:""});
 assert.deepEqual(hudHudSpeechDecision("go back"),{kind:"slide",query:"",step:-1});
 assert.equal(hudHudSpeechDecision("wait wait").kind,"pause");
 assert.equal(hudHudSpeechDecision("I'm feeling anxious and need someone to talk to").kind,"chat");
 assert.equal(hudHudSpeechDecision("How do supernovae form?").kind,"search");
 assert.equal(hudHudSpeechDecision("mm hmm").kind,"idle");
 const home=src("app/search/SearchMemberHome.tsx");
 const guest=src("app/lib/use-hudhud-guest-voice-caption.ts");
 const intro=src("app/components/HudHudHomeIntro.tsx");
 assert.match(home,/consumed=snapshot;finishRecognized\(\);spoken=""/);
 assert.match(guest,/consumed=item\.snapshot;submitted\.current=item\.query/);
 assert.match(home,/window\.dispatchEvent\(new Event\("1muslim:hudhud:voice-finish-presentation"\)\)/);
 assert.doesNotMatch(intro,/nasheed\.mp3|audio\.play\(\)|new Audio\(/);
});
