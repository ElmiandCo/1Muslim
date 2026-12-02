import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("full HudHud shows interim voice text, records completed voice turns and allows explicit learning",()=>{
 const full=read("app/hudhud/page.tsx");
 assert.match(full,/useHudHudHeardReview\(\)/);
 assert.match(full,/setDraft\(normalized\);setLiveTranscript\(normalized\)/);
 assert.match(full,/rememberHeard\(text,"voice"\)/);
 assert.match(full,/rememberHeard\(words,"interruption"\)/);
 assert.match(full,/<HudHudHeardReview listening=\{listening\|\|bargeInActive\}/);
 assert.match(full,/memoryEnabled&&memorySignedIn\)void memorySave/);
});
test("Search Home uses the same transcript review while leaving search and mic controls intact",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(home,/useHudHudHeardReview\(\)/);
 assert.match(home,/setSearch\(spoken\);setLiveTranscript\(spoken\)/);
 assert.match(home,/rememberHeard\(question,"voice"\)/);
 assert.match(home,/rememberHeard\(words,"interruption"\)/);
 assert.match(home,/<HudHudHeardReview compactHomeMenu listening=\{listening\|\|bargeInActive\}/);
 assert.match(home,/onSubmit=\{submit\}/);
});
test("only user-approved private short notes persist, not raw speech or background conversations",()=>{
 const component=read("app/components/HudHudHeardReview.tsx");
 const server=read("app/api/hudhud/context/route.ts");
 assert.match(component,/React-only, per-visit transcript drafts/);
 assert.match(component,/const MAX_TURNS=12/);
 assert.match(component,/action:"add-note"/);
 assert.match(component,/Approve & remember/);
 assert.match(component,/No site-wide changes/);
 assert.match(component,/Account chat history is saved only when you turn on/);
 assert.doesNotMatch(component,/localStorage|sessionStorage|MediaRecorder|navigator\.mediaDevices\.getUserMedia/);
 assert.match(server,/db\.auth\.getUser\(\)/);
 assert.match(server,/action==="remember"\|\|action==="add-note"/);
 assert.match(server,/cleanHudHudPersonalText\(body\.text,400\)/);
 assert.match(server,/verifiedHudHudNotes/);
 assert.match(server,/user\.id/);
});
test("minimal transcript button does not expand the layout and desktop chrome rests after narration",()=>{
 const css=read("app/components/hudhud-heard-review.css");
 const home=read("app/search/search-member-home.css");
 const full=read("app/hudhud/hudhud.css");
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 const lcss=read("app/components/hudhud-layered-presentation.css");
 assert.match(css,/\.hhrPanel/);
 assert.match(css,/@media\(max-width:560px\)/);
 assert.match(home,/\.smhPage \.smhWelcome \.smhHeardRow\{position:relative/);
 assert.match(full,/\.hudPage \.hudComposerArea>\.hhrRoot\{position:absolute/);
 assert.match(layered,/data-resting=\{Boolean\(storyboard&&!storyboard\.playing&&!playbackPaused&&!speaking\)\}/);
 assert.match(lcss,/data-resting="true"/);
 assert.match(lcss,/\.hldNarrationToggle/);
 assert.match(lcss,/prefers-reduced-motion/);
});

test("quiet voice line replaces Heard count without losing voice controls or privacy",()=>{
 const component=read("app/components/HudHudHeardReview.tsx");
 const css=read("app/components/hudhud-heard-review.css");
 const home=read("app/search/SearchMemberHome.tsx");
 const full=read("app/hudhud/page.tsx");
 assert.match(component,/type HudHudVoiceState=/);
 assert.match(component,/labels\[status\]/);
 assert.match(component,/interruptionReady&&status==="speaking"/);
 assert.match(component,/onToggleMic/);
 assert.match(component,/onToggleVoice/);
 assert.match(component,/onStopSpeaking/);
 assert.doesNotMatch(component,/Heard\{heardTurns\.length/);
 assert.match(component,/briefCommand\.test\(turn\.text\)/);
 assert.match(component,/source==="voice"/);
 assert.match(component,/recent\.slice\(0,2\)/);
 assert.match(component,/setMemoryOpen\(v=>!v\)/);
 assert.match(component,/onClick=\{\(\)=>choose\(turn\)\}/);
 assert.match(component,/action:"add-note"/);
 assert.doesNotMatch(component,/localStorage|sessionStorage|MediaRecorder|navigator\.mediaDevices\.getUserMedia/);
 assert.match(css,/width:min\(348px,calc\(100vw - 28px\)\)/);
 const statusIndex=home.indexOf('<div className="smhHeardRow">');
 const formIndex=home.indexOf('<form className={"smhSearchForm"');
 assert.ok(statusIndex>=0&&statusIndex<formIndex,"Voice status must precede the Home search bar");
 assert.match(home,/onToggleMic=\{\(\)=>\{/);
 assert.match(home,/onToggleVoice=\{toggleVoice\}/);
 assert.match(full,/onToggleVoice=\{\(\)=>saveVoice\(!readAloud\)\}/);
});

test("member Home de-duplicates voice status while full HudHud retains its detailed status",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const component=read("app/components/HudHudHeardReview.tsx");
 const full=read("app/hudhud/page.tsx");
 assert.match(home,/<HudHudHeardReview compactHomeMenu listening=\{listening\|\|bargeInActive\}/);
 assert.match(component,/compactHomeMenu\?"Say anything":labels\[status\]/);
 assert.match(component,/!compactHomeMenu&&<i className=\{"hhrDot"/);
 assert.match(component,/!compactHomeMenu&&\(interruptionReady/);
 assert.match(component,/aria-label=\{"HudHud "\+labels\[status\]/);
 assert.match(component,/aria-label="HudHud voice controls and activity"/);
 assert.match(component, /\{listening\?"Pause mic":"Start mic"\}/);
 assert.match(component,/onToggleMic&&<button/);
 assert.doesNotMatch(full,/compactHomeMenu/);
 assert.doesNotMatch(home,/with HudHud · tap mic to speak|message=\{listening\?"with HudHud/);
});
