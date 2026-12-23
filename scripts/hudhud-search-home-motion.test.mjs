import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {SEARCH_HOME_LISTEN_MOTION,SEARCH_HOME_AUDIO_MOTION,
 audioTravelFromSpeaker,shouldShowAudioIntro,memberAudioGestureKey,memberAudioLaterKey}
 from "../app/search/search-home-intro.ts";

const source=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("six-second centered listening indicator slides two seconds then collapses a second later",()=>{
 assert.deepEqual(SEARCH_HOME_LISTEN_MOTION,{
  centeredMs:6000,slideMs:2000,collapseDelayMs:1000,collapseMs:650});
 const tsx=source("app/search/SearchMemberHome.tsx");
 const css=source("app/search/search-member-home.css");
 assert.match(tsx,/if\(!listening\|\|!member\?\.id\|\|listenIntroStarted\.current\)return/);
 assert.match(tsx,/listenIntroStarted\.current=true/);
 assert.match(tsx,/setListeningIntroPhase\("gliding"\),centeredMs/);
 assert.match(tsx,/setListeningIntroPhase\("left"\),centeredMs\+slideMs/);
 assert.match(tsx,/setListeningIntroPhase\("compact"\),centeredMs\+slideMs\+collapseDelayMs/);
 assert.match(tsx,/listenIntroTimers\.current\)clearTimeout\(timer\)/);
 assert.match(tsx,/smhListeningLabel/);
 assert.match(tsx,/aria-label="Pause HudHud microphone listening"/);
 assert.match(css,/\.smhVoiceLineListening\.smhListenPhasegliding/);
 assert.match(css,/left:max\(9px,calc\(\(100% - 800px\)\/2 \+ 9px\)\)/);
 assert.match(css,/transition:left 2000ms/);
 assert.match(css,/\.smhVoiceLineListening\.smhListenPhasecompact \.smhListeningLabel/);
 assert.match(css,/max-width:0;opacity:0;transform:scaleX\(\.1\)/);
 assert.match(css,/max-width 650ms/);
});
test("first signed-in audio CTA travels four seconds from the actual header speaker to center",()=>{
 assert.equal(SEARCH_HOME_AUDIO_MOTION.travelMs,4000);
 const route=audioTravelFromSpeaker({left:12,top:30,width:38,height:38},{width:390,height:844});
 assert.equal(route.fromX,12+19-195);
 assert.equal(route.fromY,30+19-844*.44);
 assert.ok(Math.abs(route.downX)>Math.abs(route.nearX));
 assert.ok(Math.abs(route.downY)>Math.abs(route.nearY));
 assert.ok(route.overshootX>0);
 const tsx=source("app/search/SearchMemberHome.tsx");
 const css=source("app/search/search-member-home.css");
 assert.match(tsx,/ref=\{headerSpeaker\} className="smhHeaderSpeaker"/);
 assert.match(tsx,/getBoundingClientRect\(\)/);
 assert.match(tsx,/setAudioIntroPhase\(reduced\(\)\?"ready":"travel"\)/);
 assert.match(tsx,/setAudioIntroPhase\("ready"\),SEARCH_HOME_AUDIO_MOTION\.travelMs/);
 assert.match(css,/@keyframes smhSpeakerJourney/);
 assert.match(css,/4000ms cubic-bezier/);
 for(const n of [27,69,86,100])assert.ok(css.includes(n+"%{transform:translate"),"missing easing waypoint "+n);
 assert.match(css,/\.smhVoiceIntroActive \.smhHeaderSpeaker\{opacity:0;pointer-events:none\}/);
});
test("audio gesture requires explicit tap, persists per member, and Not now never claims it was granted",()=>{
 const prefs=new Map(),tabPrefs=new Map();
 const store=m=>({getItem:key=>m.get(key)??null,setItem:(key,value)=>m.set(key,value)});
 const persistent=store(prefs),tab=store(tabPrefs);
 assert.equal(shouldShowAudioIntro("alice",persistent,tab),true);
 persistent.setItem(memberAudioGestureKey("alice"),"1");
 assert.equal(shouldShowAudioIntro("alice",persistent,tab),false);
 assert.equal(shouldShowAudioIntro("bob",persistent,tab),true);
 tab.setItem(memberAudioLaterKey("bob"),"1");
 assert.equal(shouldShowAudioIntro("bob",persistent,tab),false);
 assert.equal(shouldShowAudioIntro("",persistent,tab),false);
 const tsx=source("app/search/SearchMemberHome.tsx");
 assert.match(tsx,/player\.prime\(\);[\s\S]*soundIntroGate\.current=false/);
 assert.match(tsx,/localStorage\.setItem\(memberAudioGestureKey\(member\.id\),"1"\)/);
 assert.match(tsx,/sessionStorage\.setItem\(memberAudioLaterKey\(member\.id\),"1"\)/);
 assert.match(tsx,/if\(soundIntroGate\.current\)\{onEnd\?\.\(\);return\}/);
 assert.match(tsx,/setHudHudVoiceEnabled\(true\)/);
 assert.match(tsx,/setHudHudVoiceEnabled\(false\)/);
 assert.match(tsx,/disabled=\{audioIntroPhase==="travel"\}/);
 assert.match(tsx,/Tap the speaker to enable audio playback on this device/);
 assert.match(tsx,/Not now/);
});
test("sound animation is accessible, nonblocking, respects reduced motion and preserves Safari media restrictions",()=>{
 const tsx=source("app/search/SearchMemberHome.tsx");
 const css=source("app/search/search-member-home.css");
 assert.match(tsx,/role="group" aria-label="Enable HudHud sound on this device"/);
 assert.match(tsx,/aria-label="Enable HudHud voice audio"/);
 assert.match(css,/\.smhAudioIntroOverlay\{position:fixed;inset:0;z-index:950;pointer-events:none\}/);
 assert.match(css,/\.smhAudioIntroPrompt\{[\s\S]*pointer-events:auto/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/\.smhAudioIntroSpeaker,\.smhAudioIntroPrompt\{animation:none!important;transition:none!important\}/);
 assert.doesNotMatch(tsx,/navigator\.permissions\.request\(\{name:"audio"/);
 assert.doesNotMatch(tsx,/new Audio\("\/audio\/welcome"/);
});
