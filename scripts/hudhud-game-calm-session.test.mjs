import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudAdmitGame,HUDHUD_GAME_SESSION_KEY,HUDHUD_GAME_TRIAL_MS,HUDHUD_GAME_TRIAL_INVITATION} from "../app/lib/hudhud-game-session.ts";
const source=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("exactly one 60s preview, then untimed session; no billing state",()=>{
 assert.equal(HUDHUD_GAME_TRIAL_MS,60_000);
 const values=new Map(),store={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
 assert.equal(hudHudAdmitGame(store),"preview");
 assert.equal(values.get(HUDHUD_GAME_SESSION_KEY),"preview-seen");
 assert.equal(hudHudAdmitGame(store),"unlimited");
 assert.equal(values.get(HUDHUD_GAME_SESSION_KEY),"unlimited");
 assert.equal(hudHudAdmitGame(null,false),"preview");
 assert.equal(hudHudAdmitGame(null,true),"unlimited");
});
test("optional charitable pitch, not a $5 paid entitlement or an automatic sound",()=>{
 assert.match(HUDHUD_GAME_TRIAL_INVITATION,/optionally support/);
 assert.match(HUDHUD_GAME_TRIAL_INVITATION,/cannot contribute now/);
 assert.doesNotMatch(HUDHUD_GAME_TRIAL_INVITATION,/five.dollar|\$5/i);
 const home=source("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/hudHudAdmitGame\(store,gameSeenThisMount\.current\)/);
 assert.match(home,/gameTrialPrompt&&gamePhase==="off"/);
 assert.match(home,/onClick=\{hearGameInvitation\}/);
 assert.doesNotMatch(home,/setTimeout\(\(\)=>hearGameInvitation/);
 assert.match(home,/HudHudGameControls onExit=\{exitRequestedGame\}/);
 assert.match(home,/onMessengerSend\("Tell me briefly about optional one-dollar lifetime/);
 assert.doesNotMatch(home,/new SpeechSynthesisUtterance|speechSynthesis\.speak/);
});
test("game starts countdown only after interactive ready and pauses when tab hidden",()=>{
 const game=source("app/search/HudHudInCardGame.tsx");
 assert.match(game,/phase!=="playing"\|\|access!=="preview"\|\|!ready/);
 assert.match(game,/document\.hidden/);
 assert.match(game,/visibilitychange/);
 assert.match(game,/onTrialEndRef\.current\?\.\(\)/);
 assert.match(game,/Unlimited adventure/);
});
