import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {interfaceAction,contextualRecap} from "../app/lib/hudhud-interface.ts";
import {acousticTurn,voiceTimings,shortCompleteTurn,continuousVoiceEnabled,shortLocalVoiceTurn,HUDHUD_LOCAL_VOICE_SETTLE_MS,HUDHUD_LOCAL_VOICE_FALLBACK_MS} from "../app/lib/hudhud-acoustic-turn.ts";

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
 const ready=()=>turn.final("Tell me about the sky",()=>{fired++;return true});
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
test("short final questions cancel on resumed speech, old or silent output never counts",t=>{
 t.mock.timers.enable({apis:["setTimeout"]});
 global.document={hidden:false};t.after(()=>{delete global.document});
 let at=0,count=0;
 const clock=voiceTimings(()=>at),turn=acousticTurn(clock,()=>at);
 const advance=ms=>{at+=ms;t.mock.timers.tick(ms)};
 const ask=()=>{turn.start();turn.final("Why is the sky blue?",()=>{count++;return true});turn.end()};
 ask();advance(119);assert.equal(count,0);
 ask();advance(120);assert.equal(count,1);
 const interrupted=clock.output("ack");
 assert.equal(clock.stats().ack.count,0);
 ask();advance(120);interrupted();assert.equal(clock.stats().ack.count,0);
 advance(180);const acknowledge=clock.output("ack");acknowledge();advance(80);acknowledge();
 assert.equal(clock.stats().ack.p50,300);
 advance(300);clock.output("answer")();
 assert.deepEqual(clock.stats().answer,{count:1,p50:680,p95:680});
 assert.equal(clock.output("answer"),undefined);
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

test("member voice reuses the same request and aborts superseded, cancelled and unmounted work",async()=>{
 const {default:ts}=await import("typescript");
 const code=readFileSync(new URL("../app/profile/ProfileImmersiveStage.tsx",import.meta.url),"utf8");
 const js=ts.transpileModule(code,{fileName:"stage.tsx",compilerOptions:{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const calls=[],prepare={current:null},exports={};
 let mount,unmount;
 const react={useRef:current=>({current}),useState:value=>[value,()=>{}],
  useImperativeHandle:(ref,create)=>ref.current=create(),
  useLayoutEffect:effect=>{unmount=effect()},useEffect:effect=>{mount=effect}};
 const dependencies={react,"react/jsx-runtime":{jsx:()=>null,jsxs:()=>null},
  "../lib/hudhud-language-preference":{hudHudResponseLanguage:()=>"en"}};
 Function("exports","require","fetch",js)(exports,id=>dependencies[id]??{},(url,init)=>{
  calls.push({url,...init});return new Promise(()=>{});
 });
 const request={token:1,mode:"hudhud",query:"blue whale photo",voiceContext:"Show me a blue whale photo."};
 exports.default({request,prepareVoice:prepare});
 prepare.current({...request,mode:"chat"});prepare.current({...request,voiceContext:undefined});
 assert.equal(calls.length,0);
 prepare.current({...request,token:0});prepare.current(request);prepare.current(request);
 assert.equal(calls.length,2);assert.ok(calls[0].signal.aborted);
 const cleanup=mount();
 assert.equal(calls.length,2);assert.equal(calls[1].url,"/api/discover/ask");
 assert.equal(JSON.parse(calls[1].body).message,request.voiceContext);
 cleanup();assert.ok(calls[1].signal.aborted);
 prepare.current({...request,token:2});prepare.current(null);assert.ok(calls[2].signal.aborted);
 prepare.current({...request,token:3});unmount();assert.ok(calls[3].signal.aborted);
});

test("local conversational replies wait for actual speech-end but avoid the ordinary long gate",t=>{
 t.mock.timers.enable({apis:["setTimeout"]});
 global.document={hidden:false};t.after(()=>{delete global.document});
 let at=0,fired=0;
 const clock=voiceTimings(()=>at),turn=acousticTurn(clock,()=>at);
 const advance=ms=>{at+=ms;t.mock.timers.tick(ms)};
 const phrases=["Who are you?","I wanna know about you","What can you do?","Can you hear me?","Are you listening?","Good morning","Got it","Thank you"];
 for(const [i,phrase] of phrases.entries()){
  assert.equal(shortLocalVoiceTurn(phrase),true,phrase);
  turn.start();turn.final(phrase,()=>{fired++;return true},true);
  advance(300);assert.equal(fired,i);
  turn.end();advance(HUDHUD_LOCAL_VOICE_SETTLE_MS-1);assert.equal(fired,i);
  advance(1);assert.equal(fired,i+1);
  clock.textReady();advance(20);clock.output("answer")?.();
 }
 assert.deepEqual(clock.stats().dispatch,{count:phrases.length,p50:180,p95:180});
 assert.deepEqual(clock.stats().text,{count:phrases.length,p50:180,p95:180});
 // Mock output is solely a measurement-contract test, not live audio latency.
 assert.deepEqual(clock.stats().answer,{count:phrases.length,p50:200,p95:200});
 for(const phrase of ["hey","HudHud","wait","right","yes","show me cats","what can you do about my account","who are you and","tell me about yourself and cats"])
  assert.equal(shortLocalVoiceTurn(phrase),false,phrase);
 turn.start();turn.end();advance(70);turn.final("Who are you?",()=>{fired++;return true},true);
 advance(109);assert.equal(fired,phrases.length);advance(1);assert.equal(fired,phrases.length+1);
 turn.start();turn.final("Can you hear me?",()=>{fired++;return true},true);turn.end();advance(100);turn.start();advance(300);assert.equal(fired,phrases.length+1);
 turn.start();turn.end();turn.final("Who are you?",()=>{fired++;return true},true);turn.update();advance(300);assert.equal(fired,phrases.length+1);
 assert.equal(HUDHUD_LOCAL_VOICE_FALLBACK_MS,1250);
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 assert.match(read("app/lib/use-hudhud-guest-voice-caption.ts"),/endpoint\.final\(full,\(\)=>recognizer\.current===rec&&commit\(\),true\)/);
 assert.match(read("app/search/SearchMemberHome.tsx"),/endpoint\.final\(localText,commit,true\)/);
 assert.match(read("app/search/SearchGuestHudHudHome.tsx"),/fastLocalAllowed:!composer\?\.active&&!paused&&!quranActive/);
 assert.match(read("app/search/SearchMemberHome.tsx"),/timing\.textReady\(\)/);
 assert.match(read("app/search/SearchGuestHudHudHome.tsx"),/dictation\.timing\.textReady\(\)/);
});
