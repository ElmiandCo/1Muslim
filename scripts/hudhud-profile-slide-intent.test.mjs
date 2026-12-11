import test from "node:test";
import assert from "node:assert/strict";
import {hudHudProfileSlideIntent} from "../app/lib/hudhud-profile-slide-intent.mjs";
test("explicit HudHud profile requests stay on Home",()=>{
 for(const text of ["show me my profile","Hey HudHud, open my profile","profile","my profile page","pull up my profile","view the profile"]){
  assert.equal(hudHudProfileSlideIntent(text),true,text);
 }
});
test("profile edits, avatars and ordinary discussion are not intercepted",()=>{
 for(const text of ["show my profile photo","edit my profile","How do I get followers?","show her profile","What is a profile","tell me about my profile","profile settings"]){
  assert.equal(hudHudProfileSlideIntent(text),false,text);
 }
});
