import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudQuietInterrupt,hudHudVoiceSlideStep,hudHudVoiceSearchQuery} from "../app/lib/hudhud-voice-turn.ts";
const file=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("wait once, twice, thrice and HudHud itself stop silently",()=>{
 for(const word of ["wait","Wait wait","wait, wait, wait!","HudHud","Hey HudHud","HudHud wait","stop right there","hold on","pause"]){
  assert.equal(hudHudQuietInterrupt(word),true,word);
  assert.equal(hudHudVoiceSearchQuery(word),"",word);
 }
 for(const word of ["Wait for the next episode","Tell me when to wait","What is HudHud?"]){
  assert.equal(hudHudQuietInterrupt(word),false,word);
 }
});
test("back and forward move a SINGLE actual presentation slide, no AI turn",()=>{
 for(const word of ["go back","back","previous slide","HudHud go back","go back one slide","go to the last slide"]){
  assert.equal(hudHudVoiceSlideStep(word),-1,word);
  assert.equal(hudHudVoiceSearchQuery(word),"",word);
 }
 for(const word of ["next slide","go forward","next","HudHud next slide"]){
  assert.equal(hudHudVoiceSlideStep(word),1,word);
  assert.equal(hudHudVoiceSearchQuery(word),"",word);
 }
 assert.equal(hudHudVoiceSlideStep("Why did the gorilla go back?"),null);
});
test("verbose speech stays outside the search field until a real query emerges",()=>{
 const unfinished="Okay, and so I was just talking and thinking about other things";
 assert.equal(hudHudVoiceSearchQuery(unfinished),"");
 assert.equal(hudHudVoiceSearchQuery("um, and, well, okay"),"");
 assert.equal(hudHudVoiceSearchQuery("But actually, what I want to see right now is how to fight against a gorilla"),"how to fight against a gorilla");
 assert.equal(hudHudVoiceSearchQuery("And we're discussing the slides but my actual question is why do gorillas pound their chests"),"why do gorillas pound their chests");
 assert.equal(hudHudVoiceSearchQuery("HudHud, tell me about pandas"),"tell me about pandas");
 assert.equal(hudHudVoiceSearchQuery("how are rainbows formed"),"how are rainbows formed");
 assert.equal(hudHudVoiceSearchQuery("gorillas"),"gorillas");
 assert.equal(hudHudVoiceSearchQuery("yes"),"");
 assert.equal(hudHudVoiceSearchQuery("how do bees work and"),"");
});
test("existing speech barge-in, search and slide controls use the safe intent filter",()=>{
 const hook=file("app/lib/use-hudhud-barge-in.ts");
 const home=file("app/search/SearchMemberHome.tsx");
 const full=file("app/hudhud/page.tsx");
 const stage=file("app/components/HudHudLayeredPresentation.tsx");
 assert.match(hook,/hudHudQuietInterrupt\(heard\)/);
 assert.match(hook,/hudHudVoiceSlideStep\(heard\)/);
 assert.match(home,/hudHudVoiceSearchQuery\(followed\)/);
 assert.match(home,/hudHudQuietInterrupt\(words\)/);
 assert.match(home,/hudHudVoiceSlideStep\(utterance\|\|words\)/);
 assert.match(full,/hudHudVoiceSearchQuery\(normalized\)/);
 assert.match(full,/hudHudQuietInterrupt\(words\)/);
 assert.match(stage,/onPointerDownCapture=\{revealTransport\}/);
 assert.match(stage,/hldSlideNavigator/);
});
