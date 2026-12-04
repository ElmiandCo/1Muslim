import {buildHudHudSceneVisuals,safeHudHudSceneImage} from "../app/lib/hudhud-scene-visual.ts";
// Run the full new voice, reward and relationship contracts in existing CI.
import "./hudhud-natural-voice-demo-checkout.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HUDHUD_MAX_INPUT_WORDS,HUDHUD_MAX_INPUT_CHARS,HUDHUD_ACK_DELAY_MS,hudHudWordCount,limitHudHudInput,chooseHudHudThinkingAck,hudHudComposerHeight} from "../app/lib/hudhud-conversation-flow.ts";

test("200 words accepted; 201st clipped for typed and recognized speech",()=>{
 const text=Array.from({length:200},(_,i)=>"word"+i).join(" ");
 assert.equal(hudHudWordCount(text),200);
 assert.equal(limitHudHudInput(text),text);
 assert.equal(hudHudWordCount(limitHudHudInput(text+" overflow tail")),200);
 assert.equal(limitHudHudInput("  سلام   عليكم  "), "  سلام   عليكم  ");
});
test("hard character limit and Unicode whitespace remain bounded",()=>{
 assert.equal(HUDHUD_MAX_INPUT_WORDS,200);
 assert.equal(HUDHUD_MAX_INPUT_CHARS,1600);
 assert.ok(limitHudHudInput("a".repeat(2100)).length<=HUDHUD_MAX_INPUT_CHARS);
 assert.equal(hudHudWordCount("السلام\nعليكم\twarahmatullah"),3);
});
test("thinking acknowledgments rotate and 'Bismillah' only comes in religious context",()=>{
 assert.ok(HUDHUD_ACK_DELAY_MS>=650);
 const casual=Array.from({length:4},(_,i)=>chooseHudHudThinkingAck("What's on the screen?",i));
 assert.equal(new Set(casual).size,4);
 assert.ok(casual.every(x=>!x.includes("Bismillah")));
 assert.equal(chooseHudHudThinkingAck("What does the Quran say?",0),"Bismillah.");
 assert.notEqual(chooseHudHudThinkingAck("What does the Qur'an say?",1),"Bismillah.");
});
test("interface is bounded, responsive and voice ack is canceled before narration",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 assert.match(page,/limitHudHudInput/);
 assert.match(page,/chooseHudHudThinkingAck/);
 assert.match(page,/clearThinkingAck\(\)/);
 assert.match(page,/HUDHUD_ACK_DELAY_MS/);
 assert.match(page,/<textarea ref=\{input\}/);
 assert.match(page,/aria-label="Ask HudHud"/);
 assert.match(page,/hudHudWordCount\(draft\)/);
 assert.match(page,/onKeyDown=/);
 const css=readFileSync(new URL("../app/hudhud/hudhud.css",import.meta.url),"utf8");
 assert.match(css,/\.hudInputPill textarea/);
 assert.match(css,/@media\s*\(prefers-reduced-motion:reduce\)/);
});

