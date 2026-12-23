import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 HOME_SEARCH_MIN_HEIGHT,HOME_SEARCH_MAX_HEIGHT,homeSearchComposerHeight,
 homeSearchLift,homeSearchEnterSubmits
} from "../app/search/home-search-composer.ts";
const get=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("Search expands upward only to double its original height",()=>{
 assert.equal(HOME_SEARCH_MIN_HEIGHT,40);
 assert.equal(HOME_SEARCH_MAX_HEIGHT,80);
 assert.equal(homeSearchComposerHeight(10),40);
 assert.equal(homeSearchComposerHeight(75),75);
 assert.equal(homeSearchComposerHeight(600),80);
 assert.equal(homeSearchLift(40),0);
 assert.equal(homeSearchLift(80),40);
 assert.equal(homeSearchLift(600),40);
});
test("desktop Enter submits; Shift+Enter or iPhone Return wraps",()=>{
 assert.equal(homeSearchEnterSubmits("Enter",false,false,true),true);
 for(const [key,shift,composing,desktop] of [
  ["Enter",true,false,true],["Enter",false,true,true],
  ["Enter",false,false,false],["Escape",false,false,true]
 ]){
  assert.equal(homeSearchEnterSubmits(key,shift,composing,desktop),false);
 }
});
test("real member Search textarea wraps with focus and form submission preserved",()=>{
 const home=get("app/search/SearchMemberHome.tsx"),css=get("app/search/search-home-autogrow.css");
 assert.match(home,/import "\.\/search-home-autogrow\.css"/);
 assert.match(home,/const userInput=useRef<HTMLTextAreaElement>\(null\)/);
 assert.match(home,/<textarea ref=\{userInput\}/);
 // The search pill is a launcher after the approved inline composer change.
 // The draft stays in exactly one editable textarea; never mirror interim speech.
 const card=get("app/search/HudHudCardComposer.tsx");
 assert.match(home,/value=\{composerOpen\?"":manualDraft\}/);
 assert.match(home,/onFocus=\{event=>\{setProfileSlideOpen\(false\);setFocused\(true\);clearHomeProfileMarker\(\);if\(historyDraftMode\)\{if\(historySuggestion\.current\)event\.currentTarget\.select\(\);return\}setComposerOpen\(true\)\}\} readOnly=\{!historyDraftMode\}/);
 assert.match(home,/inlineComposer=\{\{active:composerOpen,draft:manualDraft,speechText:liveTranscript,listening:listening\|\|bargeInActive,/);
 
 // Both real writing surfaces must reflect the existing normal OR barge recognizer.
 // Dictate enables listening idempotently; the dedicated off control still stops it.
 assert.match(home,/onClose:\(\)=>setComposerOpen\(false\),onMicrophone:ensureMicListening\}\}/);
 assert.match(home,/<HudHudCardComposer active=\{composerOpen\} draft=\{manualDraft\} speechText=\{liveTranscript\} listening=\{listening\|\|bargeInActive\}/);
 assert.match(home,/onClose=\{\(\)=>setComposerOpen\(false\)\} onMicrophone=\{ensureMicListening\}/);
 assert.match(home,/const ensureMicListening=\(\)=>\{\s*if\(listening\)return;\s*if\(bargeSession\.current\)return;/);
 assert.match(home,/onCommandCenterTap=\{ensureMicListening\} onMicOff=\{disarmMic\}/);
 assert.match(home,/onChange:next=>\{historySuggestion\.current=false;setManualDraft\(next\);setSearch\(next\)\}/);
 assert.match(home,/onSend:\(\)=>\{const message=manualDraft\.trim\(\);if\(message\)\{setComposerOpen\(false\);triggerSubmitPulse\(\);runQuestion\(message,"search"\)\}\}/);
 assert.match(card,/<form className="hhInlineComposer"[^>]*onSubmit=\{send\}/);
 assert.match(card,/<textarea ref=\{input\} rows=\{5\}/);
 assert.match(card,/value=\{draft\}/);
 // The local undo-aware handler must still forward the exact controlled value.
 assert.match(card,/onChange=\{event=>update\(event\.target\.value\)\}/);
 assert.match(card,/const update=\(value:string\)=>\{edits\.current=editWritingDraft\(edits\.current,value\);onChange\(value\)\}/);
 assert.match(card,/input\.current\?\.focus\(\{preventScroll:true\}\)/);
 assert.match(card,/if\(draft\.trim\(\)&&!disabled\)onSend\(\)/);
 assert.match(card,/disabled=\{!draft\.trim\(\)\|\|disabled\}/);
 assert.match(home,/const submitted=manualDraft\.trim\(\)\|\|pendingSearchReview\.current/);
 assert.doesNotMatch(home,/setManualDraft\((spoken|correctedPreview|raw)\)/);
 assert.match(home,/rows=\{1\}/);
 assert.match(home,/onChange=\{e=>\{landingVoiceInterrupted\.current=true;historySuggestion\.current=false;setManualDraft\(e\.target\.value\);setSearch\(e\.target\.value\)\}\}/);
 assert.match(home,/data-search-expanded=\{composerHeight>40\?"true":"false"\}/);
 assert.match(home,/homeSearchLift\(composerHeight\)/);
 assert.match(home,/\.form\?\.requestSubmit\(\)/);
 assert.match(home,/const submit=\(e:FormEvent<HTMLFormElement>\)=>\{/);
 assert.match(home,/triggerSubmitPulse\(\);runQuestion\(submitted,"search"\)/);
 assert.doesNotMatch(home,/<input ref=\{userInput\}/);
 assert.match(css,/max-height:80px/);
 assert.match(css,/\.smhWelcome\[data-search-expanded="true"\]> :first-child/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});

test("a restored topic cannot replace an in-flight draft or close the active composer",()=>{
 const home=get("app/search/SearchMemberHome.tsx");
 const restore=home.slice(home.indexOf(" const openHistory=async"),home.indexOf(" const runQuestion="));
 assert.doesNotMatch(restore,/setComposerOpen\(false\)/);
 assert.match(home,/const setManualDraft=\(value:string\)=>\{manualDraftRef\.current=value;setManualDraftState\(value\)\}/);
 assert.match(home,/const setComposerOpen=\(value:boolean\)=>\{composerOpenRef\.current=value;setComposerOpenState\(value\)\}/);
 assert.match(home,/onChange=\{next=>\{historySuggestion\.current=false;setManualDraft\(next\);setSearch\(next\)\}\}/);
 const block=restore.match(/  if\(!composerOpenRef\.current&&\(!manualDraftRef\.current\.trim\(\)\|\|historySuggestion\.current\)\)\{[\s\S]*?\n  \}/)?.[0];
 assert.ok(block);
 const apply=new Function("composerOpenRef","manualDraftRef","historySuggestion","topic","setHistoryDraftMode","setManualDraft","setSearch",block);
 for(const open of [false,true])for(const draft of ["","user draft","   "])for(const suggestion of [false,true])for(const topic of ["Saved topic",""]){
  const changes=[];
  const historySuggestion={current:suggestion};
  apply({current:open},{current:draft},historySuggestion,topic,value=>changes.push(["mode",value]),value=>changes.push(["draft",value]),value=>changes.push(["search",value]));
  const mayPrefill=!open&&(!draft.trim()||suggestion);
  assert.deepEqual(changes,mayPrefill?[["mode",true],["draft",topic],["search",topic]]:[]);
  assert.equal(historySuggestion.current,mayPrefill?Boolean(topic):suggestion);
 }
});
test("foreground thinking belongs below the living query, with background research retained",()=>{
 const query=get("app/search/HudHudLivingQuery.tsx"),ribbon=get("app/search/HudHudConversationRibbon.tsx");
 const css=get("app/search/hudhud-living.css"),meter=get("app/components/hudhud-voice-ribbon.css");
 const parallel=get("app/search/HudHudParallelResearch.tsx");
 assert.ok(query.indexOf("<WordChange key={from+")<query.indexOf('className="hhLivingQueryThinking"'));
 assert.match(query,/className="hhLivingQueryThinking" aria-hidden="true">Thinking…/);
 assert.match(ribbon,/role==="thinking"\?"hhConversationThinkingCopy":undefined/);
 assert.doesNotMatch(ribbon,/🤔/);
 assert.match(css,/:has\(>\.hhLivingQuery\)[^\n]*\.hhConversationThinkingCopy\{display:none\}/);
 assert.match(css,/\.hhLivingQueryContent\{display:grid;justify-items:center/);
 assert.match(css,/\.hhParallelResearch\{margin-top:25px\}/);
 assert.match(parallel,/Working on your request…/);
 assert.match(meter,/left:15%;right:15%;/);
 assert.match(meter,/bottom:calc\(var\(--hh-ribbon-bottom\) \+ var\(--hh-ribbon-lift,0px\)\)/);
 const pane=get("app/search/hudhud-dual-home.css");
 assert.match(pane,/--hh-ribbon-lift:clamp\(12px,3svh,24px\)/);
 assert.match(pane,/--hh-caption-space:calc\(var\(--hh-ribbon-bottom\) \+ var\(--hh-ribbon-lift\) \+ var\(--hh-ribbon-height\)\)/);
 assert.match(meter,/pointer-events:none/);
});
