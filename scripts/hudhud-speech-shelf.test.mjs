import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudSpeechShelfNext,hudHudSpeechShelfHeight,hudHudSpeechShelfRelease} from "../app/lib/hudhud-speech-shelf.mjs";
import {hudHudConversationLines,hudHudConversationRole} from "../app/lib/hudhud-conversation-ribbon.mjs";
import {hudHudQuickReactionBeats,hudHudQuickReactionIndex} from "../app/lib/hudhud-quick-reaction.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("the history shelf has three stable detents with ordered up/down swipes",()=>{
 assert.equal(hudHudSpeechShelfNext("hidden",-100),"half");
 assert.equal(hudHudSpeechShelfNext("half",-100),"full");
 assert.equal(hudHudSpeechShelfNext("full",100),"half");
 assert.equal(hudHudSpeechShelfNext("half",100),"hidden");
 assert.equal(hudHudSpeechShelfNext("hidden",100),"hidden");
 assert.equal(hudHudSpeechShelfNext("full",-100),"full");
 assert.equal(hudHudSpeechShelfNext("half",35),"half");
 assert.equal(hudHudSpeechShelfNext("half",-35),"half");
});
test("the drag follows the finger while clamping within the original pane",()=>{
 assert.equal(hudHudSpeechShelfHeight(150,-120,450),270);
 assert.equal(hudHudSpeechShelfHeight(150,300,450),28);
 assert.equal(hudHudSpeechShelfHeight(150,-999,450),450);
});
test("history is a shelf only inside docked HudHud, not a duplicate history or new page",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const shelf=read("app/search/HudHudSpeechShelf.tsx");
 const css=read("app/search/search-hudhud-speech-shelf.css");
 assert.match(card,/commandCenter\?<div className="shcSpeechWindow"/);
 assert.match(card,/dockedCommand&&editorial&&<HudHudSpeechShelf/);
 assert.match(card,/historyRef=\{speechHistoryScroll\}/);
 assert.match(card,/<HudHudMessengerComposer[\s\S]*?<\/HudHudSpeechShelf>/);
 assert.match(card,/!\(dockedCommand&&editorial\)&&speechHistoryContent/);
 assert.match(card,/\.shcSpeechShelf,\.shcCommandResizeHandle/);
 assert.doesNotMatch(card,/\.shcSpeechShelf,\.shcMessengerComposer/);
 assert.match(shelf,/const \[mode,setMode\]=useState<HudHudShelfMode>\("hidden"\)/);
 assert.doesNotMatch(shelf,/onTouchStart=|onTouchEnd=/);
 assert.match(shelf,/onPointerDown=\{pointerDown\}/);
 assert.match(shelf,/onPointerMove=\{pointerMove\}/);
 assert.match(shelf,/setMode\(hudHudSpeechShelfRelease\(current\.from/);
 assert.match(shelf,/aria-valuetext/);
 assert.match(shelf,/useEffect\(\(\)=>\{/);
 assert.match(shelf,/historyRef\.current/);
 assert.match(shelf,/scroller\.scrollTop=scroller\.scrollHeight/);
 assert.match(shelf,/requestAnimationFrame/);
 assert.match(shelf,/scroller\.scrollTo\(\{top:scroller\.scrollHeight,behavior:"instant"\}\)/);
 assert.match(css,/\.shcSpeechWindow/);
 assert.match(css,/\.shcSpeechShelf\[data-mode="full"\]/);
 assert.match(css,/\.shcSpeechShelf\[data-mode="hidden"\]/);
 assert.match(css,/\.shcSpeechShelfGripLine/);
 assert.match(css,/\.shcSpeechShelf>\.shcSpeechHistory/);
 assert.match(css,/\.shcSpeechShelf:is\(\[data-mode="half"\],\[data-mode="full"\]\)>\.shcSpeechHistory/);
 assert.match(css,/overflow-y:auto!important;visibility:visible!important/);
 assert.doesNotMatch(css,/\.shcSpeechShelf:not\(\[data-mode="full"\]\)>\.shcSpeechHistory\{\s*overflow-y:hidden/);
 assert.match(css,/\.shcSpeechShelf \.shcSpeechHistoryEntry\{/);
 assert.match(css,/width:fit-content!important;min-width:0!important;max-width:96%!important/);
 assert.match(css,/\.shcSpeechShelf \.shcSpeechHistoryEntry p\{/);
 assert.doesNotMatch(css,/\.shcPhotoEntrance|\.shcTierChooser/);
});

test("premium history and reactions stay scoped to the existing Home shelf",()=>{
 const css=read("app/search/search-hudhud-speech-shelf.css");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(css,/PREMIUM CHAT HISTORY & EXPRESSIONS/);
 assert.match(css,/\.shcSpeechShelf \.shcSpeechHistoryEntry\[data-messenger-speaker="user"\]/);
 assert.match(css,/\.shcSpeechShelf \.shcSpeechHistoryEntry\[data-messenger-speaker="hudhud"\]/);
 assert.match(css,/\.shcSpeechShelf \.shcSpeechHistoryEntry small\{/);
 assert.match(css,/\.shcSpeechShelf \.shcSpeechHistoryEntry p\{/);
 assert.match(css,/\.shcMessengerReactionChoices button\{/);
 assert.match(css,/\.shcMessengerReactionChoices button:focus-visible\{/);
 assert.match(css,/@media\(max-width:390px\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/forced-colors:active/);
 // Existing transcript is still isolated from voice, photos, and membership.
 assert.match(css,/\.shcSpeechShelf>\.shcSpeechHistory/);
 assert.match(css,/overflow-y:auto!important/);
 assert.match(card,/data-speech-history-entry="true"/);
 assert.match(card,/<HudHudSpeechShelf/);
 assert.doesNotMatch(css,/\.shcPhotoEntrance|\.shcTierChooser/);
});
test("premium native emoji buttons still insert into a local unsent draft",()=>{
 const composer=read("app/search/HudHudMessengerComposer.tsx");
 for(const emoji of ["❤️","😂","👍","☝️"]){
  assert.ok(composer.includes('emoji:"'+emoji+'"'),emoji);
 }
 assert.match(composer,/\.map\(reaction=>/);
 assert.match(composer,/setDraft\(old=>\(old\+" "\+reaction\.emoji\)\.trim\(\)\)/);
 assert.match(composer,/input\.current\?\.focus\(\)/);
 assert.match(composer,/href="\/messages\?home=draft"/);
 assert.match(composer,/💬 <span>Messages<\/span>/);
 assert.match(composer,/onSendMessage\(value\)/);
 // Native reactions must remain insert-only, never auto-submit or network send.
 assert.doesNotMatch(composer,/onClick=\{\(\)=>onSendMessage\(reaction\.emoji\)/);
});

test("HudHud history distinguishes speakers by layout and neutral contrast in both themes",()=>{
 const css=read("app/search/search-hudhud-speech-shelf.css");
 assert.match(css,/\.shcVoiceFloat:has\(\.shcSpeechShelf:not\(\[data-mode=hidden\]\)\)\{\s*animation:none!important;transform:none!important/);
 assert.match(css,/\.shcSpeechShelf>\.shcSpeechHistory\{[^}]*scroll-snap-type:none!important/);
 assert.match(css,/--chat-paper:#fff;--chat-ink:#161616/);
 assert.match(css,/--chat-paper:#000;--chat-ink:#f5f5f5/);
 assert.match(css,/\.shcSpeechHistoryEntry p\{\s*font:400 /);
 assert.match(css,/\.shcSpeechHistoryEntry\[data-messenger-speaker="user"\]\{[^}]*background:var\(--chat-bubble\)/);
 assert.match(css,/\.shcSpeechHistoryEntry\[data-messenger-speaker="hudhud"\]\{[^}]*background:transparent/);
 assert.match(css,/\.shcSpeechHistoryEntry:focus :is\(small,\.shcSpeechPause\)/);
 assert.match(css,/\.shcRestoredCommandDock:has\(\.shcSpeechShelf:is\(\[data-mode=half\],\[data-mode=full\]/);
});
test("night Home keeps a black speech surface independent of the history drawer",()=>{
 const css=read("app/search/search-hudhud-speech-shelf.css");
 assert.match(css,/\.hhPanes\[data-night=true\]>\.shcRestoredCommandDock,\s*\.hhPanes\[data-night=true\] \.shcRestoredCommandDock \.shcVoiceFloat\{\s*background:var\(--chat-paper\)!important/);
 assert.match(css,/\[data-night=true\] \.shcRestoredCommandDock \.shcFreeLimitUpgrade\{\s*background:var\(--chat-paper\)!important;color:var\(--chat-ink\)/);
 assert.match(css,/\[data-night=true\] \.shcRestoredCommandDock \.shcEditorialWord\{[^}]*-webkit-text-fill-color:currentColor!important/);
 assert.match(read("app/search/hudhud-dual-home.css"),/\[data-night=true\]\[data-orb-mode=listening\]\{background:#000!important/);
 assert.match(read("app/search/hudhud-dual-media.css"),/\[data-idle-deck=true\]:not\(\[data-night=true\]\)>\.shcRestoredCommandDock\{background:white/);
});
test("message tools are opt-in, keyboard dismissible and preserve the existing draft",()=>{
 const composer=read("app/search/HudHudMessengerComposer.tsx");
 assert.match(composer,/\[toolsOpen,setToolsOpen\]=useState\(false\)/);
 assert.match(composer,/aria-expanded=\{toolsOpen\} aria-controls=\{toolsId\}/);
 assert.match(composer,/id=\{toolsId\} className="shcMessengerReactions" hidden=\{!toolsOpen\}/);
 assert.match(composer,/event.key==="Escape"[^}]*setToolsOpen\(false\);toggle.current\?\.focus\(\)/);
 assert.match(composer,/dir="auto" placeholder="Message HudHud"/);
 assert.match(composer,/onClick=\{onMicrophone\}/);
 assert.match(composer,/type="button" className="shcMessengerIcon" aria-label="Attach an image"/);
});

test("light keyboard reuses Home command routing and preserves the native input and speech shelf",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const keyboard=read("app/search/HudHudLightKeyboard.tsx");
 const css=read("app/search/hudhud-light-keyboard.css");
 assert.match(card,/<HudHudLightKeyboard idle=\{canCanvasMic/);
 assert.match(card,/<HudHudLightKeyboard[^\n]+onSend=\{text=>\(onMessengerSend\?\?onIdlePhotoQuery\)\?\.\(text\)\}/);
 assert.match(card,/<HudHudSpeechShelf/);
 assert.match(keyboard,/const \[writing,setWriting\]=useState\(emptyWritingDraft\)/);
 assert.match(keyboard,/const draft=writing\.text/);
 assert.match(keyboard,/onFocus=\{\(\)=>\{begin\(\);setNative\(true\)\}\}/);
 assert.match(keyboard,/onBlur=\{\(\)=>setNative\(false\)\}/);
 assert.match(keyboard,/inert=\{!visible\}/);
 assert.match(keyboard,/onSend\(draft\.trim\(\)\)/);
 assert.match(keyboard,/setDraft\(old=>\(old\+value\)\.slice\(0,LIMIT\)\)/);
 assert.match(keyboard,/Array\.from\(old\)\.slice\(0,-1\)\.join\(""\)/);
 assert.match(css,/hhLightScan 320ms ease-out 3/);
 assert.match(css,/hhLightBuild 960ms/);
 assert.match(css,/hhLightScan 240ms ease-in reverse/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/\.shcSpeechShelf:not\(\[data-mode=hidden\]\)/);
 assert.doesNotMatch(keyboard,/fetch\(|localStorage|sessionStorage/);
});

test("active listening and short lower panes take precedence over quick keys",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-light-keyboard.css");
 assert.match(card,/<HudHudLightKeyboard idle=\{canCanvasMic&&!listening&&!micTapNotice/);
 assert.match(css,/max-height:100%;box-sizing:border-box;overflow-y:auto/);
 assert.match(css,/container:hh-light \/ size/);
 assert.match(css,/@container hh-light \(max-height:190px\)/);
 assert.match(css,/@container hh-light \(max-height:131px\)\{\s*\.hhLightKeyboardDeck,\.hhLightSweep\{display:none\}/);
 assert.match(css,/@container hh-light \(max-width:300px\)/);
 assert.match(read("app/search/HudHudLightKeyboard.tsx"),/<form className="hhOpenChatBar hhLightChatBar"/);
});

test("keyboard v3 toggles only the lower visual mode and retains the unsent local draft across search",()=>{
 const keyboard=read("app/search/HudHudLightKeyboard.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-light-keyboard.css");
 assert.ok(keyboard.includes('mode==="keys"||(mode==="auto"&&(idle||compact&&!listening&&!preparing))'));
 assert.ok(keyboard.includes('setMode("voice")'));
 assert.ok(keyboard.includes('setShift(false);setSymbols(false);setEmoji(false)},[searchKey]'));
 assert.doesNotMatch(keyboard,/useEffect\(\(\)=>\{setDraft\(""\)/);
 assert.ok(card.includes('searchKey={question} listening={listening}'));
 assert.ok(css.includes('.shcRestoredCommandDock .hhLightKeyboard[data-visible=true])>.hvrRoot'));
 assert.ok(css.includes('hhLightBuildV2 960ms'));
 assert.doesNotMatch(keyboard,/getUserMedia|onMicrophone|stopListening/);
});

test("compact response uses existing voice state, local draft and explicit submission",()=>{
 const keyboard=read("app/search/HudHudLightKeyboard.tsx"),ribbon=read("app/search/HudHudConversationRibbon.tsx"),card=read("app/search/SearchHudHudCardStack.tsx"),css=read("app/search/hudhud-light-keyboard.css");
 assert.match(card,/compact=\{compactConversation\} response=\{compactResponse\}/);
 assert.match(card,/transcript=\{liveSpeechFresh\?liveTranscript:""\}/);
 assert.match(card,/const talkFromRibbon=\(\)=>\{/);
 assert.match(card,/togglePanelMicrophone\(true\)/);
 assert.match(keyboard,/voice\(\);onTalk\?\.\(\)/);
 assert.match(keyboard,/if\(voiceMode&&listening\)\{keys\(\);return\}/);
 assert.match(keyboard,/placeholder=""/);
 for(const label of ["Add a photo","Emoji keyboard","Return","Delete last character","Shift"])assert.ok(keyboard.includes(label));
 assert.match(keyboard,/URL\.revokeObjectURL\(url\)/);
 assert.match(keyboard,/if\(photo\)\{setNotice\(/);
 assert.doesNotMatch(keyboard+ribbon,/fetch\(|getUserMedia|SpeechRecognition|speechSynthesis|localStorage|sessionStorage/);
 assert.doesNotMatch(ribbon,/onExpand\(\)/);
 assert.match(ribbon,/data-fading=\{fading/);
 assert.match(ribbon,/hhConversationThinking" aria-hidden="true"/);
 assert.match(css,/hhConversationWordYield/);
 assert.match(css,/hhConversationThinkingPulse 3s/);
 assert.match(css,/hhLightKeyboard\[data-compact=true\]\[data-visible=false\]/);
 assert.match(css,/data-night=true\] \.hhConversationRibbon/);
});
test("decorative touch heartbeat is finite and never dispatches synthetic gestures",()=>{
 const ripples=read("app/search/SearchCinematicRipples.tsx"),css=read("app/search/hudhud-conversation-heartbeat.css");
 assert.match(ripples,/layer\.dataset\.heartbeat="true"/);
 assert.match(ripples,/delete layer\.dataset\.heartbeat/);
 assert.match(ripples,/clearTimeout\(pulseTimer\)/);
 assert.doesNotMatch(ripples,/dispatchEvent|\.click\(|getUserMedia|fetch\(/);
 assert.match(css,/hhQuietDoubleRipple 2400ms/);
 assert.match(css,/47%\{opacity:0/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("real transcript owns the ribbon until actual handoff; no guessed speech or submission",()=>{
 assert.equal(hudHudConversationRole({transcript:"hello",preparing:true,listening:true,response:"old"}),"user");
 assert.equal(hudHudConversationRole({preparing:true,response:"old"}),"thinking");
 assert.equal(hudHudConversationRole({response:"current",listening:true}),"answer");
 assert.equal(hudHudConversationRole({listening:true}),"listening");
 assert.equal(hudHudConversationRole({}),"idle");
 assert.deepEqual(hudHudConversationLines("one two three four five",2),["one two","three four","five"]);
 assert.deepEqual(hudHudConversationLines("  "),[]);
});

test("settled brief replies choose native reaction semantics, not search terms",()=>{
 const fixtures=[
  ["hi","Hello! What’s on your mind?","👋"],
  ["","Hello! What’s on your mind?","👋"],
  ["Can a lion swim?","Yes, lions can swim.","👍"],
  ["Is a lion the fastest cat?","No. A cheetah is faster.","👎"],
  ["Is that correct?","Correct!","✅"],
  ["Did I get that right?","Incorrect. Try again.","❌"],
  ["Thank you","You’re welcome.","🙏"],
  ["Is it certain?","Maybe.","🤔"],
  ["Bye","Take care.","👋"],
 ];
 for(const [q,a,emoji] of fixtures)assert.equal(hudHudQuickReactionBeats(q,a)[0]?.emoji,emoji,q);
 for(const [q,a] of [
  ["Show me a photo of a lion","Yes, here is a lion."],
  ["Tell me about Allah","Yes, of course."],
  ["Is suicide dangerous?","Yes."],
  ["Is it correct?","Yes and no."],
  ["","Yes."],
  ["","No."],
  ["Explain cars","Cars use engines and motors."],
  ["Is it correct?","Yes. "+ "A detailed explanation ".repeat(15)],
 ])assert.deepEqual(hudHudQuickReactionBeats(q,a),[],q);
 const beats=hudHudQuickReactionBeats("Did I get that right?","Yes. Correct!");
 assert.deepEqual(beats.map(b=>b.emoji),["👍","✅"]);
 assert.equal(hudHudQuickReactionIndex(beats,-1),0);
 assert.equal(hudHudQuickReactionIndex(beats,beats[1].at-1),0);
 assert.equal(hudHudQuickReactionIndex(beats,beats[1].at),1);
});
test("quick reactions mount in the existing upper canvas without a slide player or a new recorder",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx"),view=read("app/search/HudHudQuickReaction.tsx"),css=read("app/search/hudhud-quick-reaction.css");
 assert.ok(stack.includes("quickReaction?<HudHudQuickReaction"));
 assert.ok(stack.includes('line?.homeVisual!=="unavailable"&&!quickReaction'));
 assert.ok(stack.includes("const noWebPhotos=salahRequest||salahGuide||quickReaction||"));
 assert.ok(stack.includes("hasReply&&!quickReaction?"));
 assert.ok(stack.includes("onDismiss={()=>{onStopForReset?.();if(!speakerOn)togglePhotoSpeaker();togglePanelMicrophone(true)}}"));
 assert.ok(view.includes("hudHudQuickReactionIndex(beats,spokenChar)"));
 assert.doesNotMatch(view,/fetch\(|getUserMedia|SpeechRecognition|speechSynthesis|localStorage/);
 assert.ok(css.includes("hhQuickReactionFlight 3000ms"));
 assert.ok(css.includes("prefers-reduced-motion:reduce"));
});

test("P0 #2223: clean lower canvas retains native composer without floating voice controls",()=>{
 const keyboard=read("app/search/HudHudLightKeyboard.tsx"),ribbon=read("app/search/HudHudConversationRibbon.tsx"),css=read("app/search/hudhud-light-keyboard.css");
 assert.doesNotMatch(keyboard,/className="hhLightModeToggle"/);
 assert.doesNotMatch(ribbon,/className="hhConversationTalk"/);
 assert.doesNotMatch(keyboard,/inert=\{voiceMode\}/);
 assert.ok(keyboard.includes("const visible=available&&compact&&!native&&"));
 assert.ok(css.includes(".shcRestoredCommandDock .shcVoiceFloat .hhChatExpand{display:none!important}"));
 assert.ok(css.includes("inset:10px 10px auto"));
 assert.ok(css.includes("border:0;border-radius:0;background:transparent"));
 assert.ok(css.includes(".hhPanes[data-night=true]>.hhWelcomeDemo[data-stage=welcome]{background:#000!important"));
 assert.ok(css.includes(".hhPanes:not([data-night=true])>.hhWelcomeDemo[data-stage=welcome]{background:#fff!important"));
});


test("compact ribbon preserves the real microphone failure/help status without duplicating recognition",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx"),keyboard=read("app/search/HudHudLightKeyboard.tsx"),ribbon=read("app/search/HudHudConversationRibbon.tsx"),css=read("app/search/hudhud-light-keyboard.css");
 assert.ok(stack.includes('micNotice={micTapNotice&&!showInlineVoice&&!liveTranscript.trim()&&micTapNotice!=="Mic on"&&micTapNotice!=="Mic off"?micTapNotice:""}'));
 assert.ok(stack.includes('className="shcMicTypewriterNotice"'));
 assert.ok(keyboard.includes("micNotice={micNotice}"));
 assert.ok(ribbon.includes('className="hhConversationMicNotice" role="status" aria-live="polite" aria-atomic="true"'));
 assert.ok(ribbon.includes(">{micNotice}</div>"));
 assert.ok(ribbon.includes("if(micNotice)event.stopPropagation()"));
 assert.ok(ribbon.includes("if(micNotice&&scroll.current)scroll.current.scrollTop=0"));
 assert.ok(css.includes(".hhConversationMicNotice:not(:empty)"));
 assert.doesNotMatch(keyboard+ribbon,/getUserMedia|SpeechRecognition|speechSynthesis/);
 assert.doesNotMatch(keyboard,/inert=\{voiceMode\}/);
});

test("writing draft edits preserve the original text and never send it",async()=>{
 const {spawnSync}=await import("node:child_process");
 const url=new URL("../app/lib/hudhud-writing-draft.ts",import.meta.url).href;
 const program=`import assert from "node:assert/strict"; import {emptyWritingDraft,editWritingDraft,applyWritingSpeech} from "${url}"; let d=editWritingDraft(emptyWritingDraft,"My favorite color is"); d=applyWritingSpeech(d,"blue"); assert.equal(d.text,"My favorite color is blue"); d=applyWritingSpeech(d,"erase everything"); assert.equal(d.text,""); d=applyWritingSpeech(d,"bring it back"); assert.equal(d.text,"My favorite color is blue"); d=applyWritingSpeech(d,"just erase the word blue"); assert.equal(d.text,"My favorite color is"); d=applyWritingSpeech(d,"green"); assert.equal(d.text,"My favorite color is green");`;
 const result=spawnSync(process.execPath,["--experimental-strip-types","--input-type=module","-e",program],{encoding:"utf8"});
 assert.equal(result.status,0,result.stderr);
 const guest=read("app/lib/use-hudhud-guest-voice-caption.ts"),member=read("app/search/SearchMemberHome.tsx");
 assert.ok(guest.includes("if(routeWritingSpeech(heard,draftFinal))"));
 assert.ok(member.includes("if(routeWritingSpeech(heard,allFinal,composerOpenRef.current))"));
 const keys=read("app/search/HudHudLightKeyboard.tsx");
 assert.ok(keys.includes("applyWritingSpeech(old,text)"));
 assert.ok(keys.includes("className=\"hhKeyPop\""));
});

test("keyboard and composer follow actual pane size instead of a fixed width or height",()=>{
 const css=read("app/search/hudhud-light-keyboard.css");
 assert.match(css,/\.shcSpeechWindow:has\(>\.hhLightKeyboard\[data-compact=true\]\[data-visible=true\]\)/);
 assert.match(css,/container:hh-voice-pane \/ size/);
 assert.match(css,/--hh-keyboard-space:max\(0px,min\(55cqh,calc\(100cqh - 136px\),calc\(22cqh \+ 26cqw\)\)\)/);
 assert.match(css,/height:var\(--hh-keyboard-space\);width:auto;max-width:none/);
 assert.match(css,/width:100%;height:100%;max-width:none;max-height:none/);
 assert.match(css,/grid-template-rows:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(css,/bottom:calc\(var\(--hh-keyboard-space\) \+ var\(--hh-keyboard-bottom,44px\) \+ 6px\)/);
 assert.match(css,/@container hh-voice-pane \(max-height:244px\)/);
});


test("typed letters appear in the stationary lower-canvas draft, not only the input",async()=>{
 const {spawnSync}=await import("node:child_process");
 const url=new URL("../app/lib/hudhud-writing-draft.ts",import.meta.url).href;
 const program=`import assert from "node:assert/strict"; import {findTypedDraftInsertion} from "${url}"; for(const [before,after,expected] of [["","h",{"start":0,"glyph":"h"}],["ho","how",{"start":2,"glyph":"w"}],["h","hh",{"start":1,"glyph":"h"}],["cat","cart",{"start":2,"glyph":"r"}],["a","a😊",{"start":1,"glyph":"😊"}],["😊","😊j",{"start":2,"glyph":"j"}],["how","ho",null],["h","j",null],["","paste",null],["e","é",null],["how","how ",{"start":3,"glyph":" "}],["how","how",null]])assert.deepEqual(findTypedDraftInsertion(before,after),expected,[before,after].join(" → "));`;
 const result=spawnSync(process.execPath,["--experimental-strip-types","--input-type=module","-e",program],{encoding:"utf8"});
 assert.equal(result.status,0,result.stderr);
 const keyboard=read("app/search/HudHudLightKeyboard.tsx"),ribbon=read("app/search/HudHudConversationRibbon.tsx"),css=read("app/search/hudhud-light-keyboard.css");
 assert.ok(keyboard.includes("draft={draft} draftActive={drafting||native}"));
 assert.ok(ribbon.includes('className="hhConversationDraft" dir="auto">{draft}</p>'));
 assert.doesNotMatch(keyboard,/HudHudDraftGlyphPreview/);
 assert.ok(css.includes(".hhConversationRibbon[data-draft=true]"));
 assert.ok(css.includes("prefers-reduced-motion:reduce"));
});


test("ordinary typing never opts into new writing speech interception",()=>{
 const keys=read("app/search/HudHudLightKeyboard.tsx"),inline=read("app/search/HudHudCardComposer.tsx");
 assert.match(keys,/const begin=\(\)=>\{setDrafting\(true\);setMode\("keys"\)\}/);
 assert.match(keys,/if\(event\.defaultPrevented\|\|document\.hidden\|\|!draftingRef\.current/);
 assert.match(keys,/begin\(\);draftingRef\.current=Symbol\(\);setDictating\(true\)/);
 assert.match(keys,/const finishDraft=\(\)=>\{stopDraftDictation\(\);setDrafting\(false\)\}/);
 assert.match(inline,/if\(event\.defaultPrevented\|\|document\.hidden\|\|!dictationIntent\.current/);
 assert.match(inline,/dictationIntent\.current=Symbol\(\);setDictating\(true\);if\(!listening\)onMicrophone\(\)/);
 assert.match(inline,/aria-pressed=\{dictating\}/);
});


test("private dictation keeps its recognizer-scoped editor lease through late finals",async()=>{
 const {spawnSync}=await import("node:child_process");
 const url=new URL("../app/lib/hudhud-writing-draft.ts",import.meta.url).href;
 const program=`import assert from "node:assert/strict"; import {createWritingSpeechRouter,claimWritingSpeech} from "${url}"; let owner=null, accepted=[]; const dispatch=detail=>{const event={detail,preventDefault(){}}; const claimed=claimWritingSpeech(event,owner); if(claimed)accepted.push(claimed.text);}; const route=createWritingSpeechRouter(dispatch); assert.equal(route("ordinary",false),false); assert.equal(route("ordinary final",true),false); owner=Symbol(); assert.equal(route("private",false),true); owner=null; assert.equal(route("private final",true),true); assert.deepEqual(accepted,["private"]); assert.equal(route("new ordinary",true),false); owner=Symbol(); assert.equal(route("old editor",false),true); owner=Symbol(); assert.equal(route("old editor final",true),true); assert.deepEqual(accepted,["private","old editor"]); assert.equal(route("new editor final",true),true); assert.deepEqual(accepted,["private","old editor","new editor final"]); owner=null; const other=createWritingSpeechRouter(dispatch); assert.equal(other("new recognizer",true),false); owner=Symbol(); assert.equal(route("another partial",false),true); owner=null; assert.equal(route("another partial update",false),true); assert.equal(route("another final",true),true); assert.equal(route("ordinary again",false),false); assert.equal(claimWritingSpeech({detail:null,preventDefault(){}},Symbol()),null);`;
 const result=spawnSync(process.execPath,["--experimental-strip-types","--input-type=module","-e",program],{encoding:"utf8"});
 assert.equal(result.status,0,result.stderr);
 const guest=read("app/lib/use-hudhud-guest-voice-caption.ts"),member=read("app/search/SearchMemberHome.tsx"),barge=read("app/lib/use-hudhud-barge-in.ts"),keys=read("app/search/HudHudLightKeyboard.tsx"),inline=read("app/search/HudHudCardComposer.tsx");
 for(const source of [guest,member,barge])assert.match(source,/const routeWritingSpeech=createWritingSpeechRouter\(\)/);
 assert.ok(barge.indexOf("draftCallback.current&&routeWritingSpeech(raw,gotFinal,writingCanvasOpen.current?.()===true)")>=0);
 assert.ok(barge.indexOf("draftCallback.current&&routeWritingSpeech(raw,gotFinal,writingCanvasOpen.current?.()===true)")<barge.indexOf("camera.current?.(heard)"));
 assert.match(barge,/heard="";if\(rawTranscript\)rawTranscript.current=""/);
 assert.match(member,/onDraftCaptured:\(\)=>\{speechTranscribing.current=false;setLiveTranscript\(""\)\}/);
 assert.doesNotMatch(member,/routeWritingSpeech\(words,/);
 assert.match(keys,/available&&compact&&<button type="button" className="hhDraftMic"/);
 assert.match(keys,/claimWritingSpeech\(event,draftingRef.current\)/);
 assert.match(inline,/claimWritingSpeech\(event,dictationIntent.current\)/);
});


test("dictation claims native speech start even before the first result, and inline mic cannot disarm",async()=>{
 const {spawnSync}=await import("node:child_process");
 const url=new URL("../app/lib/hudhud-writing-draft.ts",import.meta.url).href;
 const program=`import assert from "node:assert/strict"; import {createWritingSpeechRouter,claimWritingSpeech} from "${url}"; let owner=null, accepted=[]; const dispatch=detail=>{const claimed=claimWritingSpeech({detail,preventDefault(){}},owner); if(claimed&&claimed.text)accepted.push(claimed.text);}; const route=createWritingSpeechRouter(dispatch); assert.equal(route.begin(),false); assert.equal(route.hasLease(),false); owner=Symbol(); assert.equal(route.begin(),true); assert.equal(route.hasLease(),true); owner=null; assert.equal(route("first result arrives after Stop",true),true); assert.deepEqual(accepted,[]); assert.equal(route.hasLease(),false); assert.equal(route("ordinary followup",true),false); assert.equal(route.begin(true),true); owner=Symbol(); assert.equal(route("discarded before opt in",true),true); assert.deepEqual(accepted,[]); assert.equal(route("explicit new dictation",true),true); assert.deepEqual(accepted,["explicit new dictation"]); owner=null; assert.equal(route("unclaimed inline partial",false,true),true); assert.equal(route("late final after canvas closes",true),true); assert.equal(route("ordinary again",true),false);`;
 const result=spawnSync(process.execPath,["--experimental-strip-types","--input-type=module","-e",program],{encoding:"utf8"});assert.equal(result.status,0,result.stderr);
 const guest=read("app/lib/use-hudhud-guest-voice-caption.ts"),member=read("app/search/SearchMemberHome.tsx"),barge=read("app/lib/use-hudhud-barge-in.ts");
 assert.match(guest,/rec\.onspeechstart=\(\)=>\{[\s\S]*?routeWritingSpeech\.begin\(\)/);
 assert.match(member,/rec\.onspeechstart=\(\)=>\{[\s\S]*?routeWritingSpeech\.begin\(composerOpenRef\.current\)/);
 assert.match(barge,/next\.onspeechstart=\(\)=>\{[\s\S]*?routeWritingSpeech\.begin\(writingCanvasOpen\.current\?\.\(\)===true\)/);
 assert.match(member,/if\(visualSpeech\.current&&!routeWritingSpeech\.hasLease\(\)\)/);
 assert.doesNotMatch(member,/setManualDraft\(old=>\[old\.trim\(\),(?:heard|words\.trim\(\))/);
 assert.match(member,/onClose:\(\)=>setComposerOpen\(false\),onMicrophone:ensureMicListening/);
 assert.match(member,/onClose=\{\(\)=>setComposerOpen\(false\)\} onMicrophone=\{ensureMicListening\}/);
 assert.match(member,/listening:listening\|\|bargeInActive/);
 assert.match(member,/listening=\{listening\|\|bargeInActive\}/);
 assert.match(member,/const ensureMicListening=\(\)=>\{\s*if\(listening\)return;\s*if\(bargeSession\.current\)return;/);
});


test("explicit Stop fences delayed first results even without speechstart or interim",async()=>{
 const {spawnSync}=await import("node:child_process");
 const url=new URL("../app/lib/hudhud-writing-draft.ts",import.meta.url).href;
 const program=`import assert from "node:assert/strict"; import {createWritingSpeechRouter,claimWritingSpeech,endWritingDictation} from "${url}"; let owner=null,accepted=[];const dispatch=detail=>{const claimed=claimWritingSpeech({detail,preventDefault(){}},owner);if(claimed&&claimed.text)accepted.push(claimed.text)};const route=createWritingSpeechRouter(dispatch);assert.equal(route("ordinary before dictation",true),false);owner=Symbol();endWritingDictation(owner);owner=null;assert.equal(route.hasLease(),true);assert.equal(route("private first partial after stop",false),true);assert.equal(route("private first final after stop",true),true);assert.deepEqual(accepted,[]);assert.equal(route.hasLease(),false);assert.equal(route("ordinary after fenced final",true),false);owner=Symbol();endWritingDictation(owner);owner=Symbol();assert.equal(route("old first final after new editor",true),true);assert.deepEqual(accepted,[]);assert.equal(route("new opted-in draft",true),true);assert.deepEqual(accepted,["new opted-in draft"]);owner=Symbol();assert.equal(route.begin(),true);endWritingDictation(owner);owner=null;assert.equal(route("old leased final",true),true);assert.equal(route("ordinary after old lease",true),false);owner=Symbol();endWritingDictation(owner);owner=null;const newRoute=createWritingSpeechRouter(dispatch);assert.equal(newRoute.hasLease(),false);assert.equal(newRoute("new recognizer ordinary",true),false);assert.equal(route.begin(),true);assert.equal(route("ambiguous next utterance",true),true);assert.equal(route("following ordinary utterance",true),false);endWritingDictation(null);assert.equal(route.hasLease(),false);assert.equal(route("no-op stop ordinary",true),false);`;
 const result=spawnSync(process.execPath,["--experimental-strip-types","--input-type=module","-e",program],{encoding:"utf8"});assert.equal(result.status,0,result.stderr);
 const keys=read("app/search/HudHudLightKeyboard.tsx"),inline=read("app/search/HudHudCardComposer.tsx");
 assert.ok(keys.includes("endWritingDictation(draftingRef.current);draftingRef.current=null"));
 assert.ok(inline.includes("endWritingDictation(dictationIntent.current);dictationIntent.current=null"));
 assert.ok(keys.includes('removeEventListener(WRITING_SPEECH_EVENT,receive);endWritingDictation(draftingRef.current)'));
 assert.ok(inline.includes('removeEventListener(WRITING_SPEECH_EVENT,capture);endWritingDictation(dictationIntent.current)'));
});

test("idle typography erases both complete halves together; actual activity hides the prompt",()=>{
 const ribbon=read("app/search/HudHudConversationRibbon.tsx"),css=read("app/search/hudhud-light-keyboard.css");
 assert.ok(ribbon.includes('<span>Tap to talk,</span>{" "}<span>or Type below.</span>'));
 assert.ok(ribbon.includes('!draftActive&&!draft&&!talkIntent&&!speaking&&!micNotice'));
 assert.ok(css.includes('hhEraseIdleHalf 280ms steps(14,end) both'));
 assert.doesNotMatch(ribbon,/hhConversationIdentity/);
});
test("idle preview selects a local visual preference and never starts audio recognition",()=>{
 const ribbon=read("app/search/HudHudConversationRibbon.tsx"),voice=read("app/components/HudHudVoiceRibbon.tsx"),stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.ok(ribbon.includes('if(idleAllowed)stepPreview(direction);else onNavigate?.(direction)'));
 assert.ok(ribbon.includes('saveVisualizer(preview);setPreview(null)'));
 assert.ok(voice.includes('visualizerTransform(style,i)'));
 assert.ok(stack.includes('onSelectSlide(next)'));
 assert.ok(stack.includes('className="hhVisualizerSaved"'));
 assert.doesNotMatch(ribbon,/getUserMedia|SpeechRecognition|speechSynthesis/);
});


test("handle-only history motion rejects taps and diagonals, fast downward throw closes",()=>{
 for(const mode of ["hidden","half","full"]){
  assert.equal(hudHudSpeechShelfRelease(mode,0,0,0),mode);
  assert.equal(hudHudSpeechShelfRelease(mode,80,-55,0),mode);
  assert.equal(hudHudSpeechShelfRelease(mode,2,-14,0),mode);
 }
 assert.equal(hudHudSpeechShelfRelease("hidden",3,-75,-.6),"half");
 assert.equal(hudHudSpeechShelfRelease("half",3,-75,-.6),"full");
 assert.equal(hudHudSpeechShelfRelease("full",3,80,.3),"half");
 assert.equal(hudHudSpeechShelfRelease("full",3,28,1.1),"hidden");
 assert.equal(hudHudSpeechShelfRelease("half",3,70,.3),"hidden");
 assert.equal(hudHudSpeechShelfRelease("hidden",0,100,2),"hidden");
 const view=read("app/search/HudHudSpeechShelf.tsx"),stack=read("app/search/SearchHudHudCardStack.tsx"),css=read("app/search/search-hudhud-speech-shelf.css");
 assert.match(view,/detail==="hidden"\)close\(\)/);
 assert.doesNotMatch(view,/restore-chat-split|onTouchStart=|onTouchEnd=/);
 assert.match(view,/onClick=\{close\}/);
 assert.match(css,/width:84px!important;left:calc\(50% - 42px\)!important/);
 assert.match(stack,/const expandConversation=\(\)=>\{\s*panes\.camera\.current\?\.setExplanationExpanded\(\)/);
});
test("desktop native input has no virtual keys, draft strip or empty-submit history opener",()=>{
 const keys=read("app/search/HudHudLightKeyboard.tsx"),css=read("app/search/hudhud-light-keyboard.css"),inline=read("app/search/hudhud-card-composer.css");
 assert.match(keys,/\(min-width:768px\) and \(hover:hover\) and \(pointer:fine\)/);
 assert.match(keys,/const visible=available&&compact&&!native&&!desktop/);
 assert.match(keys,/\{!desktop&&<div className="hhLightKeyboard"/);
 assert.match(keys,/drafting&&!desktop&&/);
 assert.match(keys,/if\(!draft\.trim\(\)\)return/);
 assert.doesNotMatch(keys,/onHistory\(/);
 assert.match(keys,/disabled=\{!!photo\|\|!draft\.trim\(\)\}/);
 assert.match(keys,/event\.key==="Enter"&&!event\.shiftKey/);
 assert.match(css,/background:transparent!important;border:0!important;box-shadow:none!important;outline:0!important/);
 assert.match(inline,/\.hhInlineDraftActions>button:not\(\.hhInlineComposeMic\)\{display:none!important\}/);
});
