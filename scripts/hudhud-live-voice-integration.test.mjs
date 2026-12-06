import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudVoiceFloorAction,hudHudAdaptiveSubmitPauseMs,
 hudHudNaturalMediaIntro} from "../app/lib/hudhud-natural-voice-guidance.ts";
import {hudHudLiveColorCue} from "../app/lib/hudhud-live-color-intent.ts";
const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("actual guest/member Home presentation mounts the ONE local, held color stage",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(card,/import HudHudLiveColorStage from/);
 assert.match(card,/hudHudLiveColorCue\(liveTranscript\)/);
 assert.match(card,/<HudHudLiveColorStage cue=\{heldColorCue\}/);
 assert.match(card,/onExplore=\{name=>onIdlePhotoQuery\("Tell me about the color "\+name\)\}/);
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(member,/<SearchHudHudCardStack /);
 assert.match(guest,/<SearchHudHudCardStack /);
 assert.match(member,/liveTranscript=\{liveTranscript\}/);
 assert.match(guest,/liveTranscript=\{dictation\.caption\.visible/);
});
test("member foreground recognizer previews color while speech finishes; explicit stop yields immediately",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(home,/hudHudVoiceFloorAction\(fresh\)==="yield-now"/);
 assert.doesNotMatch(home,/speechActive\.current&&decision\.kind!=="idle"\)stopAudio\(\)/);
 assert.match(home,/hudHudAdaptiveSubmitPauseMs\(/);
 assert.match(home,/hudHudVoiceCommitPending\(raw,pendingRecognizedDraft\)/);
 assert.match(home,/hudHudVoiceCommitPending\(fresh,pendingRecognizedDraft\)/);
 assert.equal(hudHudVoiceFloorAction("red red red"),"keep-sentence");
 assert.equal(hudHudVoiceFloorAction("wait wait wait"),"yield-now");
 assert.equal(hudHudLiveColorCue("show me the color black")?.hex,"#000000");
 assert.equal(hudHudAdaptiveSubmitPauseMs({words:70}),3000);
});
test("narration and captured speech have separate readable colors while both remain visible",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-live-voice-command.css");
 assert.match(card,/liveUserSpeaking\|\|\(!commandCenter&&showInlineVoice&&liveTopWords.length>0\)/);
 assert.match(card,/liveUserSpeaking&&<HudHudUserIntentCanvas text=\{inlineVoiceText\}/);
 assert.match(card,/showingOffer\?<div className="shcAccessGuide"/);
 assert.match(card,/setCommandHeight\(current=>Math\.max\(current,/);
 assert.match(css,/\.shcInlineSpeech p\{[\s\S]*?color:#1765d1!important/);
 assert.match(css,/\.shcLiveNarratedText,[\s\S]*?color:#147744!important/);
 assert.match(css,/font-size:clamp\(19px,3vw,24px\)!important/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("verified image storyboard never says 'Here is whale' or 'Here is photos'",()=>{
 const storyboard=read("app/lib/hudhud-storyboard.ts");
 assert.match(storyboard,/hudHudNaturalMediaIntro\(/);
 assert.doesNotMatch(storyboard,/narration:"Here is "\+spokenSubject/);
 assert.equal(hudHudNaturalMediaIntro("featured","whale"),"Here's a photo of a whale.");
 assert.equal(hudHudNaturalMediaIntro("gallery","photos of cats"),"Here are photos of cats.");
});

test("member TTS yields at a sentence boundary, but urgent stop stays immediate",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(home,/queuedVoiceTurn=useRef/);
 assert.match(home,/hudHudSpokenSentenceEnded\(spokenText,spokenOffset\)/);
 assert.match(home,/yieldWhenSentenceEnds\(continuous\.text,char\)/);
 assert.match(home,/yieldWhenSentenceEnds\(scene\.narration,char\)/);
 assert.match(home,/if\(flushQueuedVoice\(\)\)return/);
 assert.match(home,/const mode=smart\.autoSubmit\?\(smart\.kind==="chat"\?"chat":"hudhud"\)/);
 assert.match(home,/speechActive\.current&&hudHudVoiceFloorAction\(raw\)==="finish-sentence"/);
 assert.match(home,/hudHudVoiceFloorAction\(fresh\)==="yield-now"/);
 assert.doesNotMatch(home,/speechActive\.current&&decision\.kind!=="idle"/);
});

test("specific sourced requested photo persists until user taps for context",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-live-voice-command.css");
 assert.match(card,/hudHudProvisionalVisualSubject\(question\)&&/);
 assert.match(card,/className="shcRequestedPhotoTap"/);
 assert.match(card,/onIdlePhotoQuery\("Tell me about "\+subject\)/);
 assert.match(card,/galleryPage===0&&selectedGallery\.length===0/);
 assert.match(css,/\.shcRequestedPhotoTap\{/);
});
test("Command Center auto grows but never collapses, and scrolls the page not a moving image",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-live-voice-command.css");
 assert.match(card,/setCommandHeight\(current=>Math\.max\(current,/);
 assert.match(card,/duration=3200/);
 assert.match(card,/const scrollRoot=document\.scrollingElement\|\|document\.documentElement/);
 assert.match(card,/scrollRoot\.scrollTop=from\+\(to-from\)/);
 assert.match(card,/window\.addEventListener\("wheel",stop/);
 assert.match(css,/transition:height 950ms/);
});

test("guest recognizer commits 'submit this' from only an uncommitted draft",()=>{
 const guest=read("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(guest,/hudHudVoiceCommitPending\(fresh,pending\?\.query\|\|""\)/);
 assert.match(guest,/pending=\{snapshot:raw,query:confirmed,topic:confirmed,kind:"search"\}/);
 assert.match(guest,/flush\(\);return;/);
 assert.match(guest,/hudHudAdaptiveSubmitPauseMs\(/);
 assert.doesNotMatch(guest,/stable\?1100:1600/);
});

test("the real narrated barge-in callback never cuts speech for red or benign query",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const start=member.indexOf("onUtterance:words=>");
 assert.ok(start>0);
 const end=member.indexOf(" const submit=(e:FormEvent<HTMLFormElement>)",start);
 assert.ok(end>start);
 const block=member.slice(start,end);
 assert.match(block,/const action=hudHudVoiceFloorAction\(words\)/);
 assert.match(block,/if\(action==="yield-now"\|\|hudHudQuietInterrupt\(words\)\)\{/);
 assert.doesNotMatch(block,/if\(speechActive\.current&&action==="finish-sentence"\)\{/);
 assert.match(block,/stopAudio\(\);triggerSubmitPulse\(\);runQuestion\(query,"hudhud"\)/);
 assert.match(block,/if\(!query\)\{setSearch\(""\);return\}/);
 // New owner-directed contract: on genuine interim words the player fades,
 // and only after full capture does the ordinary stop/submit path finish.
 assert.ok(member.includes("voicePlayer.current?.fadeOut(420)"));
 assert.ok(block.includes("if(voiceYieldingRef.current)stopAudio();"));
});

// Regression from the owner's iPhone volume recording: audio preparation
// must not compete with recognition or blank the Command Center.
test("one mic owner during voice playback; visible command text while preparing",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/recognition\.current=rec;rec\.start\(\)/);
 assert.match(home,/speechPending\|\|speaking\|\|Boolean\(homeStoryboard\?\.playing\)\)return/);
 assert.match(home,/preparing=\{thinking\} voicePending=\{speechPending\}/);
 assert.match(home,/editorial forceCommandCenter introPermissionReady/);
 assert.match(card,/voicePending\?:boolean/);
 assert.doesNotMatch(card,/HudHud is preparing the next sentence/);
 assert.match(card,/const commandText=\(preparing\?"":voicePending\?"":/);
 assert.match(card,/!showingOffer&&!voicePending/);
});

test("Safari barge-in uses bounded backoff instead of repeatedly reopening the mic every 650ms",()=>{
 const hook=read("app/lib/use-hudhud-barge-in.ts");
 assert.match(hook,/restarts=0/);
 assert.match(hook,/Math\.min\(3800,650\+\(restarts\+\+\*550\)\)/);
 assert.match(hook,/attempts=0;restarts=0/);
 assert.match(hook,/retry=setTimeout\(start,restartDelay\(\)\)/);
 assert.doesNotMatch(hook,/retry=setTimeout\(start,650\)/);
});
