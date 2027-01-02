import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 HUDHUD_CINEMATIC_IMAGE_FADE_MS,
 HUDHUD_CINEMATIC_TEXT_FADE_MS,
 HUDHUD_COMPLETED_STORY_HOLD_MS,
 hudHudMayRestoreOriginal
} from "../app/lib/hudhud-cinematic-timing.ts";
const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("six full seconds AFTER real completion, followed by a 1.5 second dissolve",()=>{
 assert.equal(HUDHUD_COMPLETED_STORY_HOLD_MS,6000);
 assert.equal(HUDHUD_CINEMATIC_IMAGE_FADE_MS,1500);
 assert.ok(HUDHUD_CINEMATIC_TEXT_FADE_MS>=1000);
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(stack,/},HUDHUD_COMPLETED_STORY_HOLD_MS\);/);
 assert.match(stack,/},HUDHUD_CINEMATIC_IMAGE_FADE_MS\);/);
 assert.ok(stack.indexOf("requestPresentationReset();")>stack.indexOf("HUDHUD_COMPLETED_STORY_HOLD_MS"));
 assert.match(stack,/onStopForReset\?\.\(\)/);
});

test("a pause, a manual selected slide, TTS failure or the wrong answer is never completion",()=>{
 const line={content:"Film one. Film two."},other={content:line.content};
 const completedPresentation={line,at:Date.now()};
 const state={line,completedPresentation,preparing:false,speaking:false,
  storyboardPlaying:false,playbackPaused:false,resetFading:false};
 assert.equal(hudHudMayRestoreOriginal(state),true);
 assert.equal(hudHudMayRestoreOriginal({...state,completedPresentation:null}),false);
 assert.equal(hudHudMayRestoreOriginal({...state,line:other}),false);
 assert.equal(hudHudMayRestoreOriginal({...state,completedPresentation:{line,at:0}}),false);
 for(const field of ["preparing","speaking","storyboardPlaying","playbackPaused","resetFading"]){
  assert.equal(hudHudMayRestoreOriginal({...state,[field]:true}),false,field);
 }
});

test("both signed-in and guest narrators signal natural end only, cancel on new interaction",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(member,/if\(completedNormally\)setCompletedPresentation\(\{line,at:Date\.now\(\)\}\)/);
 assert.match(member,/completedNormally=false/);
 // The same reset now also cancels a pending voice-to-text backchannel.
 assert.ok(member.includes("const stopAudio=()=>{"));
 assert.ok(member.includes("cancelVoiceAck();"));
 assert.ok(member.includes("queuedVoiceTurn.current=null;"));
 assert.ok(member.includes("setCompletedPresentation(null);"));

 assert.match(guest,/setCompletedPresentation\(\{line:answer,at:Date\.now\(\)\}\)/);
 assert.ok(guest.includes("const stop=()=>{"));
 assert.ok(guest.includes("cancelVoiceAck();voiceYielding.current=false;"));
 assert.ok(guest.includes("setCompletedPresentation(null);"));
 for(const file of [member,guest])assert.match(file,/completedPresentation=\{completedPresentation\}/);
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(stack,/autoReturnInteracted\.current/);
 assert.match(stack,/onPointerDownCapture/);
 assert.match(stack,/if\(document\.hidden\|\|autoReturnInteracted\.current\)return/);
});

