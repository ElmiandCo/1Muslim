import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {HUDHUD_PHOTO_IDLE_MS,HUDHUD_PHOTO_FADE_MS,
 HUDHUD_VOICE_INPUT_EVENT,HUDHUD_PHOTO_TOUCH_SELECTOR,isHudHudPhotoTarget}
 from "../app/lib/hudhud-photo-dismiss.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("photo dismissal timing is eight seconds AFTER narration then a two-second fade",()=>{
 assert.equal(HUDHUD_PHOTO_IDLE_MS,8000);
 assert.equal(HUDHUD_PHOTO_FADE_MS,2000);
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 const css=read("app/hudhud/hudhud-focus.css");
 assert.match(stage,/const timer=window\.setTimeout\(dismissPhoto,HUDHUD_PHOTO_IDLE_MS\)/);
 assert.match(stage,/storyboardActive&&storyboard\?\.playing/);
 assert.match(stage,/speakingAt\?\.sessionId===sessionId&&speakingAt\.index===latestIndex/);
 assert.match(stage,/setPhotoFading\(true\)/);
 assert.match(stage,/setVisible\(false\)/);
 assert.match(stage,/HUDHUD_PHOTO_FADE_MS/);
 assert.match(stage,/clearTimeout\(timer\)/);
 assert.match(stage,/photoOnScreen\|\|!visible\|\|idle/);
 assert.match(css,/\.hudFocusCard\.hudImageDismissing/);
 assert.match(css,/opacity:0!important/);
 assert.match(css,/transition:opacity 2s ease-in-out/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("outside tap including above the search starts fading, without blocking actual click",()=>{
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 assert.match(stage,/document\.addEventListener\("pointerdown",down,true\)/);
 assert.match(stage,/document\.removeEventListener\("pointerdown",down,true\)/);
 assert.match(stage,/isHudHudPhotoTarget\(event\.target\)/);
 assert.match(stage,/dismissPhoto\(\)/);
 assert.match(stage,/onStoryboardInterrupt\?\.\(\)/);
 const pointerHandler=stage.slice(stage.indexOf("const down=(event:PointerEvent)=>"),stage.indexOf("const move=()=>"));
 assert.doesNotMatch(pointerHandler,/event\.preventDefault\(\)/);
 assert.match(stage,/photoFadingRef\.current/);
 assert.equal(isHudHudPhotoTarget(null),false);
 assert.equal(isHudHudPhotoTarget({closest:()=>null}),false);
 for(const interactive of [".hudStoryGalleryPhoto",".hudStoryHero",".hudImageInfoPanel"]){
  assert.ok(HUDHUD_PHOTO_TOUCH_SELECTOR.includes(interactive));
  assert.equal(isHudHudPhotoTarget({closest:(selector)=>selector.includes(interactive)?{}:null}),true);
 }
});
test("touching or swiping photos resets the countdown and interrupts the fade if necessary",()=>{
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 assert.match(stage,/photoPointerActive\.current=true;resetPhotoTimer\(\)/);
 assert.match(stage,/if\(photoPointerActive\.current\)resetPhotoTimer\(\)/);
 assert.match(stage,/document\.addEventListener\("pointermove",move,true\)/);
 assert.match(stage,/document\.addEventListener\("pointerup",up,true\)/);
 assert.match(stage,/document\.addEventListener\("pointercancel",up,true\)/);
 assert.match(stage,/if\(photoFadingRef\.current\)\{photoFadingRef\.current=false;setPhotoFading\(false\)\}/);
 assert.match(stage,/setPhotoEngagement\(n=>n\+1\)/);
 assert.match(stage,/photoEngagement\]\);/);
 assert.match(stage,/historyOpen\|\|imageInfoOpen\|\|photoFading/);
});
test("green microphone interim speech dismisses photos and previews recognized words in Search",()=>{
 assert.equal(HUDHUD_VOICE_INPUT_EVENT,"1muslim:hudhud-voice-input");
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 const chat=read("app/hudhud/page.tsx");
 assert.match(home,/rec\.interimResults=true/);
 assert.match(home,/setLiveTranscript\(spoken\)/);
 assert.match(home,/setSearch\(correctedPreview\)/);
  assert.match(home,/const correctedPreview=hudHudVoiceLiveDraft\(smartInterim.context\|\|spoken\)/);
 assert.match(home,/if\(spoken\)window\.dispatchEvent\(new CustomEvent\(HUDHUD_VOICE_INPUT_EVENT/);
 assert.match(home,/rec\.continuous=true/);
 assert.match(home,/hudHudAdaptiveSubmitPauseMs\(/);
 assert.match(home,/plan\.silenceMs\+\(allFinal\?0:500\)/);
 assert.match(home,/dictationSilence\.current/);
 assert.ok(home.indexOf("setLiveTranscript(spoken)")<home.indexOf('if(spoken)window.dispatchEvent'));
 assert.doesNotMatch(home,/setSearch\(final\?cleanQuery:existingText\)/);
 assert.match(chat,/rec\.interimResults=true/);
 assert.match(chat,/setDraft\(hudHudVoiceSearchQuery\(normalized\)\)/);
 assert.match(chat,/window\.dispatchEvent\(new CustomEvent\(HUDHUD_VOICE_INPUT_EVENT,\{detail:\{text:normalized/);
 assert.ok(chat.indexOf("setDraft(hudHudVoiceSearchQuery(normalized))")<chat.indexOf('window.dispatchEvent(new CustomEvent(HUDHUD_VOICE_INPUT_EVENT,{detail:{text:normalized'));
 assert.match(stage,/window\.addEventListener\(HUDHUD_VOICE_INPUT_EVENT,onVoice\)/);
 assert.match(stage,/if\(detail\?\.text\?\.trim\(\)\)dismissPhoto\(\)/);
 assert.match(stage,/window\.removeEventListener\(HUDHUD_VOICE_INPUT_EVENT,onVoice\)/);
});
test("unrelated answer media and history stay safe: photos only, no new permission demands",()=>{
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 assert.match(stage,/latest\?\.images\?\.length/);
 assert.match(stage,/currentScene\.kind==="image"/);
 assert.match(stage,/currentScene\.kind==="gallery"/);
 assert.match(stage,/latest\.presentation\?\.kind==="image"/);
 assert.match(stage,/if\(!photoOnScreen\|\|!visible\|\|busy\|\|historyOpen\)return/);
 assert.match(stage,/onStoryboardInterrupt\?\.\(\)/);
 assert.match(stage,/setHistoryOpen\(true\)/);
 assert.doesNotMatch(stage,/deleteImage|removeImageFromServer|deletePost/);
});
