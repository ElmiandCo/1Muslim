import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("Home intro orb renders above the spoken arrival wordmark",()=>{
 const arrival=read("app/search/hudhud-arrival.css");
 const welcome=read("app/search/hudhud-welcome-cue.css");
 const continuity=read("app/search/hudhud-continuity.css");
 // Welcome is an opaque plane at z-index 2 and mounts after the arrival text.
 // Arrival must stay above that plane, and the orb must stay above the wordmark.
 assert.match(welcome,/\.hhPanes>\.hhWelcomeDemo\{[\s\S]*z-index:2/);
 assert.match(arrival,/\.hhPanes>\.hhArrival\{z-index:4\}/);
 assert.match(arrival,/\.hhPanes>\.hhFlight\{z-index:5\}/);
 assert.match(arrival,/\.hhPanes>\.hhOrbHandle\{z-index:6\}/);
 assert.match(continuity,/\.hhPanes>\.hhArrival\{z-index:3/);
});

test("Home intro starts on landing and is not cancelled by pointer or scroll",()=>{
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const cue=read("app/search/HudHudWelcomeCue.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(guest,/welcomeRef\.current\(false,false\)/);
 assert.match(guest,/Landing starts the Home intro automatically/);
 assert.doesNotMatch(guest,/addEventListener\("pointerdown",interrupt/);
 assert.match(guest,/if\(event\.key!=="Escape"\)return/);
 assert.match(member,/greet\(false\)/);
 assert.doesNotMatch(member,/addEventListener\("pointerdown",interruptGreeting/);
 assert.match(member,/if\(event\.key!=="Escape"\)return/);
 assert.match(cue,/Tap to stop/);
 assert.match(cue,/stop\(\)/);
 assert.doesNotMatch(stack,/if\(welcomeActive&&stopWelcome\)\{stopWelcome\(\);return\}/);
});

test("the conversation composer uses photo attach instead of the music-note mic",()=>{
 const card=read("app/search/HudHudHomeThreeCards.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.doesNotMatch(card,/Speak your question|♩/);
 assert.doesNotMatch(card,/onMicrophone/);
 assert.match(card,/aria-label="Add a photo"/);
 assert.match(card,/accept="image\/\*"/);
 assert.match(card,/Photo preview only/);
 assert.match(stack,/<HudHudHomeThirdCard /);
 assert.doesNotMatch(stack,/<HudHudHomeThirdCard[^>]*onMicrophone=/);
});

test("the three Home panes use white day and black night surfaces",()=>{
 const css=read("app/search/hudhud-home-three-cards.css");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(stack,/data-night=\{night\}/);
 assert.match(css,/\.hhPanes\[data-three-cards="true"\]>\.shcStableRoot/);
 assert.match(css,/\.hhPanes\[data-three-cards="true"\]>\.shcRestoredCommandDock/);
 assert.match(css,/\.hhPanes\[data-three-cards="true"\]>\.hhThirdCard/);
 assert.match(css,/background:#fff!important/);
 assert.match(css,/\[data-night="true"\]>\.shcStableRoot/);
 assert.match(css,/background:#030405!important/);
});
