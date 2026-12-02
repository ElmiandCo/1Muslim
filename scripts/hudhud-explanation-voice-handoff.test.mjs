import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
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
 for(const contract of ["let submitted=false","const finishRecognized=()=>","if(submitted)return","finishRecognized();","try{rec.stop()}catch{}","hudHudReleaseIntroForAnswer(original,voiceOnRef.current)","onError={onAnswerError}","errorMessage={answerFailure}","playHomeImageStory(line,index)"])
  assert.ok(member.includes(contract),contract);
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
