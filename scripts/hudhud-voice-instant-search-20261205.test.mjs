import test from "node:test";
import "./hudhud-act-first.test.mjs";
import "./hudhud-42-continuity.test.mjs";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudVoiceLiveDraft,hudHudVoiceMergeRestart,hudHudVoiceSettledPlan}
 from "../app/lib/hudhud-voice-live-draft.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("iPhone recognition restart does not double an already spoken multiword tail",()=>{
 assert.equal(hudHudVoiceMergeRestart("Tell me about ancient Egypt","ancient Egypt and cats"),
  "Tell me about ancient Egypt and cats");
 assert.equal(hudHudVoiceMergeRestart("Where is the text screen","Where is the text screen"),
  "Where is the text screen");
 assert.equal(hudHudVoiceMergeRestart("All people all people","hello there"),
  "All people all people hello there"); // genuine same-session repeats preserved
});
test("visible Search follows the corrected CURRENT phrase, not a blank or invented topic",()=>{
 assert.match(hudHudVoiceLiveDraft("  where is  the text screen  "),/where is the text screen/);
 assert.ok(hudHudVoiceLiveDraft("x".repeat(2000)).length<=900);
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/lib/use-hudhud-guest-voice-caption.ts");
 const landing=read("app/search/SearchGuestLanding.tsx");
 assert.match(member,/const correctedPreview=hudHudVoiceLiveDraft\(smartInterim.context\|\|spoken\)/);
 assert.match(member,/setSearch\(correctedPreview\)/);
 assert.match(guest,/callbacks.current.onPreview\?\.\(hudHudVoiceLiveDraft\(full\)\)/);
 assert.match(landing,/<textarea ref=\{guestInput\}/);
 assert.match(landing,/smhGuestInputMeasure/);
 assert.match(member,/smhSearchSizeMirror/);
 assert.doesNotMatch(member,/node\.style\.height="auto"/);
});
test("stable natural request auto-submits after silence but fillers and unfinished speech don't",()=>{
 const ask=hudHudVoiceSettledPlan("Hello where's the text screen on my phone right now");
 assert.equal(ask.autoSubmit,true);
 assert.ok(ask.silenceMs>=1300);
 assert.equal(hudHudVoiceSettledPlan("I would like to know about the moon but").autoSubmit,false);
 assert.equal(hudHudVoiceSettledPlan("hello").kind,"chat");
 assert.equal(hudHudVoiceSettledPlan("hello").autoSubmit,true);
 assert.equal(hudHudVoiceSettledPlan("hello").topic,"");
 assert.equal(hudHudVoiceSettledPlan("hello and").autoSubmit,false);
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(member,/const plan=hudHudVoiceSettledPlan\(spoken\)/);
 assert.match(member,/const smart=hudHudVoiceSettledPlan\(raw\)/);
 assert.match(member,/const plan=hudHudVoiceSettledPlan\(snapshot\)/);
 assert.match(guest,/const smart=hudHudVoiceSettledPlan\(full\)/);
 assert.match(member,/dictationSilence.current=setTimeout/);
 assert.match(guest,/submit.current=setTimeout\(flush/);
});
test("actual interim words animate only while listening, then yield to HudHud text",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const canvas=read("app/search/HudHudUserIntentCanvas.tsx");
 const css=read("app/search/hudhud-user-intent-canvas.css");
 assert.match(card,/const liveUserSpeaking=commandCenter&&Boolean\(interimWords\)&&liveSpeechFresh;/);
 assert.match(card,/setTimeout\(\(\)=>setLiveSpeechFresh\(false\),4400\)/);
 assert.match(card,/const userOwnsSpeechStage=liveUserSpeaking\|\|/);
 assert.match(card,/userOwnsSpeechStage&&<div[\s\S]*?HudHudUserIntentCanvas\s+text=\{liveUserWordsText\}\s+active=\{liveUserSpeaking\|\|fadingUserWords\}/);
 assert.doesNotMatch(card,/HudHud finishing thought/);
 assert.match(canvas,/previousWords.current/);
 assert.doesNotMatch(canvas,/cloneNode/);
 assert.match(canvas,/node.animate\(/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(card,/silentHudHudText\?displayNarration/);
 assert.match(card,/!speakerOn\|\|\(!speaking&&!voicePending\)/);
});
test("green lower-right arrow expands actual white card, with touch drag and keyboard",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-messenger-home.css");
 assert.match(card,/setCommandHeight\(old=>old>=390\?COMMAND_HEIGHT_DEFAULT:resizeMax\(\)\)/);
 assert.match(card,/if\(!gesture.moved\)toggleCommandHeight\(\)/);
 assert.match(card,/aria-expanded=\{commandHeight>=390\}/);
 assert.match(card,/commandHeight>=390\?"↑":"↓"/);
 assert.match(css,/transition:height \.68s/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("mic Yes and speaker are independent; only a real listener starts capture",()=>{
 const guest=read("app/search/SearchGuestLanding.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 assert.match(guest,/Yes, enable microphone/);
 assert.match(guest,/Not now, continue without microphone/);
 assert.match(member,/startRecognition\(true\); \/\/ browser gesture stays synchronous/);
 assert.match(member,/speakerOn=\{voiceOn\} onSpeakerToggle=\{toggleVoice\}/);
 const hook=read("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(hook,/rec.interimResults=true/);
 assert.doesNotMatch(hook,/getUserMedia\(|MediaRecorder|localStorage|sessionStorage/);
});

test("Safari recoverable recognition errors preserve pending full utterance",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 assert.match(member,/const recoverable=event.error!=="not-allowed"/);
 assert.match(member,/if\(recoverable&&spoken.trim\(\)\)deferBrowserChunk\(\)/);
 assert.match(member,/if\(dictationSilence.current\)\{clearTimeout\(dictationSilence.current\);dictationSilence.current=null\}/);
 // The pending-voice timer is scheduled AFTER clearing an obsolete one.
 const body=member.slice(member.indexOf("rec.onerror=event=>"),member.indexOf("rec.onend=()=>"));
 assert.ok(body.indexOf("if(dictationSilence.current)")<body.indexOf("if(recoverable&&spoken.trim())"));
});

import "./hudhud-home-2030.test.mjs";

import {hudHudDirectConversation as directConversation} from "../app/lib/hudhud-voice-live-draft.mjs";
test("owner Live Conversation: settled opinions and roleplay use real answer-only Home lane",()=>{
 for(const raw of ["What do you think about cats?", "Hey HudHud, what do you think about the United States being the world power currently?", "What's your take on space exploration?", "Do you like cats?", "Let's roleplay", "Can we just chat?"]){
  assert.equal(directConversation(raw),true,raw);
  const p=hudHudVoiceSettledPlan(raw);assert.equal(p.kind,"chat",raw);assert.equal(p.autoSubmit,true,raw);assert.equal(p.topic,"",raw);assert.equal(p.silenceMs,700,raw);
 }
});
test("do not swallow explicit media, app actions or incomplete microphone turns",()=>{
 for(const raw of ["What do you think about", "What do you think about cats, but", "What do you think about cats, show me photos of cats", "Show me pictures of cats", "Give me a presentation about cats", "Open DeepWatch", "Let's play a game", "What do you think? Look up the latest results"]){assert.equal(directConversation(raw),false,raw)}
 assert.equal(hudHudVoiceSettledPlan("Show me photos of cats").kind,"search");
 assert.equal(hudHudVoiceSettledPlan("What do you think about").autoSubmit,false);
});
