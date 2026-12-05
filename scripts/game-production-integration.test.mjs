import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isHudHudGameLaunchRequest} from "../app/lib/hudhud-game-intent.ts";
import {gameAvatarPose,drawGameMan} from "../app/lib/game-avatar-rig.ts";
import {NABAWI_GATES,NABAWI_WALLS,drawNabawiLandmark} from "../app/lib/game-nabawi-landmark.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const card=read("app/search/SearchHudHudCardStack.tsx");
const guest=read("app/search/SearchGuestHudHudHome.tsx");
const member=read("app/search/SearchMemberHome.tsx");
const scene=read("app/components/SharedGameLobby.tsx");
const css=read("app/search/search-hudhud-game-integration.css");
test("natural typed or spoken requests launch the single available game",()=>{
 const launch=[
  "I want to play the One Muslim game",
  "Open 1Muslim game",
  "Let's play 1Muslim game",
  "One Muslim adventure",
  "Start Keemy's Adventure World",
  "Can you open a game?",
  "Can you open up the game for me, please?",
  "Open a game",
  "Open the game",
  "Can I play a game?",
  "Could we play some games?",
  "I wanna play a game",
  "I want to play something",
  "Can I play something?",
  "Can we play something fun?",
  "Let's play",
  "Hey HudHud, let's play!",
  "Let's play something",
  "I'd like to play a game", // variant approved below in helper
  "I wanna play",
  "I want to play now",
  "Let me play",
  "Can I play?",
  "Would you play with me?",
  "Let's play some games",
  "Play the game",
  "Launch a game",
  "Start the game",
  "Take me to the game",
  "Bring me into the game",
  "I want a game",
  "I need a game",
  "Show me the One Muslim game",
  "Please start the 1 Muslim world",
  "One Muslim game",
  "the 1Muslim game",
  "I would love to play a game",
  "Can you load the game?",
  "I feel like playing a game"
 ];
 for(const q of launch)assert.equal(isHudHudGameLaunchRequest(q),true,"should launch: "+q);
});
test("a game noun alone, explanations, negatives and other media never launch",()=>{
 const shouldNot=[
  "What is a game?",
  "Tell me about One Muslim Games",
  "Don't open the One Muslim game",
  "Can you explain the game?",
  "How do I play the One Muslim game?",
  "What's the keyword to open the game?",
  "I want to know how to play the game",
  "Please don't play a game",
  "I don't want to play the game",
  "Can we not play the game?",
  "Let's not play",
  "I'd like to play a game tomorrow",
  "Maybe later I want to play a game",
  "When I say open a game, what happens?",
  "If I say let's play, what happens?",
  "I played a game earlier",
  "We were playing some games yesterday",
  "Can you open something?",
  "Open something",
  "Play some music",
  "Let's play music",
  "Can you play a song?",
  "Play the Qur'an recitation",
  "Do you know any good games?",
  "Are there any games for children?",
  "I want to see pictures of games",
  "What did you call the One Muslim game?",
  "One Muslim Live",
  "I want to play chess",
  "Can you tell me if I can play a game?"
 ];
 for(const q of shouldNot)assert.equal(isHudHudGameLaunchRequest(q),false,"should not launch: "+q);
});
test("actual 3D avatar has distinct motion blends and articulated limbs",()=>{
 const base={timeMs:990,moving:0,turning:0,flying:false,boost:false,verticalSpeed:0,takeoffProgress:1,landingProgress:1,shooting:false};
 const flying=gameAvatarPose({...base,flying:true,moving:1,turning:1.8,boost:true,verticalSpeed:5});
 assert.ok(flying.bank>0);assert.ok(flying.pitch>gameAvatarPose(base).pitch);
 const spheres=[],limbs=[];
 drawGameMan({sphere:(...x)=>spheres.push(x),limb:(...x)=>limbs.push(x)},
  {x:0,y:5,z:0,yaw:.3,suitColor:[.25,.61,.42]},flying,990,"full");
 assert.ok(spheres.length>=15);assert.ok(limbs.length>=8);
});
test("all six mosque gates are physically open and architecture is drawn",()=>{
 assert.equal(NABAWI_GATES.length,6);
 for(const g of NABAWI_GATES)assert.equal(NABAWI_WALLS.some(w=>Math.abs(g.x-w.x)<w.hx+.1&&Math.abs(g.z-w.z)<w.hz+.1),false,g.name);
 const draws=[];drawNabawiLandmark((...x)=>draws.push(x),(...x)=>draws.push(x),163,0,0);
 assert.ok(draws.length>90);
});
test("new game is additive to current Home; prices, Messenger, Qur'an and photo references remain",()=>{
 assert.match(card,/HudHudMessengerComposer/);
 assert.match(card,/SearchLandingVideoIntro/);
 assert.match(card,/HudHudPhotoBrandOverlay/);
 assert.match(card,/MEMBERSHIPS\.map/);
 assert.match(card,/shcTierChooser/);
 assert.match(card,/HudHudInCardGame phase=\{gamePhase\}/);
 assert.match(card,/HudHudGameControls onExit=\{exitRequestedGame\}/);
 assert.match(card,/data-hudhud-game=\{gamePhase\}/);
 assert.match(css,/shcStableRoot\[data-hudhud-game="playing"\]/);
 assert.match(css,/shcGameTierButton/);
 assert.match(scene,/drawGameMan/);
 assert.match(scene,/hitArchitecture/);
 assert.match(guest,/isHudHudGameLaunchRequest\(q\)/);
 assert.match(member,/isHudHudGameLaunchRequest\(original\)/);
});
