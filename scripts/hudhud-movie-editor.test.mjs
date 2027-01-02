import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const layer=source("app/components/HudHudLayeredPresentation.tsx");
const css=source("app/components/hudhud-movie-editor.css");
const member=source("app/search/SearchMemberHome.tsx");
const guest=source("app/search/SearchGuestHudHudHome.tsx");
const stack=source("app/search/SearchHudHudCardStack.tsx");
const focus=source("app/hudhud/HudHudFocusStage.tsx");

test("five small premium icons and no fast-forward control",()=>{
 for(const icon of ["grid","previous","pause","play","next","reset"])
  assert.match(source("app/components/HudHudMovieIcon.tsx"),new RegExp('name==="'+icon+'"'));
 assert.match(layer,/aria-label="Reset and clear the current presentation"/);
 assert.match(layer,/aria-label="Next presentation slide"/);
 assert.match(layer,/aria-label="Previous presentation slide"/);
 assert.match(layer,/Show presentation grid/);
 assert.doesNotMatch(layer,/fast.forward|2x|speedMultiplier/i);
});

test("still-image grid selects only approved photos; narration and source video have independent controls",()=>{
 assert.match(layer,/gridEntries=useMemo/);
 assert.match(layer,/sceneIndex:index/);
 const picker=layer.slice(layer.indexOf("const chooseGridEntry="),layer.indexOf("const quoteKey="));
 assert.ok(picker.startsWith("const chooseGridEntry="));
 assert.match(picker,/if\(entry.kind!=="image"\|\|!entry.src\|\|isBlockedPhoto\(entry.src\)\)return/);
 assert.match(picker,/setPinnedPhoto\(full\?\{\.\.\.full,src:entry.src\}/);
 assert.match(picker,/setGridOpen\(false\);setPhotoPage\(0\);setMediaExpanded\(false\)/);
 assert.doesNotMatch(picker,/setViewIndex|setBrowsing|onPlayFrom|onSelectSlide|onPause|setVideoPlaying|setVideoMenuOpen/);
 assert.match(layer,/gridEntries\.filter\(entry=>entry.kind==="image"&&entry.src&&!isBlockedPhoto\(entry.src\)\)/);
 assert.match(layer,/event\.stopPropagation\(\);chooseGridEntry\(entry\)/);
 assert.match(layer,/kind:"video"/);
 assert.match(layer,/setVideoMenuOpen\(open=>!open\);setShowVideo\(true\);setVideoPlaying\(false\)/);
 assert.match(layer,/onPlayFrom\??\.?\(chosen\)/);
 assert.match(layer,/<HudHudClipPlayer/);
 const sourcePlayer=source("app/components/HudHudClipPlayer.tsx");
 assert.match(sourcePlayer,/youtube-nocookie\.com\/embed/);
 assert.match(sourcePlayer,/autoplay:"1",mute:"1",playsinline:"1"/);
});

test("gallery and controls stay inside existing media; 1s fade and reduced-motion",()=>{
 assert.match(layer,/<div id="hudhud-media-grid" className="hldMovieGrid"/);
 assert.match(layer,/<nav className="hldSlideNavigator"/);
 assert.match(layer,/onPointerDownCapture=\{revealTransport\}/);
 assert.match(css,/transition:opacity 1s ease/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(css,/height:100vh|min-height:100vh/);
});

test("reset stops existing audio and clears only this presentation on both Home flows",()=>{
 assert.match(layer,/stopVerseRecitation\(\);setGridOpen\(false\);setVideoPlaying\(false\)/);
 assert.match(layer,/setClearedKey\(presentationKey\)/);
 assert.match(member,/onReset=\{closeQuranPresentation\}/);
 assert.match(member,/stopAudio\(\);homeImageReply.current=null/);
 assert.doesNotMatch(member,/stopRecognition\(\);stopAudio\(\);homeImageReply.current=null/);
 assert.match(member,/setHomeStoryboard\(null\);setCardReply\(null\);setRequest\(null\)/);
 assert.match(guest,/stop\(\);lastLine.current=null;(?:pendingAssistantOffer.current=null;)?setLine\(null\);setStoryboard\(null\)/);
 assert.match(stack,/onReset=\{requestPresentationReset\}/);
 assert.match(stack,/onStopForReset\?\.\(\)/);
 assert.match(focus,/onReset=\{onStoryboardInterrupt\}/);
});
