import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudSpeechShelfNext,hudHudSpeechShelfHeight} from "../app/lib/hudhud-speech-shelf.mjs";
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
 assert.match(shelf,/onTouchStart=\{touchStart\}/);
 assert.match(shelf,/onTouchEnd=\{touchEnd\}/);
 assert.match(shelf,/onPointerMove=\{pointerMove\}/);
 assert.match(shelf,/first\.from==="full"&&deltaY>0&&first\.scrollTop>4/);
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
 assert.match(keyboard,/const \[draft,setDraft\]=useState\(""\)/);
 assert.match(keyboard,/onFocus=\{\(\)=>setNative\(true\)\}/);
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

test("keyboard v2 toggles only the lower visual mode and resets the local draft on search",()=>{
 const keyboard=read("app/search/HudHudLightKeyboard.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-light-keyboard.css");
 assert.ok(keyboard.includes('mode==="keys"||(mode==="auto"&&idle)'));
 assert.ok(keyboard.includes('setMode("voice")'));
 assert.ok(keyboard.includes('setDraft("");setShift(false);setSymbols(false);setMode("auto")},[searchKey]'));
 assert.ok(card.includes('searchKey={question} listening={listening}'));
 assert.ok(css.includes('.shcRestoredCommandDock .hhLightKeyboard[data-visible=true])>.hvrRoot'));
 assert.ok(css.includes('hhLightBuildV2 960ms'));
 assert.doesNotMatch(keyboard,/getUserMedia|onMicrophone|stopListening/);
});
