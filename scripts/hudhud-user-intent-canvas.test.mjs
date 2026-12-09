import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 HUDHUD_WORD_HOLDS_MS,hudHudVoiceIntentPlan,hudHudVoiceApplySelectiveEdit,
 hudHudWordImportance,hudHudWordEmotion,hudHudKeywordFlightMs
} from "../app/lib/hudhud-user-intent-typography.mjs";
import {
 hudHudEditorialRows,hudHudEditorialTempo,hudHudEditorialFadeMs
} from "../app/lib/hudhud-editorial-speech-layout.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("living words retain selective keyword interpretation without changing submitted speech",()=>{
 assert.deepEqual(HUDHUD_WORD_HOLDS_MS,[500,1000,1500,2000,2500,3000,3500,4000]);
 const plan=hudHudVoiceIntentPlan("Please show photos of cats and compare their lifespan");
 assert.ok(plan.tokens.some(t=>t.promote&&t.holdMs>=5000));
 assert.ok(plan.tokens.every(t=>t.holdMs>=500&&t.holdMs<=5000));
 assert.ok(plan.tokens.some(t=>t.text==="cats"&&t.promote));
 assert.equal(hudHudWordImportance("and"),0);
 assert.equal(hudHudWordImportance("photos"),3);
 assert.equal(hudHudWordEmotion("love"),"love");
 assert.equal(hudHudWordEmotion("ANGRY!"),"angry");
});
test("voice design is monochrome in the actual white Command Center, no colored emotion bubbles",()=>{
 const css=read("app/search/hudhud-user-intent-canvas.css");
 assert.match(css,/\.shcEditorialWord\[data-tier="hero"\]/);
 assert.match(css,/\.shcEditorialWord\[data-tier="feature"\]/);
 assert.match(css,/\.shcEditorialWord\[data-tier="small"\]/);
 assert.match(css,/color:#111!important/);
 assert.doesNotMatch(css,/#b43d49|\.shcIntentFloatingWord/);
 assert.match(css,/\.shcIntentScreenReader/);
 assert.match(css,/\.shcSpeechHistoryEntry small\{display:none!important\}/);
});
test("explicit second-item correction preserves first and third requests",()=>{
 const phrase="First find cats. Second show dogs. Third compare lions and tigers. Never mind that second thing.";
 const plan=hudHudVoiceIntentPlan(phrase);
 assert.deepEqual(plan.canceled,["second"]);
 assert.equal(plan.groups.length,3);
 assert.deepEqual(plan.groups.map(g=>g.deleted),[false,true,false]);
 assert.equal(plan.tokens.some(t=>t.text.toLowerCase()==="dogs."),false);
 assert.equal(plan.tokens.some(t=>t.text.toLowerCase()==="lions"),true);
 const edited=hudHudVoiceApplySelectiveEdit(phrase);
 assert.match(edited,/cats/);assert.match(edited,/tigers/);
 assert.doesNotMatch(edited,/dogs/);assert.doesNotMatch(edited,/never mind/);
});
test("ordinary speech remains literal, even if the speaker says never mind",()=>{
 for(const words of ["Tell me about birds","Never mind the weather.","I loved watching the lions","I am angry about this"]){
  assert.equal(hudHudVoiceApplySelectiveEdit(words),words);
 }
});
test("long multi-item requests retain spoken order even across page transitions",()=>{
 const phrase=["First tell me about AI","Second explain history of computers",
  "Third describe space","Fourth compare lions and tigers",
  "Fifth explain ocean ecosystems","Sixth discuss architecture"].join(". ");
 const plan=hudHudVoiceIntentPlan(phrase);
 assert.equal(plan.groups.length,6);
 assert.ok(plan.tokens.length>20);
 const originalOrder=plan.tokens.map(t=>t.index);
 assert.deepEqual(originalOrder,[...originalOrder].sort((a,b)=>a-b));
 const rows=hudHudEditorialRows(plan.tokens,5);
 assert.ok(rows.page>0);
 assert.ok(rows.rows.length<=5);
});
test("rotating to three rows retains the end of the phrase in order",()=>{
 const plan=hudHudVoiceIntentPlan("and textile mills in Britain during the Industrial Revolution");
 const full=hudHudEditorialRows(plan.tokens,5).rows;
 assert.equal(full.length,4);
 const narrow=hudHudEditorialRows(plan.tokens,3).rows;
 assert.deepEqual(narrow,full.slice(-3));
 assert.equal(narrow.at(-1).words.at(-1).text,"Revolution");
});
test("example phrase builds top down as five organized magazine-like lines",()=>{
 const phrase="I really want everything to be smoother and smarter.";
 const plan=hudHudVoiceIntentPlan(phrase);
 const result=hudHudEditorialRows(plan.tokens,5);
 assert.equal(result.page,0);
 assert.deepEqual(result.rows.map(row=>row.words.map(w=>w.text).join(" ")),[
  "I really want","everything","to be","smoother","and smarter."
 ]);
 assert.equal(result.rows.flatMap(row=>row.words).map(w=>w.text).join(" "),phrase);
});
test("fast dictated words clear earlier page faster without using timers to delay recognition",()=>{
 assert.equal(hudHudEditorialTempo(5,500),"fast");
 assert.equal(hudHudEditorialTempo(2,750),"medium");
 assert.equal(hudHudEditorialTempo(1,1000),"slow");
 assert.equal(hudHudEditorialFadeMs("fast"),190);
 assert.equal(hudHudEditorialFadeMs("medium"),300);
 assert.equal(hudHudEditorialFadeMs("slow"),470);
 assert.equal(hudHudEditorialRows([],5).pageCount,0);
});
test("existing one-to-three second flight helper stays available for other voice visual contexts",()=>{
 assert.equal(hudHudKeywordFlightMs(0),1000);
 assert.ok(hudHudKeywordFlightMs(100)>hudHudKeywordFlightMs(0));
 assert.ok(hudHudKeywordFlightMs(400)<=3000);
 assert.equal(hudHudKeywordFlightMs(9999),3000);
});
test("editorial live speech uses one ordered surface, opacity-only fades, resize safety and reduced motion",()=>{
 const component=read("app/search/HudHudUserIntentCanvas.tsx");
 const css=read("app/search/hudhud-user-intent-canvas.css");
 assert.match(component,/hudHudEditorialRows\(plan\.tokens,rowsPerPage\)/);
 assert.match(component,/new ResizeObserver/);
 assert.match(component,/useCaptionRows\(/);
 assert.match(component,/node\.animate\(\[\{opacity:0\},\{opacity:1\}\]/);
 assert.match(component,/!quietMotion\(\)/);
 assert.doesNotMatch(component,/cloneNode|translate3d|ghost\.animate/);
 assert.match(component,/aria-hidden="true"/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.doesNotMatch(component,/const POSITIONS=|shcIntentFloatingWord|localStorage|sessionStorage|speechSynthesis/);
});
test("existing Home microphone, narration, search and history own this one text surface",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const canvas=read("app/search/HudHudUserIntentCanvas.tsx");
 const search=read("app/lib/hudhud-smart-speech.mjs");
 assert.match(home,/const firstCanvasTap=useRef\(true\)/);
 assert.match(home,/const togglePanelMicrophone=\(canvasTap=false\)=>/);
 assert.match(home,/data-intent-canvas=\{editorial&&commandCenter\?"true":"false"\}/);
 assert.match(home,/hudHudMessengerCaptionWords\(inlineVoiceText,9\)/);
 assert.match(home,/const liveUserWordsText=displayedUserWords\.map\(word=>word\.text\)\.join\(" "\);/);
 assert.match(home,/HudHudUserIntentCanvas\s+text=\{liveUserWordsText\}\s+active=\{liveUserSpeaking\|\|fadingUserWords\}/);
 assert.doesNotMatch(home,/HudHudUserIntentCanvas\s+text=\{(?:inlineVoiceText|retainedUserWords|speechEcho)\}/);
 assert.match(home,/shcSpeakerTurnStatus/);
 assert.doesNotMatch(home,/HudHud finishing thought/);
  assert.match(home,/currentSpeakerLabel=userOwnsSpeechStage\?"You":commandCenter\?"HudHud"/);
 assert.match(canvas,/hudHudVoiceIntentPlan\(text\)/);
 assert.match(search,/hudHudVoiceApplySelectiveEdit\(raw\)/);
});

test("on landing, the first interim user words own the exact editorial typography stage",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const canvas=read("app/search/hudhud-user-intent-canvas.css");
 assert.match(card,/const interimWords=liveTranscript\.trim\(\)/);
 assert.match(card,/const displayedUserWords=interimWords\?userWordTrail:liveTopWords/);
 assert.match(card,/const liveUserSpeaking=commandCenter&&Boolean\(interimWords\)&&liveSpeechFresh;/);
 assert.match(card,/setTimeout\(\(\)=>setLiveSpeechFresh\(false\),4400\)/);
 assert.match(card,/userOwnsSpeechStage&&<div className="shcInlineSpeech shcSpeakerUser shcUserTopSpeech"/);
 assert.match(card,/HudHudUserIntentCanvas\s+text=\{liveUserWordsText\}\s+active=\{liveUserSpeaking\|\|fadingUserWords\}/);
 assert.doesNotMatch(card,/active=\{Boolean\(interimWords\)\|\|speechEchoVisible\}/);
 assert.match(card,/data-active-speaker=\{userOwnsSpeechStage\?"user":"hudhud"\}/);
 assert.match(member,/liveTranscript=\{liveTranscript\} heardText=\{heardTurns\[0\]\?\.text\|\|""\}/);
 assert.match(guest,/liveTranscript=\{dictation\.caption\.visible\?dictation\.caption\.text:""\}/);
 assert.match(canvas,/\.shcEditorialWord\[data-tier="hero"\]/);
 assert.match(canvas,/\.shcEditorialWord\[data-tier="initial"\]/);
});
test("the whole chat including controls stays behind one small unopened swipe tab",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const shelf=read("app/search/HudHudSpeechShelf.tsx");
 const css=read("app/search/search-hudhud-speech-shelf.css");
 assert.match(shelf,/useState<HudHudShelfMode>\("hidden"\)/);
 assert.match(shelf,/setMode\(current.from==="hidden"\?"half"/);
 assert.match(shelf,/event.key==="Enter"\|\|event.key===" "/);
 assert.match(card,/dockedCommand&&editorial&&<HudHudSpeechShelf/);
 assert.match(card,/<HudHudMessengerComposer[\s\S]*?<\/HudHudSpeechShelf>/);
 assert.match(card,/editorial&&commandCenter&&!dockedCommand&&<HudHudMessengerComposer/);
 assert.match(css,/\.shcSpeechShelf\[data-mode="hidden"\] \.shcSpeechShelfGripLine/);
 assert.match(css,/\.shcSpeechShelf\[data-mode="hidden"\]>\.shcMessengerComposer\{[\s\S]*?display:none!important/);
 assert.match(css,/\.shcSpeechShelf\[data-mode="hidden"\]>\.shcSpeechHistory\{[\s\S]*?display:none!important/);
});
test("interim ASR never types message bubbles; only recognized completed speech reaches the archive",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const engine=read("app/lib/hudhud-home-conversation.ts");
 assert.match(engine,/if\(turn!==active\|\|!answer\.trim\(\)\)return false/);
 assert.match(engine,/speaker:"user",text:turn\.message/);
 assert.match(engine,/speaker:"hudhud",text:assistant\.content/);
 assert.doesNotMatch(engine,/interimWords|liveTranscript|rawTranscript|localStorage|sessionStorage/);
 assert.doesNotMatch(card,/setSpeechHistory|speaker:"user",text:interimWords/);
 assert.match(card,/const showInlineVoice=Boolean\(interimWords\)/);
});
