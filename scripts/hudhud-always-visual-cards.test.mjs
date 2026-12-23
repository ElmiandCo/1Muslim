import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("every sourced HudHud scene uses genuine media or a compact text-only panel, never an empty image stage",()=>{
 const c=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 assert.match(c,/hasLoadedPicture\?"photo":pillarCard\?"topic":"none"/);
 assert.doesNotMatch(c,/className="hldTopicCanvas"/);
 assert.match(c,/src="\/assets\/hudhud-logo\.PNG"/);
 assert.match(c,/className="hldContextCard"/);
 assert.match(c,/className="hldText"/);
 assert.match(css,/\.hldBirdCanvas/);
 assert.match(css,/\.hldContextCard/);
 assert.match(css,/\.hldDeck\[data-expanded="true"\]/);
 assert.doesNotMatch(c,/className="hldMediaEmpty"/);
});

test("large image gallery only appears after explicit expansion",()=>{
 const c=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(c,/mediaExpanded&&mediaPhotos\.length>=2/);
 assert.match(c,/setMediaExpanded\(value=>!value\)/);
 assert.match(c,/aria-expanded=\{mediaExpanded\}/);
 assert.match(c,/mediaExpanded\?"↙ Back":"▦ Photos"/);
});

test("before sourced images arrive, initial cards and HudHud Companion have an attractive visual",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const page=read("app/hudhud/page.tsx");
 const css=read("app/search/search-hudhud-cards.css");
 assert.match(home,/shcBirdFallback/);
 assert.match(home,/src="\/assets\/hudhud-logo\.PNG"/);
 assert.match(page,/className="hudWelcomeBird"/);
 assert.match(css,/\.shcBirdFallback/);
});

