import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("live HudHud defaults to membership-style photo + frosted description + separate narration",()=>{
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 assert.match(stage,/className="hldMedia"/);
 assert.match(stage,/className="hldContextCard"/);
 assert.match(stage,/className="hldText"/);
 assert.match(stage,/photo\?"SOURCE IMAGE · "/);
 assert.match(stage,/contextText=verseData\?\(scene\?\.kind==="verse"\?"":plain\(verseData\.english\)\):photo\?"":/);
 assert.match(css,/\.hldDeck:not\(\[data-media="verse"\]\) \.hldContextCard/);
 assert.match(css,/backdrop-filter:blur\(19px\)/);
 assert.match(css,/\.hldDeck:not\(\[data-media="verse"\]\) \.hldText/);
 assert.match(stage,/data-resting=/);
});

test("verified Arabic and English share a scrollable white Qur’an card; narration stays below",()=>{
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 assert.match(stage,/className="hldQuranArt hudVersePresentation"/);
 assert.match(stage,/className="hldVerseAudioControls"/);
 assert.match(stage,/scene\?\.kind==="verse"\?"ENGLISH TRANSLATION":verseData\?"HUDHUD EXPLAINS"/);
 assert.match(stage,/mediaKind==="photo"&&mediaPhotos\.length>1/);
 assert.match(stage,/data-expanded=\{mediaExpanded&&mediaKind==="photo"/);
 assert.match(stage,/href=\{"\/quran-library\?verse="\+encodeURIComponent\(verseData\.key\)\}/);
 assert.match(css,/\.hldDeck\[data-media="verse"\] \.hldQuranArt\{[\s\S]*?overflow:auto/);
 assert.match(css,/\.hldDeck\[data-media="verse"\] \.hldQuranArt \.hudVerseEnglish,[\s\S]*?\.hudVerseTranslationCredit\{display:block!important\}/);
 assert.match(css,/\.hldDeck\[data-media="verse"\] \.hldText/);
 assert.match(css,/\.shcStack\.shcLayeredActive:has\(>\.hldDeck\[data-media="verse"\]\)/);
});

test("a tap plays real Arabic through existing Quran Reader manifest and safe reciter fallback",()=>{
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const player=read("app/components/PersistentQuranStudio.tsx");
 assert.match(stage,/fetch\("\/api\/quran-audio\?"/);
 assert.match(stage,/ar\.alafasy/);
 assert.match(player,/fetch\("\/api\/quran-audio\?reciter="/);
 assert.match(stage,/cdn\.islamic\.network\/quran\/audio\/128\/ar\.alafasy/);
 assert.match(stage,/new Audio\(url\)/);
 assert.match(stage,/if\(storyboard\?\.playing&&!playbackPaused\)onPause\?\.\(\)/);
 assert.match(stage,/new Event\("1muslim:audio-focus"\)/);
 assert.match(stage,/aria-label=\{verseReciting\?"Stop Arabic Qur'an recitation"/);
 assert.match(stage,/if\(verseAudio\.current\)stopVerseRecitation\(\)/);
 assert.match(stage,/controller\.abort\(\);verseAudio\.current\?\.pause\(\)/);
});
