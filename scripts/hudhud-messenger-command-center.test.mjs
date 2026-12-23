import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("the one original Command Center remains full-sized from idle to conversation",()=>{
 const jsx=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-transparent-command-captions.css");
 assert.match(jsx,/const dockedCommand=editorial&&!allowCardDrag/);
 assert.match(jsx,/className="shcRestoredCommandDock"/);
 assert.match(jsx,/aria-label="HudHud Command Center, spoken words and your microphone transcript"/);
 assert.match(jsx,/data-speech-retained/);
 assert.match(css,/height:max\(var\(--shc-command-height, 218px\), clamp\(355px,43svh,495px\)\)!important/);
 assert.match(css,/min-height:355px!important/);
 assert.match(css,/>\.shcVoiceEntrance\{/);
 assert.match(css,/position:relative!important;inset:auto!important/);
 assert.match(css,/flex:1 1 auto!important;min-height:0!important;max-height:100%!important/);
 assert.match(css,/overflow-x:hidden!important;overflow-y:auto!important/);
 assert.match(css,/transition:none!important/);
 assert.doesNotMatch(css,/\.shcTierButton\b|\.shcPhotoFloat\b|\.hldMedia\b/);
});

test("user and HudHud speakers show distinct color/alignment and word-fade behavior",()=>{
 const jsx=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-transparent-command-captions.css");
 assert.match(jsx,/hudHudMessengerCaptionWords\(inlineVoiceText,9\)/);
 assert.match(jsx,/className="shcInlineSpeech shcSpeakerUser shcUserTopSpeech"/);
 assert.match(jsx,/data-messenger-speaker="hudhud"/);
 assert.match(jsx,/className="shcMessengerWord shcUserTopWord"/);
 assert.match(jsx,/aria-label=\{liveUserWordsText\}/);
 assert.match(jsx,/const liveUserSpeaking=commandCenter&&Boolean\(interimWords\)/);
 assert.match(jsx,/hudHudUnexpiredTopWords\(userWordTrail,topWordFirstSeen.current,now\)/);
 assert.match(jsx,/aria-hidden="true"\>\{word\.text\}/);
 assert.match(css,/background:rgba\(35,137,221,\.075\)!important/);
 assert.match(css,/background:rgba\(33,148,83,\.055\)!important/);
 assert.match(css,/@keyframes shcMessengerWordTrail/);
 assert.match(css,/animation:shcMessengerWordTrail 5s/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/forced-colors:active/);
 // No extra recording, persistence, subscription, or browser permission.
 assert.doesNotMatch(jsx,/localStorage\.setItem\([^\n]*messenger|sessionStorage\.setItem\([^\n]*messenger/);
});

test("remove only Next Scenes preview carousel on Search Home; retain temporary play/pause/slideshow transport",()=>{
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/search/hudhud-transparent-command-captions.css");
 const style=read("app/search/search-hudhud-stable-presentation.css");
 // Home explicitly opts out of rendering the thumbnail section, but other
 // presentation views can still offer their original inline source images.
 assert.match(layer,/\(!staticHomeMedia&&inlinePhotos\.length>0\)&&/);
 assert.match(layer,/className="hldInlinePhotoSection"/);
 // This is the real temporary presentation editor, NOT the removed rail.
 assert.match(layer,/const movieTransport=scenes\.length>0&&!unifiedTrack\?placeTransport/);
 assert.match(layer,/className="hldSlideNavigator"/);
 assert.match(layer,/placeTransport\(<HudHudVisualTrack/);
 assert.match(layer,/revealTransport\(\)/);
 assert.match(layer,/aria-label="Previous presentation slide"/);
 assert.match(layer,/aria-label="Next presentation slide"/);
 assert.match(layer,/Pause HudHud narration/);
 assert.match(layer,/Resume HudHud narration/);
 assert.match(css,/--shc-filmstrip-space:64px!important/);
 assert.match(css,/--shc-filmstrip-space:62px!important/);
 assert.match(style,/height:calc\(clamp\(465px,70svh,665px\) - 148px \+ var\(--shc-filmstrip-space\)\)!important/);
 assert.match(style,/--shc-static-bottom:calc\(var\(--shc-filmstrip-space\) \+ 84px\)!important/);
 assert.doesNotMatch(css,/\.hldSlideNavigator\s*\{|\.hldSlideReplay\s*\{|\.shcTierChooser\s*\{/);
});


test("live user speaker is a stationary right-edge You label on a transparent backing",()=>{
 const jsx=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-transparent-command-captions.css");
 assert.match(jsx,/<span className="shcInlineSpeechLabel" aria-hidden="true">You<\/span>/);
 assert.doesNotMatch(jsx,/"You · speaking"|"You · heard"|"You · listening"|"You said"/);
 assert.match(css,/\.shcSpeechNow>\.shcInlineSpeech\[data-messenger-speaker="user"\]>\.shcInlineSpeechLabel\{/);
 assert.match(css,/top:0!important;right:8px!important;bottom:auto!important;left:auto!important/);
 assert.match(css,/transform:none!important;transition:none!important;animation:none!important/);
 assert.match(css,/width:100%!important;max-width:100%!important/);
 assert.match(css,/background:transparent!important;background-image:none!important/);
 assert.match(css,/text-align:left!important/);
 assert.match(css,/forced-colors:active/);
 assert.doesNotMatch(css,/\.hldMedia\s*\{|\.shcTierChooser\s*\{/);
});


test("silent microphone on/off handoff never produces a blue synthetic user caption or a toggling empty panel",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-transparent-command-captions.css");
 assert.match(card,/const showInlineVoice=Boolean\(interimWords\);/);
 assert.match(card,/const inlineVoiceText=interimWords;/);
 assert.match(card,/HudHudUserIntentCanvas\s+text=\{liveUserWordsText\}\s+active=\{liveUserSpeaking\|\|fadingUserWords\}/);
 assert.doesNotMatch(card,/"Listening… speak now"/);
 assert.doesNotMatch(card,/!liveTranscript\.trim\(\)&&!listening&&!errorMessage/);
 assert.match(card,/const idleCommand=commandCenter&&!hasReply/);
 assert.match(card,/const quietSince=useRef<number\|null>\(null\)/);
 assert.match(card,/micListeningNow\.current=listening/);
 assert.match(card,/\[canShowQuietNudge,quietEpoch\]/);
 assert.match(card,/onCommandCenterTap\?\.\(\)/);
 assert.match(card,/className="shcQuietNudge"/);
 assert.match(css,/\.shcQuietNudge\{/);
 assert.match(css,/transition:none!important;animation:none!important/);
 assert.doesNotMatch(css,/\.hldMedia\s*\{|\.shcTierChooser\s*\{/);
});
test("exact 4.5-second, 1.5-second and 8-second quiet nudges are deterministic",async()=>{
 const {hudHudQuietNudgeAt,hudHudQuietNudgeText}=await import("../app/lib/hudhud-quiet-command-nudge.ts");
 assert.equal(hudHudQuietNudgeAt(0,false),"none");
 assert.equal(hudHudQuietNudgeAt(4499,false),"none");
 assert.equal(hudHudQuietNudgeAt(4500,false),"tap");
 assert.equal(hudHudQuietNudgeText("tap"),"Tap to Speak");
 assert.equal(hudHudQuietNudgeAt(5999,false),"tap");
 assert.equal(hudHudQuietNudgeAt(6000,false),"none");
 assert.equal(hudHudQuietNudgeAt(7999,false),"none");
 assert.equal(hudHudQuietNudgeAt(8000,false),"tap-guide");
 assert.equal(hudHudQuietNudgeText("tap-guide"),"Tap this area to start talking with HudHud.");
 assert.equal(hudHudQuietNudgeAt(20000,false),"tap-guide");
 assert.equal(hudHudQuietNudgeAt(4500,true),"already-listening");
 assert.equal(hudHudQuietNudgeAt(5999,true),"already-listening");
 assert.equal(hudHudQuietNudgeAt(6000,true),"none");
 assert.equal(hudHudQuietNudgeAt(8000,true),"listening-guide");
 assert.match(hudHudQuietNudgeText("listening-guide"),/I’m listening/);
 assert.equal(hudHudQuietNudgeAt(Number.NaN,false),"none");
});
test("quiet guidance is text-only and never toggles browser permission, audio or photo controls",()=>{
 const nudge=read("app/lib/hudhud-quiet-command-nudge.ts");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 assert.doesNotMatch(nudge,/fetch\(|localStorage|sessionStorage|MediaRecorder|getUserMedia|speechSynthesis|\.toggle\(/);
 assert.match(card,/canShowQuietNudge&&quietNudge!=="none"&&hasReply&&!showInlineVoice&&!micTapNotice&&!listening/);
 assert.match(card,/role="status" aria-live="polite" aria-atomic="true"/);
 assert.match(card,/setQuietEpoch\(epoch=>epoch\+1\)/);
 assert.match(card,/togglePanelMicrophone\(true\)/);
 assert.match(card,/const tapToStartSpeaking=\(\)=>/);
 assert.match(card,/const dockedCommand=editorial&&!allowCardDrag/);
 assert.match(card,/className="shcTierChooser"/);
 const css=read("app/search/hudhud-transparent-command-captions.css");
 assert.doesNotMatch(css,/\.shcPhotoEntrance\s*\{|\.shcTierChooser\s*\{|\.hldMedia\s*\{/);
});

// The Messenger dock is tested by the standard production prebuild chain.
import "./hudhud-messenger-spoken-words.test.mjs";

test("microphone acknowledgement, listening state and idle tap guidance never overlap",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const dock=read("app/search/hudhud-messenger-home.css");
 assert.match(card,/micTapNotice&&!showInlineVoice&&!liveTranscript\.trim\(\)&&<div key=\{micNoticeEpoch\} className="shcMicTypewriterNotice"/);
 assert.match(card,/canShowQuietNudge&&quietNudge!=="none"&&hasReply&&!showInlineVoice&&!micTapNotice&&!listening/);
 assert.match(card,/Mic on/);
 assert.match(dock,/\.shcSpeechNow>\.shcMicTypewriterNotice\{/);
 assert.match(dock,/position:relative!important;inset:auto!important/);
 assert.match(dock,/white-space:normal!important;overflow-wrap:anywhere!important/);
 assert.doesNotMatch(dock,/\.shcMicTypewriterNotice\{\s*position:absolute/);
});


test("speech capture confirms only real native start, recovers stalled Safari mic, and replaces mic notice on first words",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const media=read("app/search/search-hudhud-tight-photo-pricing.css");
 assert.match(member,/rec\.onstart=\(\)=>\{/);
 assert.match(member,/nativeStarted=true;clearLaunchTimeout\(\)/);
 assert.match(member,/launchTimeout=window\.setTimeout\(\(\)=>\{/);
 assert.match(member,/if\(nativeStarted\|\|recognition\.current!==rec\)return/);
 assert.match(member,/recognition\.current=null;[\s\S]*?rec\.onstart=null;rec\.onerror=null;rec\.onend=null;rec\.onresult=null/);
 assert.match(member,/Microphone did not start\. Tap again to allow access/);
 assert.doesNotMatch(member,/rec\.start\(\);setListening\(true\)/);
 assert.match(card,/if\(!liveTranscript\.trim\(\)\)return;[\s\S]*?expectedMicState\.current=null;[\s\S]*?setMicTapNotice\(""\)/);
 assert.match(card,/micTapNotice&&!showInlineVoice&&!liveTranscript\.trim\(\)/);
 assert.match(card,/import "\.\/search-hudhud-tight-photo-pricing\.css"/);
 assert.match(media,/\[data-command-passage="false"\]\[data-offer-active="false"\]/);
 assert.match(media,/--shc-idle-photo-price-lift:clamp\(44px,8svh,70px\)/);
 assert.match(media,/margin-bottom:calc\(14px - var\(--shc-idle-photo-price-lift\)\)!important/);
 assert.match(media,/\.shcStack>\.shcTierChooser\{/);
 assert.doesNotMatch(media,/object-fit:cover|\.hldMedia\{|\.shcPhotoFloat>img\{/);
});


test("iPhone regression: the large HudHud panel never shows prior blue user words; history stays separate",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const dock=read("app/search/hudhud-messenger-home.css");
 const transparent=read("app/search/hudhud-transparent-command-captions.css");
 assert.match(card,/const liveUserSpeaking=commandCenter&&Boolean\(interimWords\)/);
 assert.doesNotMatch(card,/speechEchoVisible|retainedUserWords/);
 assert.match(card,/fadingUserWords=!interimWords&&liveTopWords.length>0&&!speaking&&!storyboard\?\.playing/);
 assert.match(card,/data-active-speaker=\{userOwnsSpeechStage\?"user":"hudhud"\}/);
 assert.match(card,/const currentSpeakerLabel=userOwnsSpeechStage\?"You":commandCenter\?"HudHud"/);
 assert.match(card,/userOwnsSpeechStage&&<div/);
  assert.match(card,/silentHudHudText\?displayNarration.trim\(\).split/);
  assert.doesNotMatch(card,/HudHud finishing thought/);
 assert.match(card,/\{!userOwnsSpeechStage&&\(visualConfirmation\.trim\(\)\?/);
 assert.match(card,/!visibleCommandText\.trim\(\)\?null:<p>\{visibleCommandText\}<\/p>\)\}/);
 assert.match(card,/const activeSpeechScroll=useRef<HTMLDivElement>\(null\)/);
 assert.match(card,/ref=\{activeSpeechScroll\}/);
 assert.match(card,/current\.scrollTo\(\{top:bottom,behavior:reduce\?"auto":"smooth"\}\)/);
 assert.match(card,/const speechHistoryScroll=useRef<HTMLElement>\(null\)/);
 assert.match(card,/ref=\{speechHistoryScroll\} role="log"/);
 assert.match(card,/dockedCommand\?\(speechHistoryScroll\.current\|\|commandScroll\.current\)/);
 assert.match(card,/setLiveTopWords\(hudHudUnexpiredTopWords\(userWordTrail/);
 assert.match(card,/setTimeout\(\(\)=>setLiveTopWords\(\[\]\),180\)/);
 assert.match(dock,/\.shcSpeechNow\[data-active-speaker="user"\]>\.shcInlineSpeech/);
 assert.match(dock,/position:relative!important/);
 assert.match(dock,/inset:auto!important;top:auto!important;right:auto!important/);
 assert.match(dock,/overflow:hidden!important;\s*scroll-snap-type:none!important/);
 assert.match(dock,/\.shcSpeechHistory\{\s*flex:0 1 27%!important/);
 assert.match(dock,/overflow-x:hidden!important;overflow-y:auto!important/);
 assert.match(dock,/\.shcCinemaStage:has\(>\.shcMessengerSpokenWords\[data-live-words="0"\]\)>\.shcCinemaNow/);
 assert.match(dock,/prefers-reduced-motion:reduce/);
 assert.match(dock,/forced-colors:active/);
 assert.match(transparent,/color:#1169aa!important/);
 assert.match(transparent,/color:#136c46!important/);
 assert.doesNotMatch(dock,/\.shcTierChooser\s*\{|\.shcPhotoFloat>img\s*\{|\.hldMedia\s*\{/);
});
