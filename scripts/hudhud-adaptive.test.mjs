import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {interfaceAction,contextualRecap} from "../app/lib/hudhud-interface.ts";
import {acousticTurn,voiceTimings,shortCompleteTurn,continuousVoiceEnabled} from "../app/lib/hudhud-acoustic-turn.ts";

test("Home intent is anchored and rejects negation, quotes and hypothetical instructions",()=>{
 for(const [words,action] of [
  ["Go back to normal",{kind:"reset"}],["Open The Chat",{kind:"chat",mode:"full"}],
  ["HudHud, could you please close the chat?",{kind:"chat",mode:"hidden"}],
  ["Expand this image",{kind:"focus",expanded:true}],["Make the image small",{kind:"focus",expanded:false}],
  ["make this chat smaller",{kind:"chat",mode:"half"}],["Rotate the cards sideways",{kind:"rotate",angle:90,both:true}],
  ["Rotate this card 90 degrees.",{kind:"rotate",angle:90,both:false}],
  ["Turn these cards 180 degrees",{kind:"rotate",angle:180,both:true}],
  ["Switch to night mode",{kind:"theme",night:true}],["day mode",{kind:"theme",night:false}],
  ["Show me something interesting",{kind:"discover"}],["undo that",{kind:"undo"}],["show me a visual presentation",{kind:"present"}]
 ])assert.deepEqual(interfaceAction(words),action,words);
 for(const unsafe of ['"close the chat"',"Don’t expand this image","What if I say open the chat?",
  "rotate my browser","turn my phone sideways","rotate the card 40 degrees","do not go back to normal","show me something interestingly"])
  assert.equal(interfaceAction(unsafe),null,unsafe);
 assert.match(contextualRecap("The sky is blue. Something else."),/^The sky is blue\. For more/);
 assert.doesNotMatch(contextualRecap(""),/we discussed/i);
});
test("fast endpoint needs complete stable speech and an independent native pause in either order",t=>{
 t.mock.timers.enable({apis:["setTimeout"]});
 global.document={hidden:false};t.after(()=>{delete global.document});
 let at=0,fired=0;
 const clock=voiceTimings(()=>at),turn=acousticTurn(clock,()=>at);
 const advance=ms=>{at+=ms;t.mock.timers.tick(ms)};
 const ready=()=>turn.final("Why is the sky blue?",()=>{fired++;return true});
 ready();advance(1000);assert.equal(fired,0);
 turn.start();ready();advance(1000);assert.equal(fired,0);
 turn.end();advance(229);assert.equal(fired,0);advance(1);assert.equal(fired,1);
 advance(90);clock.playing("ack");advance(480);clock.playing("answer");
 assert.deepEqual(clock.stats().answer,{count:1,p50:800,p95:800});
 assert.equal(clock.stats().ack.p50,320);
 turn.start();turn.end();advance(100);ready();advance(130);assert.equal(fired,2);
 turn.start();assert.equal(clock.stats().resumedWithin800ms,1);
 ready();turn.end();advance(100);turn.start();advance(500);assert.equal(fired,2);
 ready();turn.end();turn.update();advance(450);assert.equal(fired,2);
 turn.start();ready();turn.end();document.hidden=true;advance(450);assert.equal(fired,2);
 document.hidden=false;turn.start();turn.end();ready();turn.dispose();advance(500);assert.equal(fired,2);
 for(const line of ["tell me about","how are you and","what is the","I said stop","show me cats actually dogs","how are you feeling about"])
  assert.equal(shortCompleteTurn(line),false,line);
 assert.equal(continuousVoiceEnabled(),false);
});
test("guest and member use a single shelf, existing gesture controllers and optional foreground recognition",()=>{
 const read=name=>readFileSync(new URL("../app/"+name,import.meta.url),"utf8");
 for(const file of ["SearchMemberHome","SearchGuestLanding"]){
  const text=read("search/"+file+".tsx");
  assert.match(text,/<HudHudHomeTheme night=\{night\}/);assert.match(text,/interfaceAction\(/);
 }
 for(const file of ["search/SearchMemberHome.tsx","lib/use-hudhud-guest-voice-caption.ts"]){
  const text=read(file);assert.match(text,/endpoint\.start\(/);assert.match(text,/endpoint\.end\(/);
  assert.match(text,/endpoint\.final\(/);assert.match(text,/continuousVoiceEnabled\(\)/);
 }
 const hook=read("search/useHudHudAdaptive.ts");
 assert.match(hook,/10000/);assert.match(hook,/delete host.dataset.sleeping/);
 assert.match(hook,/cam.reset\(\);chat\("hidden"\)/);
 assert.match(hook,/hudhud:theme-preview/);assert.match(hook,/removeAttribute\("data-demonstrating"\)/);
 assert.doesNotMatch(hook,/orientation\.lock|requestFullscreen|getUserMedia/);
 assert.match(read("search/HudHudDualMedia.tsx"),/gestures.current\?\.rotate\(orientation.current\)/);
 assert.match(read("search/HudHudSpeechShelf.tsx"),/hudhud:shelf/);
});
