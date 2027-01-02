import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {hudHudSpeechDecision} from "../app/lib/hudhud-speech-decision.ts";
import {hudHudMeaningfulInterim,hudHudListeningCue} from "../app/lib/hudhud-listening-yield.ts";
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

test("Home editors can explicitly select any storyboard scene and restart its voice; still-photo swipes stay independent",()=>{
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
 const touch=stage.slice(stage.indexOf("const touchFinish="),stage.indexOf("const bringForward="));
 assert.match(touch,/\["photo","generated","topic","none"\]\.includes\(mediaKind\)&&!videoMode/);
 assert.match(touch,/if\(mediaExpanded\)nextPhotoPage\(dx<0\?1:-1\);\s*else swipePhoto\(dx<0\?1:-1\);\s*return;/);
 const go=stage.slice(stage.indexOf("const go="),stage.indexOf("const keyNav="));
 assert.match(go,/if\(staticHomeMedia&&scenes\.length>1\)/);
 assert.match(go,/const next=Math\.max\(0,Math\.min\(scenes\.length-1,chosen\+direction\)\)/);
 assert.match(go,/if\(onSelectSlide\)onSelectSlide\(next\)/);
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
 assert.ok(player.includes("cancelStart=watchPlayback(10000,()=>finish(false))"));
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

test("new voice-to-text makes HudHud duck narration while preserving one active recognizer",()=>{
 const player=src("app/lib/hudhud-ai-voice-player.ts");
 const member=src("app/search/SearchMemberHome.tsx");
 const guest=src("app/search/SearchGuestHudHudHome.tsx");
 const recognizer=src("app/lib/use-hudhud-guest-voice-caption.ts");
 const card=src("app/search/SearchHudHudCardStack.tsx");
 const style=src("app/search/search-hudhud-voice-yield.css");
 assert.match(player,/function fadeOut\(durationMs=420\)/);
 assert.match(player,/pcm\.gain\.linearRampToValueAtTime\(\.0001,now\+duration\/1000\)/);
 assert.match(player,/html\.volume=Math\.max\(0,startVolume\*/);
 assert.match(player,/if\(epoch===turn\)stop\(\)/);
 assert.match(player,/return \{play,stop,fadeOut,pause,resume/);
 assert.match(member,/voicePlayer\.current\?\.fadeOut\(420\)/);
 const tree=ts.createSourceFile("SearchMemberHome.tsx",member,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 let interim;
 const visit=node=>{
  if(ts.isCallExpression(node)&&ts.isIdentifier(node.expression)&&node.expression.text==="useHudHudBargeIn"){
   const options=node.arguments[0];
   if(options&&ts.isObjectLiteralExpression(options)){
    const property=options.properties.find(item=>ts.isPropertyAssignment(item)&&item.name.getText(tree)==="onInterim");
    if(property&&ts.isArrowFunction(property.initializer))interim=property.initializer.body.getText(tree);
   }
  }
  ts.forEachChild(node,visit);
 };visit(tree);
 assert.ok(interim,"existing barge-in recognizer owns an onInterim callback");
 assert.match(interim,/if\(!storyPausedRef\.current\)yieldVoiceForUser\(words\)/);
 assert.match(member,/voiceYielding\)\&\&\!thinking\&\&\!nameEditor/);
 assert.match(guest,/player\.current\?\.fadeOut\(420\)/);
 assert.ok(member.includes("if(voiceAckSent.current)voicePlayer.current?.fadeOut(190)"));
 assert.ok(guest.includes("if(voiceAckSent.current)player.current?.fadeOut(190)"));
 const barge=src("app/lib/use-hudhud-barge-in.ts");
 assert.ok(barge.includes("if(actual===output&&/^(?:uh huh|mm hmm|mmm|oh|okay)$/.test(actual))return true;"));
 assert.match(guest,/onInterim:words=>\{/);
 assert.match(recognizer,/callbacks\.current\.onInterim\?\.\(full\)/);
 assert.match(card,/className="shcVoiceYieldGhost"/);
 assert.match(card,/aria-hidden="true">\{yieldingNarration\.phrase\}/);
 assert.match(style,/470ms cubic-bezier/);
 assert.match(style,/prefers-reduced-motion:reduce/);
 // The static acknowledgment is the ONLY backchannel speech payload; there
 // is no new user recording, stored transcript or external image request.
 assert.match(member,/voicePlayer\.current\.play\(cue\)/);
 assert.match(guest,/player\.current\.play\(cue\)/);
 assert.doesNotMatch(src("app/lib/hudhud-listening-yield.ts"),/localStorage|sessionStorage|fetch\(|MediaRecorder/);
});

test("quiet acknowledgement is restrained, non-overlapping and independent of private speech",()=>{
 for(const word of ["Hello","Wait","Stop right there","I'm telling you"]){
  assert.equal(hudHudMeaningfulInterim(word),true,word);
 }
 for(const filler of ["hmm","um","uh","mm-hmm","uh huh"]){
  assert.equal(hudHudMeaningfulInterim(filler),false,filler);
 }
 const quiet={quietMs:830,voiceEnabled:true,alreadyAcknowledged:false,visible:true};
 assert.equal(hudHudListeningCue("I found a fascinating book",quiet),"Mm-hmm.");
 assert.equal(hudHudListeningCue("I was reading a very interesting book today",quiet),"Uh-huh.");
 assert.equal(hudHudListeningCue("One two three four five six seven eight nine ten eleven twelve thirteen",quiet),"I'm listening.");
 for(const context of [
  {...quiet,quietMs:400},{...quiet,voiceEnabled:false},
  {...quiet,visible:false},{...quiet,alreadyAcknowledged:true}
 ])assert.equal(hudHudListeningCue("I found a fascinating book",context),null);
 for(const unfinished of ["Wait wait", "Stop right there","I was thinking about", "I'm going to the"]){
  assert.equal(hudHudListeningCue(unfinished,quiet),null,unfinished);
 }
});