test("keep the previous DECODED photo visible through slow or interrupted provider loads",()=>{
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(stage,/const lastSettledPicture=useRef<Photo\|null>\(null\)/);
 // Readiness belongs to the current scene's decode, not just a URL.
 assert.match(stage,/if\(img\.decode\)await img\.decode\(\);\s*if\(!live\)return;\s*if\(!img\.naturalWidth\|\|!img\.naturalHeight\)\{failed\(\);return\}\s*if\(!stop\(\)\)return;\s*lastSettledPicture\.current=photo;setLoadedPicture\(\{key:pictureKey,src:photo\.src\}\)/);
 assert.match(stage,/const loadedPhotoSrc=loadedPicture\?\.key===pictureKey\?loadedPicture\.src:""/);
 assert.match(stage,/const previousPicture=previousPictureState\?\.key===pictureKey&&\s*approvedRetainedPicture\(previousPictureState\.photo\)\?previousPictureState\.photo:null/);
 const retention=stage.slice(stage.indexOf("const approvedRetainedPicture="),stage.indexOf("const previousPicture="));
 assert.match(retention,/candidate\?\.src&&!candidate\.pinned&&\s*!portraitMode&&!privateConversation&&!isBlockedPhoto\(candidate\.src\)/);
 assert.match(retention,/visualEvidence\(candidate\.title\|\|"",compound\)/);
 assert.match(retention,/hudHudApprovedPlaceVisual\(candidate\.src,visualQuestion,line\.content,candidate\.pageUrl\)/);
 assert.match(retention,/hudHudPhotoAssetKey\(candidate\.src\)===hudHudPhotoAssetKey\(syncedPhoto\.src\)&&\s*hudHudPhotoMatchesSpokenCue\(candidate\.title\|\|"",syncedCue\)/);
 assert.match(retention,/!hudHudPhotoReservedForOtherScene\(candidate,perScenePhotos,visualIndex\)&&\s*approvedFallback\(candidate\)&&matchesContext\(candidate\.title\|\|"",exactBeat\)/);
 assert.match(stage,/return\(\)=>\{stop\(\)\}/);
 assert.match(stage,/const stop=\(\)=>\{\s*if\(!live\)return false;\s*live=false;window\.clearTimeout\(timer\);img\.onload=null;img\.onerror=null;\s*return true;/);
 assert.match(stage,/const failed=\(\)=>\{if\(stop\(\)\)imageLoadFailed\(photo\.src\)\}/);
 assert.match(stage,/timer=window\.setTimeout\(failed,8000\)/);
 assert.match(stage,/catch\{failed\(\)\}/);
 assert.match(stage,/const old=sameAnswer&&lastSettledPicture\.current\?\.src!==photo\?\.src&&\s*approvedRetainedPicture\(lastSettledPicture\.current\)\?\s*lastSettledPicture\.current:null/);
 assert.match(stage,/lastSettledPicture\.current=null/);
 assert.match(stage,/HUDHUD_IMAGE_DISSOLVE_MS\+100/);
 assert.match(stage,/HUDHUD_CINEMATIC_IMAGE_FADE_MS/);
});

test("crossfade and spoken-scene entrances last >=1s without changing media geometry",()=>{
 const css=read("app/search/search-hudhud-cinematic-return.css");
 const home=read("app/search/search-hudhud-live-words.css");
 const layered=read("app/components/hudhud-layered-presentation.css");
 assert.match(css,/transition:opacity 1500ms/);
 assert.match(css,/animation-duration:1150ms/);
 assert.match(css,/shcPhotoFloat>img\.shcHomeReturnOriginal/);
 assert.match(css,/shcHomeReturnOriginal/);
 assert.match(css,/shcCinematicOriginalReturn 1500ms/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(home,/@keyframes shcCaptionReset/);
 assert.match(layered,/transition:opacity 1500ms/);
 assert.doesNotMatch(css,/height:\s*(?:100vh|100dvh)|position:\s*fixed/);
});

test("original idle image and white Command Center fade before reset without clearing unrelated user data",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(stack,/resetFading&&<img className="shcHomeReturnOriginal" src=\{galleryPhoto\.imageUrl\}/);
 assert.match(stack,/<img key=\{frameKey\+"\|"\+imageUrl\} className=/);
 assert.doesNotMatch(stack,/shcHomeReturnPhotos|shcHomeReturnPrevious/);
 assert.match(stack,/if\(completedPresentation\?\.line===line\)autoReturnInteracted\.current=true/);
 assert.match(stack,/onReset\?\.\(\)/);
 assert.doesNotMatch(read("app/lib/hudhud-cinematic-timing.ts"),/localStorage|cookie|billing|secret|window|fetch\(/);
});