test("browser topic images warm in parallel without sending full member speech",()=>{
 const hook=read("app/search/useHudHudTopicImages.ts");
 assert.match(hook,/const subjects=blockedMedia\|\|noWebPhotos\|\|skipWeb\?\[\]:/);
 assert.match(hook,/facets\.map\(item=>item\.query\)/);
 assert.match(hook,/const skipWeb=Boolean\(curated\.length\|\|/);
 assert.match(hook,/hasVerifiedImages&&!multipleBeats&&minimumImageTarget<=3/);
 assert.match(hook,/useHomeSourcedPhotos\(question\)/);
 assert.match(hook,/encodeURIComponent\(subject\)/);
 assert.doesNotMatch(hook,/encodeURIComponent\(question\)/);
});

test("search focus and incidental taps preserve dictated words, with long-pause sends",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const full=read("app/hudhud/page.tsx");
 const barge=read("app/lib/use-hudhud-barge-in.ts");
 assert.match(home,/onInterim:words=>/);
 assert.match(full,/onInterim:\(words\)=>\{setLiveTranscript\(words\)\}/);
 assert.doesNotMatch(full,/onInterim:\(words\)=>(?:setDraft\(words\)|\{setDraft\(words\))/);
 assert.match(full,/setLiveTranscript\(words\)/);
 assert.match(barge,/partialCallback\.current\?\.\(heard\)/);
 assert.match(home,/rec\.continuous=true/);
 assert.match(full,/rec\.continuous=true/);
 // Owner-approved adaptive pauses replace 1.15/1.65s fixed clause cutoff.
 assert.match(home,/hudHudAdaptiveSubmitPauseMs\(/);
 const guidance=read("app/lib/hudhud-natural-voice-guidance.ts");
 assert.match(guidance,/words>65\?3000:words>24\?2600:words>8\?2100:1800/);
 assert.match(home,/visualTurn\?Math\.max\(1200,plan\.silenceMs\)/);
 assert.match(home,/plan\.silenceMs\+\(allFinal\?0:500\)/);
 assert.doesNotMatch(home,/try\{rec\.stop\(\)\}catch\{\}/);
 assert.match(full,/hudHudWordCount\(normalized\)>=HUDHUD_MAX_INPUT_WORDS\?80:hasFinal\?1250:1800/);
 assert.doesNotMatch(home,/onPointerDown=\{event=>\{[\s\S]{0,280}stopRecognition\(\);setSearch\(""/);
 assert.doesNotMatch(full,/onFocus=\{\(\)=>\{setFocused\(true\);stopVoice\(true\)/);
});

test("HudHud speech fades at scene boundaries, no Safari output reload click",()=>{
 const player=read("app/lib/hudhud-ai-voice-player.ts");
 assert.match(player,/retiring\.gain\.linearRampToValueAtTime\(0,now\+\.028\)/);
 assert.match(player,/const output=ctx\.createGain\(\)/);
 assert.match(player,/source\.connect\(output\)/);
 assert.doesNotMatch(player,/audio\.load\(\)/);
});


test("authorized decoded artwork is not deferred to the final slide and image swipes never seek narration",()=>{
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 const swipe=layer.slice(layer.indexOf("const swipePhoto="),layer.indexOf("const go="));
 assert.ok(!layer.includes("visualIndex===scenes.length-1&&"));
 assert.ok(!layer.includes("AI-generated illustration · HudHud"));
 assert.ok(layer.includes("closingIllustration&&!privateConversation&&!explicitTextOnly"));
 assert.ok(layer.includes("!pinnedPhoto&&!browsing&&!mediaExpanded"));
 assert.ok(layer.includes("generatedArrival.scene===visualIndex"));
 assert.ok(layer.includes("old?.session===presentationKey&&old.src===generatedSrc?old:"));
 assert.ok(!swipe.includes("go(direction)"));
 assert.ok(!swipe.includes("onPause"));
 assert.ok(!swipe.includes("onSelectSlide"));
 assert.ok(layer.includes('["photo","generated","topic","none"].includes(mediaKind)'));
 assert.ok(home.includes("await artwork.decode();"));
 assert.ok(home.includes("if(!current())return;\n    setClosingIllustration"));
 assert.ok(home.includes('fetch("/api/hudhud/image-consent"'));
 assert.ok(home.includes("if(!consent.accepted||!current()||dispatchedArtwork.current===dispatchKey)return;"));
});


test("optional illustration dispatch and decoded display are bound to the live answer and account",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 assert.ok(home.includes("currentArtworkRequest.current=next;"));
 assert.ok(home.includes("artworkOrigin.current===origin&&artworkOwner.current===origin.owner&&currentArtworkRequest.current===origin.request&&requestSequence.current===origin.request.token"));
 assert.ok(home.includes('(request.mode==="hudhud"||request.mode==="search")'));
 assert.ok(home.includes("!access?.freeLimitReached&&!request.turn.photoReference"));
 assert.ok(home.includes("origin.request!==request||origin.line!==cardReply"));
 assert.ok(home.includes("dispatchedArtwork.current=dispatchKey;"));
 assert.ok(home.indexOf("dispatchedArtwork.current=dispatchKey;")<home.indexOf('fetch("/api/hudhud/image-generate"'));
 assert.ok(home.includes("await artwork.decode();\n    if(!current())return;"));
 assert.ok(home.includes("closingIllustration.origin.owner===member?.id&&closingIllustration.origin.request===request&&closingIllustration.origin.line===cardReply"));
});

test("still-image grid, inline photo previews and swipes do not operate the narration transport",()=>{
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const choose=layer.slice(layer.indexOf(" const chooseGridEntry="),layer.indexOf(" const quoteKey="));
 assert.match(choose,/entry.kind!=="image"\|\|!entry.src\|\|blockedPhotos.has\(entry.src\)/);
 assert.match(choose,/setPinnedPhoto\(full\?\{\.\.\.full,src:entry.src\}/);
 assert.doesNotMatch(choose,/onPause|onSelectSlide|onPlayFrom|setViewIndex|setVisualIndex|setBrowsing|setVideoPlaying/);
 assert.doesNotMatch(layer,/className="hldMovieGrid(?:Caption|Symbol)"/);
 const swipe=layer.slice(layer.indexOf(" const swipePhoto="),layer.indexOf(" const go="));
 assert.doesNotMatch(swipe,/setBrowsing\(/);
 const inline=layer.slice(layer.indexOf('data-next-slide-preview="true"'),layer.indexOf('className="hldInlineAuto"'));
 assert.doesNotMatch(inline,/onPause|onSelectSlide|onPlayFrom|setViewIndex|setVisualIndex|<small>/);
});
