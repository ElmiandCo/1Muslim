import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const page=read("app/quran-library/page.tsx"),css=read("app/quran-library/quran-magazine.css"),launcher=read("app/components/HudHudChatLauncher.tsx");
test("Quran reader scroll progress is bottom-docked with unchanged hide timing",()=>{
 assert.match(css,/\.qm-progress-chapter\.qm-scroll-progress\{position:fixed;top:auto;bottom:calc\(10px \+ env\(safe-area-inset-bottom,0px\)\)/);
 assert.match(page,/setTimeout\(\(\)=>setShowScrollProgress\(false\),1000\)/);
 assert.match(css,/transition:opacity 500ms ease,visibility 0s linear 500ms/);
 assert.match(page,/6,236 verses visited/);
});
test("Verse lift starts after 100 ms and retains reduced-motion support",()=>{
 assert.match(page,/settle\.current=setTimeout\(\(\)=>\{setFloating\(true\)\},100\)/);
 assert.match(page,/setTimeout\(\(\)=>setFloating\(true\),100\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/\.qm-verse\.is-floating\{[^}]*drop-shadow/);
});
test("Per-verse audio and copy and independent persisted bookmark actions",()=>{
 assert.match(page,/onClick=\{\(\)=>playVerse\(v\)\}/);
 assert.match(page,/https:\/\/everyayah\.com\/data\/Alafasy_128kbps\//);
 assert.match(page,/onEnded=\{continueRecitation\}/);
 assert.match(page,/audio\.pause\(\)/);
 assert.match(page,/stopPlayback\(\);setSelected\(null\)/);
 assert.match(page,/navigator\.clipboard\.writeText\(text\)/);
 assert.match(page,/document\.execCommand\("copy"\)/);
 assert.match(page,/1muslim:quran-bookmarks:/);
 assert.match(page,/localStorage\.setItem\(bookmarkKey,JSON\.stringify\(next\)\)/);
 assert.match(page,/bookmarks\.includes\(v\.verse_key\)\?"★":"☆"/);
 assert.match(page,/aria-pressed=\{bookmarkScope===bookmarkKey&&bookmarks\.includes\(v\.verse_key\)\}/);
 assert.match(page,/onAuthStateChange\(\(_event,session\)=>setBookmarkIdentity/);
});
test("Quran app hides the legacy launcher without affecting intelligent Search Home",()=>{
 const wrapper=launcher.slice(launcher.indexOf("const LEGACY_ORB_HIDDEN_ROUTES"),launcher.indexOf("function LegacyHudHudChatLauncher"));
 assert.match(wrapper,/"\/quran-library"/);
 assert.match(wrapper,/"\/quran-studio"/);
 assert.match(wrapper,/"\/elm-tent\/quran"/);
 assert.match(wrapper,/return <ProfileActivityTracker\/>/);
 assert.doesNotMatch(wrapper.split("as const")[0],/"\/search"/);
});

test("Recording studio opening stops reader audio and cancels automatic continuation",()=>{
 assert.match(page,/window\.addEventListener\("1muslim:quran-recitation-studio",stopPlayback\)/);
 assert.match(page,/window\.removeEventListener\("1muslim:quran-recitation-studio",stopPlayback\)/);
 assert.match(page,/audioAttempt\.current\+\+;audioKey\.current=null;const audio=audioRef\.current;if\(audio\)\{audio\.pause\(\);audio\.removeAttribute\("src"\);audio\.load\(\)\}/);
});
test("Continue reading derives only from the current identity's saved bookmarks",()=>{
 assert.match(page,/const lastVerse=bookmarkKey&&bookmarkScope===bookmarkKey\?bookmarks\[bookmarks\.length-1\]\|\|"":""/);
 assert.doesNotMatch(page,/1muslim:quran-magazine-last/);
});


import {alignQuranWords,splitQuranWords,quranWordAudioUrl} from "../app/quran-library/quran-word-data.mjs";
test("Original Qur'an words and whitespace round-trip; standalone stop marks are not study words",()=>{
 const original="بِسْمِ  ٱللَّهِ ۚ الرَّحْمَٰنِ";
 const parts=splitQuranWords(original);
 assert.equal(parts.map(p=>p.text).join(""),original);
 assert.deepEqual(parts.filter(p=>p.index!==null).map(p=>p.index),[0,1,2]);
 const rows=["بِسْمِ","ٱللَّهِ","الرَّحْمَٰنِ"].map((text_uthmani,i)=>({text_uthmani,position:i+1,char_type_name:"word"}));
 assert.deepEqual(alignQuranWords(original,[...rows,{char_type_name:"end"}]),rows);
 assert.equal(alignQuranWords(original,[rows[1],rows[0],rows[2]]),null);
 assert.equal(alignQuranWords(original,rows.slice(0,2)),null);
 assert.equal(alignQuranWords(original,[...rows.slice(0,2),{...rows[2],text_uthmani:"رَبّ"}]),null);
});
test("Only source-provided Quran CDN word audio is accepted",()=>{
 assert.equal(quranWordAudioUrl("wbw/001_001_001.mp3"),"https://audio.qurancdn.com/wbw/001_001_001.mp3");
 assert.equal(quranWordAudioUrl("https://evil.invalid/wbw/001_001_001.mp3"),null);
 assert.equal(quranWordAudioUrl("https://audio.qurancdn.com/wbw/001_001_001.mp3?x=1"),null);
 assert.equal(quranWordAudioUrl(undefined),null);
});
test("Arabic/English reader size toggle persists independent values; verse study retains source and recording",()=>{
 assert.match(page,/setSizeLanguage\(v=>v==="ar"\?"en":"ar"\)/);
 assert.match(page,/1muslim:quran-english-text-zoom/);
 assert.match(page,/--qm-english-scale/);
 assert.match(page,/--qm-arabic-scale/);
 assert.match(page,/textZoom\.startPinch/);
 assert.match(page,/<QuranWordStudy verseKey=\{v\.verse_key\} text=\{v\.arabic\}/);
 assert.match(page,/tafsirs\/en-tafisr-ibn-kathir/);
 assert.match(page,/Open chapter recording studio/);
 assert.match(css,/Amiri Quran/);
 assert.match(css,/var\(--qm-english-scale,1\)/);
 assert.match(read("app/quran-library/QuranWordStudy.tsx"),/alignQuranWords\(text,payload\.verse\.words\)/);
});