test("native keyboard lifts only the floating composer; the slide stage remains fixed",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud.css",import.meta.url),"utf8");
 assert.match(page,/const visual=window\.visualViewport/);
 assert.match(page,/setViewport\(\{height:layoutHeight,keyboardLift:editing&&occluded>=110\?occluded:0\}\)/);
 assert.match(page,/--hudKeyboardLift/);
 assert.doesNotMatch(page,/height:visual\.height,top:visual\.offsetTop/);
 assert.match(css,/\.hudPage \.hudComposerArea\{\s*position:absolute/);
 assert.match(css,/bottom:var\(--hudKeyboardLift,0px\)/);
 assert.match(css,/\.hudPage \.hudMain\{padding-bottom/);
 assert.match(page,/document\.addEventListener\("focusin",focusChange\)/);
 assert.match(page,/document\.addEventListener\("focusout",focusChange\)/);
 assert.match(page,/orientationchange/);
});
test("typed, pasted and dictated drafts grow smoothly to viewport-safe height",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud.css",import.meta.url),"utf8");
 assert.equal(hudHudComposerHeight(25,700),44,"short question is a single line");
 assert.equal(hudHudComposerHeight(110,700),110,"two to four wrapped lines grow naturally");
 assert.equal(hudHudComposerHeight(220,700),220,"longer draft shows more lines");
 assert.equal(hudHudComposerHeight(999,700),320,"bound tall composer");
 assert.equal(hudHudComposerHeight(999,360),216,"iPhone keyboard reduces safe available height");
 assert.equal(hudHudComposerHeight(999,0),320,"invalid viewport uses safe fallback");
 assert.match(page,/node\.style\.height="auto"/);
 assert.match(page,/hudHudComposerHeight\(contentHeight,/);
 assert.match(page,/window\.visualViewport\?\.height\|\|window\.innerHeight/);
 assert.match(page,/node\.style\.overflowY=contentHeight>height\?"auto":"hidden"/);
 assert.match(page,/setComposerExpanded\(height>62\)/);
 assert.match(page,/node\.selectionStart===node\.value\.length/);
 assert.match(page,/setDraft\(hudHudVoiceSearchQuery\(normalized\)\)/);
 assert.match(page,/setLiveTranscript\(transcript\.trim\(\)\)/);
 assert.match(page,/className=\{"hudInputPill"\+\(composerExpanded/);
 assert.match(css,/\.hudPage \.hudInputPill textarea\{/);
 assert.match(css,/max-height:320px/);
 assert.match(css,/transition:height \.2s cubic-bezier/);
 assert.match(css,/backdrop-filter:blur\(20px\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/forced-colors:active/);
 assert.match(page,/className="hudComposerContextSr"/);
 assert.match(page,/window\.matchMedia\("\(hover: hover\) and \(pointer: fine\)"\)/,
  "touch keyboard Enter should type a newline, while desktop Enter sends");
});

test("photo remains the source-backed hero with compact but accessible narration controls",()=>{
 const stage=readFileSync(new URL("../app/hudhud/HudHudFocusStage.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud-storyboard.css",import.meta.url),"utf8");
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 assert.match(stage,/scene\.kind!=="gallery"&&scene\.kind!=="image"/);
 assert.match(stage,/aria-label="Stop HudHud narration"/);
 assert.doesNotMatch(stage,/>Stop narration<\/button>/);
 assert.match(css,/\.hudStoryHeroDescription\{/);
 assert.match(css,/\.hudStoryControls button\{/);
 assert.match(page,/aria-label="Hear HudHud's reply"/);
 assert.match(page,/parseHudHudLocalAction\(message\)/);
 assert.match(page,/HUDHUD_VOICE_INPUT_EVENT/);
 assert.match(stage,/Image source: \{image\.source\}/);
});

test("HudHud layered presentation persists while typing and overlays real photos with readable text",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud.css",import.meta.url),"utf8");
 assert.match(page,/function HudHudWelcome\(\)/);
 assert.match(page,/<h1>HudHud<\/h1>/);
 assert.match(page,/>YOUR INTELLIGENT ASSISTANT<\/p>/);
 assert.match(page,/className="hudWelcomeBird"/);
 assert.match(page,/src="\/assets\/hudhud-logo\.PNG"/);
 assert.match(css,/\.hudPage \.hudWelcomeBird/);
 assert.match(page,/<h1>HudHud<\/h1>/);
 assert.match(page,/<HudHudPresentationAtmosphere\/>/);
 assert.match(page,/<HudHudWelcome\/>/);
 assert.doesNotMatch(page,/!lines\.some\(line=>line\.role==="assistant"\)&&!busy&&!focused&&!draft\.trim\(\)/);
 assert.match(page,/HUDHUD_PARTICLE_POINTS/);
 assert.match(page,/className="hudPresentationParticles"/);
 assert.match(css,/\.hudPage \.hudPresentationAtmosphere/);
 assert.match(css,/\.hudPage \.hudPresentationParticles>i/);
 assert.match(css,/\.hudPage \.hudPresentationOrbit/);
 assert.match(css,/\.hudPage \.hudPresentationWaveFar/);
 assert.match(css,/\.hudPage \.hudMain:has\(\.hudFocusCard:not\(\.hudFocusIdle\)/);
 assert.match(css,/\.hudPage \.hudFocusContent \.hudStorySceneimage \.hudStoryHero>img/);
 assert.match(css,/object-fit:contain/);
 assert.match(css,/\.hudPage \.hudFocusContent \.hudStorySceneimage \.hudStoryHeroDescription strong/);
 assert.match(css,/\.hudPage \.hudFocusContent \.hudStorySceneimage \.hudStoryHeroDescription small/);
 assert.match(page,/className="hudMicAccessHint" role="status"/);
 assert.match(page,/className="hudMicAccessGlyph"/);
 assert.match(page,/className="hudMicAccessCopy"/);
 assert.match(page,/Microphone access is off\. You can still type\./);
 assert.match(page,/onClick=\{\(\)=>void requestMicrophonePermission\(\)\}/);
 assert.match(page,/microphone\|speech recognition\|voice recognition/i);
 assert.match(css,/\.hudPage \.hudMicAccessHint\{/);
 assert.match(css,/\.hudPage \.hudMicAccessHint \.hudMicAccessCopy/);
 assert.match(css,/\.hudPage \.hudMicAccessHint button\{/);
 assert.match(css,/\.hudPage\.hudKeyboardOpen \.hudMicAccessHint/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/@media\(forced-colors:active\)/);
 assert.doesNotMatch(page,/Microphone access is blocked\. Allow it in your browser settings, or type instead\./);
});

test("full HudHud response floats on a readable card over a separate photo like welcome",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 const stage=readFileSync(new URL("../app/hudhud/HudHudFocusStage.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud-focus.css",import.meta.url),"utf8");
 assert.match(page,/<HudHudFocusStage lines=\{lines\} welcomeStyleCards/);
 assert.match(stage,/welcomeStyleCards\?:boolean/);
 assert.match(stage,/className="hudDeckPhotoCard"/);
 assert.match(stage,/hudWelcomeDeckLayout/);
 assert.match(stage,/hudCardMediaScene/);
 assert.match(stage,/buildHudHudSceneVisuals\(scenes\)/);
 assert.match(stage,/key=\{answerKey\+"\:"\+selectedSlide\+"\:"\+displayPhoto\.src\}/);
 assert.match(stage,/scenePhotoCache/);
 assert.match(stage,/slideVisuals\.filter/);
 assert.match(css,/\.hudPage \.hudWelcomeDeckLayout \.hudDeckPhotoCard\{/);
 assert.match(css,/\.hudPage \.hudWelcomeDeckLayout \.hudCardStack>\.hudFocusContent\{/);
 assert.match(css,/background:rgba\(255,255,255,\.985\)!important/);
 assert.match(css,/\.hudCardMediaScene>\.hudDeckPhotoCard/);
 assert.match(css,/\.hudStoryArticleScroll\{/);
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(css,/@media\(forced-colors:active\)/);
});

test("each narrated section gets a new topical image, never one image for the whole story",()=>{
 const text=[
  "The hoopoe bird brought news to Prophet Sulayman.",
  "The people of Sheba worshipped the sun.",
  "A letter was sent to the queen.",
  "They considered the message and guidance.",
  "The Qur'an records the exchange."
 ].join(" ");
 const lines=[
  {kind:"passage",narration:"The hoopoe bird brought news to Prophet Sulayman.",fullText:text,range:{start:0,end:58}},
  {kind:"passage",narration:"The people of Sheba worshipped the sun.",fullText:text,range:{start:59,end:99}},
  {kind:"passage",narration:"A letter was sent to the queen.",fullText:text,range:{start:100,end:131}},
  {kind:"passage",narration:"They considered the message and guidance.",fullText:text,range:{start:132,end:174}},
  {kind:"verse",narration:"The Qur'an records the exchange."}
 ];
 const visuals=buildHudHudSceneVisuals(lines);
 assert.equal(visuals.length,lines.length);
 assert.deepEqual(visuals.map(v=>v.topic),["birds","sun","message","message","revelation"]);
 for(let i=1;i<visuals.length;i++)
  if(visuals[i].photo&&visuals[i-1].photo)
   assert.notEqual(visuals[i].photo.imageUrl,visuals[i-1].photo.imageUrl,"adjacent known photos need different imagery");
 assert.ok(visuals.every(v=>!v.photo||v.photo.imageUrl.startsWith("https://")));
 assert.ok(visuals[0].photo?.title.toLowerCase().includes("hoopoe"));
 assert.ok(visuals[1].photo?.title.toLowerCase().includes("sunrise"));
 assert.ok(visuals.every(v=>v.illustrative===true));
 assert.ok(visuals.every(v=>!v.query.includes("Sulayman")));
});
test("related external photos must be HTTPS with relevant source titles",()=>{
 const item={title:"Hoopoe bird in the wild",thumbnailUrl:"https://example.org/bird.jpg",
  pageUrl:"https://example.org/bird-info",source:"example.org"};
 assert.equal(safeHudHudSceneImage(item,"hoopoe bird wildlife photo")?.title,item.title);
 assert.equal(safeHudHudSceneImage({...item,title:"unrelated automobile"},"hoopoe bird wildlife photo"),null);
 assert.equal(safeHudHudSceneImage({...item,pageUrl:"http://invalid.example.org"},"hoopoe bird wildlife photo"),null);
});

test("money slides get finance-specific images, not lakes, selfies or generic crowds",()=>{
 const complete=[
  "Money today is digital and held in bank accounts.",
  "The value of money comes from trust: people believe it can be exchanged for goods and services.",
  "Central banks like the Federal Reserve control interest rates.",
  "This ensures authenticity and prevents fraud."
 ].join(" ");
 const scenes=[
  {kind:"passage",narration:"Money today is digital and held in bank accounts.",fullText:complete,range:{start:0,end:50}},
  {kind:"passage",narration:"The value of money comes from trust: people believe it can be exchanged for goods and services.",fullText:complete,range:{start:51,end:147}},
  {kind:"passage",narration:"Central banks like the Federal Reserve control interest rates.",fullText:complete,range:{start:148,end:214}},
  {kind:"passage",narration:"This ensures authenticity and prevents fraud.",fullText:complete,range:{start:215,end:260}}
 ];
 const visuals=buildHudHudSceneVisuals(scenes);
 assert.deepEqual(visuals.map(x=>x.topic),["finance_digital","finance_value","finance_banking","finance_banking"]);
 assert.ok(visuals.every(v=>v.photo?.topic==="Finance"||v.photo?.topic==="Banking"||v.photo?.topic==="Digital finance"));
 assert.ok(visuals.every(v=>/money|bank|finance|policy|economics|value/i.test(v.caption)));
 assert.ok(visuals.every(v=>v.photo?.imageUrl.includes("images.unsplash.com/photo-")));
 for(let i=1;i<visuals.length;i++)
  assert.notEqual(visuals[i].photo?.imageUrl,visuals[i-1].photo?.imageUrl);
});
test("weak trust and people keywords never cause random lifestyle images",()=>{
 const scenes=[
  {kind:"passage",narration:"People trust one another.",fullText:"People trust one another.",range:{start:0,end:25}},
  {kind:"passage",narration:"It is a complicated issue.",fullText:"It is a complicated issue.",range:{start:26,end:52}}
 ];
 assert.deepEqual(buildHudHudSceneVisuals(scenes).map(s=>s.photo),[null,null]);
});
test("reject mismatched premium stock/Getty results even when they mention money",()=>{
 const query="cash banknotes money currency finance economy";
 const sample={
  title:"A happy community gathering",source:"gettyimages.com",pageUrl:"https://gettyimages.com/111",
  thumbnailUrl:"https://gettyimages.com/111.jpg"
 };
 assert.equal(safeHudHudSceneImage(sample,query),null);
 assert.equal(safeHudHudSceneImage({...sample,title:"Money and finance",source:"Unsplash",pageUrl:"https://unsplash.com/photos/cash",thumbnailUrl:"https://images.unsplash.com/photo-finance"},query)?.title,"Money and finance");
 assert.equal(safeHudHudSceneImage({...sample,title:"Smiling friends taking a selfie",source:"Unsplash",pageUrl:"https://unsplash.com/photos/friends",thumbnailUrl:"https://images.unsplash.com/photo-friends"},query),null);
});
test("the HudHud picture stage does not overlap a missing image card or cancel photo prefetch on slide change",()=>{
 const stage=readFileSync(new URL("../app/hudhud/HudHudFocusStage.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud-focus.css",import.meta.url),"utf8");
 assert.match(stage,/hudNoVisualCard/);
 assert.match(stage,/sceneVisual\?\.photo\?\.imageUrl/);
 assert.match(stage,/slideVisuals\.filter/);
 assert.match(stage,/\.slice\(0,4\)/);
 assert.match(stage,/answerKey,welcomeStyleCards/);
 assert.match(css,/\.hudCardStack\.hudNoVisualCard>\.hudFocusContent/);
});


test("a cat discussion always gets photographs of cats, not deer or generic historical places",()=>{
 const story=[
  "Cats are wonderful creatures and have a special place in Islamic tradition.",
  "In Islam cats are considered clean animals.",
  "One well-known story is about Prophet Muhammad and his cat Muezza.",
  "It is said that he showed gentleness to his cat.",
  "However the exact details are not authenticated."
 ].join(" ");
 const parts=[
  "Cats are wonderful creatures and have a special place in Islamic tradition.",
  "In Islam cats are considered clean animals.",
  "One well-known story is about Prophet Muhammad and his cat Muezza.",
  "It is said that he showed gentleness to his cat.",
  "However the exact details are not authenticated."
 ];
 const scenes=parts.map((narration)=>({
  kind:"passage",fullText:story,narration,range:{start:story.indexOf(narration),end:story.indexOf(narration)+narration.length}
 }));
 const visuals=buildHudHudSceneVisuals(scenes);
 assert.deepEqual(visuals.map(x=>x.topic),["cats","cats","cats","cats","cats"]);
 assert.ok(visuals.every(v=>v.photo?.topic==="Cats"));
 assert.ok(visuals.every(v=>v.photo?.title.toLowerCase().includes("cat")));
 assert.ok(visuals.every(v=>v.query.includes("cat")));
 for(let i=1;i<visuals.length;i++)assert.notEqual(visuals[i].photo?.imageUrl,visuals[i-1].photo?.imageUrl);
});
test("cat query only accepts feline photos; deer, moose and generic wildlife are not cats",()=>{
 const query="domestic cat pet feline kitten photography";
 const base={source:"Example",pageUrl:"https://example.org/cat-photo",thumbnailUrl:"https://example.org/cat.jpg"};
 assert.equal(safeHudHudSceneImage({...base,title:"Deer with large antlers in wildlife park"},query),null);
 assert.equal(safeHudHudSceneImage({...base,title:"Moose and elk animals"},query),null);
 assert.equal(safeHudHudSceneImage({...base,title:"Wild animals in autumn"},query),null);
 assert.equal(safeHudHudSceneImage({...base,title:"Cat and moose together"},query),null);
 assert.equal(safeHudHudSceneImage({...base,title:"A sleeping orange tabby cat"},query)?.title,"A sleeping orange tabby cat");
});
test("a dog discussion stays dogs and does not reuse an unrelated cat photo",()=>{
 const story="Dogs are loyal animals. A dog can be trained.";
 const slides=[{kind:"passage",fullText:story,narration:"Dogs are loyal animals.",range:{start:0,end:23}},
  {kind:"passage",fullText:story,narration:"A dog can be trained.",range:{start:24,end:45}}];
 const visuals=buildHudHudSceneVisuals(slides);
 assert.deepEqual(visuals.map(x=>x.topic),["dogs","dogs"]);
 assert.ok(visuals.every(v=>v.photo?.topic==="Animals"));
 assert.equal(safeHudHudSceneImage({source:"Example",pageUrl:"https://example.org/cat",thumbnailUrl:"https://example.org/cat.jpg",title:"Cute cat portrait"},
  "domestic dog puppy pet canine photography"),null);
});
test("a failed image source does not show a broken icon over HudHud's text",()=>{
 const stage=readFileSync(new URL("../app/hudhud/HudHudFocusStage.tsx",import.meta.url),"utf8");
 assert.match(stage,/failedScenePhotos/);
 assert.match(stage,/setFailedScenePhotos\(old=>new Set\(old\)\.add\(displayPhoto\.src\)\)/);
 assert.match(stage,/fallbackUrl&&!failedScenePhotos\.has\(fallbackUrl\)/);
 assert.match(stage,/welcomeStyleCards&&displayPhoto&&/);
});
