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
 assert.match(jsx,/className="shcInlineSpeech shcSpeakerUser" data-messenger-speaker="user"/);
 assert.match(jsx,/data-messenger-speaker="hudhud"/);
 assert.match(jsx,/className="shcMessengerWord"/);
 assert.match(jsx,/aria-label=\{liveUserWordsText\}/);
 assert.match(jsx,/showInlineVoice&&liveTopWords.length>0/);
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
 assert.match(layer,/const movieTransport=scenes\.length>0\?/);
 assert.match(layer,/className="hldSlideNavigator"/);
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
