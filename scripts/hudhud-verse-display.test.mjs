import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("featured HudHud verse keeps Arabic and translation in separate centered rows",()=>{
 const component=read("app/components/HudHudVerseCard.tsx");
 const css=read("app/components/hudhud-verse-presentation.css");
 assert.match(component,/className=\{featured\?"hudVerseAccessLabel":"hudMatchKind"\}/);
 assert.match(component,/<strong className="hudVerseArabic" lang="ar" dir="rtl">\{loaded\.arabic\}/);
 assert.match(component,/<p className="hudVerseEnglish" lang="en">/);
 assert.match(component,/hudVerseTranslationCredit/);
 assert.match(css,/\.hudVerseCard\.hudVerseHero>\.hudVerseAccessLabel/);
 assert.match(css,/clip:rect\(0,0,0,0\)!important/);
 assert.match(css,/\.hudVerseHero>\.hudVerseArabic\{[\s\S]*text-align:center!important/);
 assert.match(css,/\.hudVerseHero>\.hudVerseEnglish\{[\s\S]*text-align:center!important/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("verse references and translator attribution stay accessible, never synthesized",()=>{
 const component=read("app/components/HudHudVerseCard.tsx");
 assert.match(component,/THE QUR’AN · \{verseKey\}/);
 assert.match(component,/English translation: \{loaded\.translation\}/);
 assert.match(component,/\/api\/hudhud\/verse\?key=/);
 assert.match(component,/href=\{href\}/);
 assert.doesNotMatch(component,/innerHTML|dangerouslySetInnerHTML/);
});

test("new white Qur'an Card presents real verified Arabic and English in one existing slide",()=>{
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 const verse=read("app/components/HudHudVerseCard.tsx");
 assert.ok(stage.includes('className="hldQuranArt hudVersePresentation"'));
 assert.ok(stage.includes('verseData={verseData}'));
 assert.ok(stage.includes('href={"/quran-library?verse="+encodeURIComponent(verseData.key)}'));
 assert.ok(verse.includes("{loaded.arabic}"));
 assert.ok(verse.includes("loaded.english"));
 assert.ok(verse.includes("loaded.translation"));
 assert.ok(css.includes('background:#fff!important'));
 assert.ok(css.includes('border-radius:22px!important'));
 assert.ok(css.includes('clip:auto!important'));
 assert.ok(css.includes('.hudVerseCard.hudVerseHero>.hudVerseEnglish{'));
 assert.ok(css.includes('.hudVerseCard.hudVerseHero>.hudVerseTranslationCredit{'));
 assert.ok(css.includes('.hudVerseTranslationCredit{display:block!important}'));
 assert.ok(stage.includes('className="hldContextCard"'));
 assert.ok(stage.includes('className="hldText"'));
});
test("Qur'an Card frame transitions border, size and proportion in exactly 1000ms",()=>{
 const css=read("app/components/hudhud-layered-presentation.css");
 assert.ok(css.includes('transition:height 1000ms cubic-bezier'));
 assert.ok(css.includes('border-radius 1000ms cubic-bezier'));
 assert.ok(css.includes('border-color 1000ms ease'));
 assert.ok(css.includes('animation:hldWhiteQuranArrive 1000ms'));
 assert.ok(css.includes('data-quran-morph="true"'));
 assert.ok(read("app/components/HudHudLayeredPresentation.tsx").includes('data-quran-morph={quranMorph?"true":"false"}'));
 assert.ok(css.includes('@media(prefers-reduced-motion:reduce),(update:slow)'));
 assert.ok(css.includes('@media(forced-colors:active)'));
});
test("existing user-tap Arabic recitation now offers repeat without autoplay",()=>{
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 assert.ok(stage.includes("const toggleVerseRepeat=()=>{"));
 assert.ok(stage.includes("clip.loop=verseRepeating"));
 assert.ok(stage.includes("onClick={toggleVerseRepeat}"));
 assert.ok(stage.includes("aria-pressed={verseRepeating}"));
 assert.ok(stage.includes("setVerseRepeating(false)"));
 assert.ok(stage.includes("new Event(\"1muslim:audio-focus\")"));
 assert.ok(stage.includes("const clip=new Audio(url)"));
 assert.ok(css.includes('.hldVerseAudioControls>small:first-child{display:none}'));
 assert.ok(css.includes('.hldVerseRepeat:focus-visible'));
});
