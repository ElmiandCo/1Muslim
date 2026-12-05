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
test("named user request starts game; questions and negative commands do not",()=>{
 for(const q of ["I want to play the One Muslim game","Open 1Muslim game","Let's play 1Muslim game","One Muslim adventure","Start Keemy's Adventure World"])
  assert.equal(isHudHudGameLaunchRequest(q),true,q);
 for(const q of ["What is a game?","Tell me about One Muslim Games","Don't open the One Muslim game","Can you explain the game?","Launch a game"])
  assert.equal(isHudHudGameLaunchRequest(q),false,q);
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
