import "./hudhud-dual-home.test.mjs";
import "./hudhud-pane-browser.test.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {chooseHudHudAmbientVisual} from "../app/lib/hudhud-presenter-plan.ts";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {hudHudImageSubject,hudHudImageTopics}=hudHudMediaTestModules().subject;

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const card=read("app/search/SearchHudHudCardStack.tsx");
const style=read("app/search/search-hudhud-cards.css");
const member=read("app/search/SearchMemberHome.tsx");
const guest=read("app/search/page.tsx");

test("guest and member Home both get floating cards immediately under existing search",()=>{
 assert.match(guest,/import SearchHudHudCardStack from "\.\/SearchHudHudCardStack";/);
 assert.match(guest,/homeMode&&<div className="dsHomeIntro">\s*<FridayOwnershipCelebration\/>/);
 assert.match(guest,/<SearchGuestHudHudHome question=\{guestQuestion\.text\}/);
 assert.match(guest,/<SearchHudHudCardStack introText=/);
 assert.match(guest,/import "\.\/search-hudhud-cards\.css";/);
 assert.match(member,/import SearchHudHudCardStack from "\.\/SearchHudHudCardStack";/);
 assert.match(member,/<div className="smhResponseSpace" data-has-request=/);
 const mounted=member.match(/<SearchHudHudCardStack line=\{cardReply\}[^\n]*/)?.[0];
 assert.ok(mounted);
 assert.match(mounted,/privateConversation=\{request\?\.mode==="chat"\}/);
 assert.match(mounted,/dragStorageKey=\{member\?\.id\?"member:"\+member\.id:"member-loading"\}/);
 // The public visual subject is forwarded only for the matching owner,
 // request generation and actual reply, never an earlier private chat.
 const subject=mounted.match(/conversationVisualSubject=\{([^}]+)\}/)?.[1];
 assert.ok(subject);
 const evaluateSubject=Function("request","member","conversationVisual","cardReply","return ("+subject+");");
 const reply={content:"answer"},request={mode:"chat",token:4},owner={id:"owner-a"};
 const visual={current:{line:reply,session:"member-owner-a-4",subject:"public topic"}};
 assert.equal(evaluateSubject(request,owner,visual,reply),"public topic");
 assert.equal(evaluateSubject({...request,token:5},owner,visual,reply),"");
 assert.equal(evaluateSubject({...request,mode:"hudhud"},owner,visual,reply),"");
 assert.equal(evaluateSubject(request,{id:"owner-b"},visual,reply),"");
 assert.equal(evaluateSubject(request,null,visual,reply),"");
 assert.equal(evaluateSubject(request,owner,visual,{...reply}),"");
 assert.equal(evaluateSubject(request,owner,{current:null},reply),"");
 assert.match(member,/welcomeText=\{welcomeText\} welcomeChars=\{welcomeChars\} welcomeActive=\{welcomeActive\}/);
 const illustration=mounted.match(/closingIllustration=\{([^}]+)\}/)?.[1];
 assert.ok(illustration);
 const evaluateIllustration=Function("closingIllustration","member","request","cardReply","return ("+illustration+");");
 const generated={src:"fixture",origin:{owner:owner.id,request,line:reply}};
 assert.equal(evaluateIllustration(generated,owner,request,reply),generated);
 assert.equal(evaluateIllustration(generated,{id:"owner-b"},request,reply),null);
 assert.equal(evaluateIllustration(generated,null,request,reply),null);
 assert.equal(evaluateIllustration(generated,owner,{...request},reply),null);
 assert.equal(evaluateIllustration(generated,owner,request,{...reply}),null);
 assert.equal(evaluateIllustration(null,owner,request,reply),null);
 assert.match(mounted,/storyboard=\{homeStoryboard\} completedPresentation=\{completedPresentation\} speaking=\{speaking\}/);
 assert.ok(member.indexOf("<SearchHudHudCardStack line=")<member.indexOf("<ProfileImmersiveStage request="));
 assert.match(member,/setCardReply\(line\)/);
 assert.match(member,/setCardReply\(null\)/);
 assert.match(member,/<ProfileImmersiveStage request=\{request\}/);
});
test("the cards quote actual HudHud reply and scene text, never create a fake narration",()=>{
 assert.match(card,/line\?\.content\?\.trim\(\)/);
 assert.match(card,/scene\?\.narration\?\.trim\(\)/);
 assert.match(card,/buildHudHudStoryboard\(line\)/);
 assert.match(card,/sourceImages=useMemo/);
 assert.match(card,/scenePhotos=useMemo/);
 assert.match(card,/safeGalleryUrl\(currentPhoto\?\.imageUrl\)\|\|safeGalleryUrl\(currentPhoto\?\.thumbnailUrl\)/);
 assert.match(card,/chooseHudHudAmbientVisual\(hasReply\?\(line\?\.content\|\|narration\):plan\.atmosphere\)/);
 assert.match(card,/const status=commandCenter\?"HudHud":"Explore memberships"/);
 assert.match(card,/data-speaking=\{speaking\?"true":"false"\}/);
 assert.doesNotMatch(card,/new Audio|\.play\(|dangerouslySetInnerHTML/);
 assert.match(card,/fetch\("\/api\/web-search\/images\?q="/);
 assert.match(card,/const cycleIdlePhoto=\(direction:number\)=>/);
  assert.doesNotMatch(card,/setInterval\(\(\)=>setGalleryCycle/);
 assert.doesNotMatch(card,/\bShahada lock|lockout|paywall|BeltBoyz\b/i);
 assert.equal(chooseHudHudAmbientVisual("Quran").role,"decorative");
});
test("presentation has distinct image/text planes, a waveform only during speech and an idle exit",()=>{
 for(const selector of [".shcPhotoEntrance",".shcPhotoFloat",".shcVoiceEntrance",
   ".shcVoiceFloat",".shcVoiceHeading",".shcBars",".shcVoiceCopy"]){
  assert.ok(style.includes(selector),selector);
 }
 for(const name of ["shcPhotoEnter","shcVoiceEnter","shcPhotoBreath","shcVoiceBreath",
  "shcAudioBar","shcIdleRest","shcIdleBackExit","shcIdleFrontExit"]){
  assert.ok(style.includes("@keyframes "+name),name);
 }
 assert.match(style,/\.shcStack\[data-speaking="true"\] \.shcBars i/);
 assert.match(style,/\.shcStack\[data-has-reply="false"\]\[data-speaking="false"\]/);
 assert.match(style,/\.smhResponseSpace\[data-has-request="false"\] \.profileHudFocusRegion/);
 assert.match(style,/@media\(prefers-reduced-motion:reduce\),\(update:slow\)/);
 assert.match(style,/animation:none!important/);
 assert.match(style,/pointer-events:none/);
 assert.doesNotMatch(style,/(?:url\(|@import|position:fixed|z-index:1000)/);
});


test("three current membership options render in the real Search Home paired-card area",()=>{
 for(const text of ["Security Access","$1","for life","Unlocked","$5.99",
  "$9.99/month","first month","Pro","$100","per year","Full HudHud presentations"]){
  assert.ok(card.includes(text),"missing approved tier: "+text);
 }
 assert.doesNotMatch(card,/\$3\.99|CONCEPT PREVIEW|TEST MODE/);
 assert.match(card,/useState\(0\)/);
 assert.match(card,/MEMBERSHIPS\.map\(\(tier,index\)=>/);
 assert.match(card,/aria-pressed=\{index===selectedPlan\}/);
 assert.match(card,/setSelectedPlan\(index\)/);
 assert.match(card,/!isAnswerMode&&!directionMode&&!dockedCommand&&tiers/);
 assert.match(card,/showPrices&&tiers/);
 assert.doesNotMatch(card,/shcDirectionActions/);
 assert.match(card,/data-membership=\{isAnswerMode\?"none":plan\.id\}/);
 assert.ok(style.includes(".shcTierChooser{"));
 assert.ok(style.includes(".shcMemberRate{"));
 assert.ok(style.includes(".shcAtmosphere{"));
 assert.match(style,/@media\(max-width:650px\)/);
 assert.match(style,/\.shcTierButton:focus-visible/);
});
test("tier presentation is not a fake checkout, speech engine or scripture source",()=>{
 assert.match(card,/HOME_GALLERY_PHOTOS/);
 assert.match(card,/sourcePhoto|currentPhoto/);
 assert.match(card,/part\.kind==="image"/);
 assert.match(card,/chooseHudHudAmbientVisual\(hasReply\?\(line\?\.content\|\|narration\):plan\.atmosphere\)/);
 assert.doesNotMatch(card,/checkout\.sessions|paymentIntent|new Audio\(/i);
 assert.match(card,/fetch\("\/api\/web-search\/images\?q="/);
 assert.match(card,/const cycleIdlePhoto=\(direction:number\)=>/);
 assert.doesNotMatch(card,/scripture from|new SpeechSynthesisUtterance|fake verse/i);
 assert.match(style,/shcStack\[data-has-reply="false"\]/);
 assert.match(style,/prefers-reduced-motion:reduce/);
});


test("Home replaces the old giant passage pane with the speaking two-card scene",()=>{
 assert.match(member,/<details className="smhSourceDisclosure">/);
 assert.match(member,/<summary>Read full answer &amp; verified sources/);
 assert.match(member,/<ProfileImmersiveStage request=\{request\}/);
 assert.match(style,/\.smhResponseSpace\[data-has-request="false"\] \.smhSourceDisclosure\{display:none\}/);
 assert.match(style,/\.smhSourceDisclosure>summary:focus-visible/);
 assert.match(style,/\.smhSourceDisclosure \.profileHudFocusRegion/);
 assert.match(style,/\.shcStack\[data-has-reply="true"\]/);
 assert.match(style,/\.shcStack\[data-has-reply="true"\] \.shcVoiceEntrance/);
 assert.match(style,/\.shcCitedScene/);
 assert.match(card,/key=\{directionMode\?"direction-"\+directionMode:isAnswerMode\?"scene-media-"/);
 assert.match(card,/key="tier-copy"/);
 assert.match(card,/<HudHudContinuousQuranReader key=\{readerIdentity\} narration=\{reader.frame.narration\}/);
 assert.doesNotMatch(card,/shcVerseArabic|shcVerseEnglish/);
 assert.match(card,/scene\?\.kind==="hadith"/);
 assert.match(card,/scene\.hadith\.sourceUrl/);
 assert.match(card,/rel="noopener noreferrer"/);
 assert.doesNotMatch(card,/\bslide\s*\{index\}|slide counter|slide \d+ of \d+/i);
});

test("topic visual results match question and never substitute unrelated Nature during reply",()=>{
 const hook=read("app/search/useHudHudTopicImages.ts");
 const extractor=read("app/lib/hudhud-image-subject.ts");
 assert.match(member,/question=\{request\?\.mode==="chat"\?""\:thinking&&cardReply\?presentationQuestion:request\?\.query\|\|""\}/);
 assert.match(card,/useHudHudTopicImages\(privateConversation\|\|requestedVerseKey\|\|directionMode\|\|noWebPhotos\?"private":question/);
 assert.match(card,/privateConversation\|\|requestedVerseKey\|\|directionMode\|\|noWebPhotos\?"":line\?\.content\|\|""/);
 assert.match(card,/const basePhotoUrl=displayedPreview\?/);
 assert.match(card,/style=\{\{backgroundImage:directionMode\|\|isAnswerMode\?"none"/);
 assert.match(card,/shcPhotoFallback/);
 assert.match(hook,/fetch\("\/api\/web-search\/images\?q="/);
 assert.match(hook,/rankHudHudImageResults\(payload\.results,subject\)/);
 assert.match(extractor,/spider\[ -\]\?man/);
 assert.match(style,/\.shcTripleGallery/);
 assert.match(style,/\.shcGalleryTallRight/);
 assert.match(card,/onTouchEnd=\{event=>\{const touch=event\.changedTouches\[0\]/);
 assert.match(card,/sourceImages\.slice\(1\+\(galleryPage-1\)\*3,1\+galleryPage\*3\)/);
 assert.match(style,/\.shcStack\[data-has-reply="true"\] \.shcPhotoEntrance\{/);
 assert.match(style,/\.shcPriceLink/);
});

test("visual subjects are grounded in the user question and exclude private context",()=>{
 assert.equal(hudHudImageSubject("Who plays Spider-Man in the most recent movies?","Tom Holland plays Spider-Man."),"Spider-Man Tom Holland");
 assert.equal(hudHudImageSubject("Show me cats sleeping","Cats sleep many hours."),"cats");
 assert.equal(hudHudImageSubject("Why did this moose do that?","Moose are browsers."),"moose");
 assert.equal(hudHudImageSubject("What do you know about my profile?","I can help."),null);
 assert.equal(hudHudImageSubject("Who plays the role in this film?","Tom Holland."),null);
 assert.equal(hudHudImageSubject("What is a fair business contract?","Consider the terms."),null);
});

test("California explanations automatically request topical photographs across spoken scenes",()=>{
 const hook=read("app/search/useHudHudTopicImages.ts");
 const scenes=read("app/lib/hudhud-scene-photo.ts");
 const answer="California is on the west coast of the United States. Major cities are Los Angeles, San Francisco and Sacramento. Hollywood is known for movies. Silicon Valley is known for technology.";
 assert.equal(hudHudImageSubject("What is California famous for?",answer),"California");
 const sceneTopics=hudHudImageTopics("What is California famous for?",answer);
 assert.ok(sceneTopics.includes("California"));
 assert.ok(sceneTopics.some(topic=>topic==="Hollywood"||topic.startsWith("Hollywood ")));
 assert.ok(sceneTopics.includes("Silicon Valley"));
 assert.ok(sceneTopics.length<=12);
 assert.equal(hudHudImageSubject("Tell me about Minnesota","Minnesota borders Canada"),"Minnesota");
 assert.equal(hudHudImageSubject("Who played Spider-Man?","Tom Holland plays Spider-Man"),"Spider-Man Tom Holland");
 assert.equal(hudHudImageSubject("How are my bank payments?",""),null);
 assert.match(hook,/planHudHudMedia\(question,answer\)/);
 assert.match(hook,/fetch\("\/api\/web-search\/images\?q="/);
 assert.match(hook,/rankHudHudImageResults\(payload\.results,subject\)/);
 // Bound each provider group, then reserve narrated beats before applying
 // the final display cap. Capping the intermediate overview pool can starve
 // later topics even when their independently retrieved images are valid.
 assert.match(hook,/const imageLimit=Math\.min\(30,Math\.max\(/);
 assert.match(hook,/let images=found\.slice\(0,30\)/);
 assert.match(hook,/const candidateDepth=Math\.max\(0,\.\.\.results\.map\(group=>group\.length\)\)/);
 assert.match(hook,/for\(let index=0;index<candidateDepth;index\+\+\)\{\s*for\(const group of results\)/);
 assert.match(hook,/return hudHudReserveSpokenPhotos\(eligible,decision\.keywordCues,Math\.max\(1,imageLimit\),hudHudPhotoAssetKey\)/);
 assert.match(hook,/const searched=key&&data\.key===key\?data\.images:\[\]/);
 assert.match(hook,/if\(!active\|\|controller\.signal\.aborted\|\|generation!==policyGeneration\)return/);
 assert.match(scenes,/selectHudHudScenePhoto/);
 assert.match(card,/selectHudHudNarratedPhoto\(remaining,beat,question\)/);
 assert.match(card,/const key=hudHudPhotoAssetKey\(selected\.imageUrl\)/);
 assert.match(card,/remaining=remaining\.filter\(item=>hudHudPhotoAssetKey\(item\.imageUrl\)!==key\)/);
});
test("HudHud never reserves a full-height blank visual panel for a reply",()=>{
 assert.match(card,/data-has-photo=\{imageUrl\?"true":"false"\}/);
 assert.match(card,/shcBirdFallback/);
 assert.match(card,/src="\/assets\/hudhud-logo\.PNG"/);
 assert.match(style,/shcStack\[data-has-reply="true"\]\[data-has-photo="false"\]/);
 assert.match(style,/min-height:128px/);
 assert.match(card,/displayNarration=\(scene\?\.narration\|\|narration\)\.replace/);
});


test("tapping each tier reveals only its own smart deal inside the existing Command Center",()=>{
 const fixed=read("app/search/search-fixed-home-media.css");
 const preview=read("app/membership/MembershipCheckoutPreview.tsx");
 const guestLanding=read("app/search/SearchGuestLanding.tsx");
 assert.match(guestLanding,/<SearchGuestHudHudHome question=/);
 assert.match(card,/const \[openedOffer,setOpenedOffer\]=useState<number\|null>\(null\)/);
 assert.match(card,/aria-pressed=\{index===selectedPlan\} onClick=\{\(\)=>\{setSelectedPlan\(index\);setOpenedOffer\(index\)\}\}/);
 assert.match(card,/const showingOffer=openedOffer!==null&&!hasReply&&!preparing/);
 assert.match(card,/if\(hasReply\|\|preparing\|\|question\.trim\(\)\|\|liveTranscript\.trim\(\)\)setOpenedOffer\(null\)/);
 assert.match(card,/data-offer-active=\{showingOffer\?"true":"false"\}/);
 assert.match(card,/key="tier-copy"/);
 assert.match(card,/:"tier-media"\}/);
 assert.match(card,/showingOffer\?<div className="shcAccessGuide"/);
 assert.match(card,/MEMBERSHIP_GUIDE\[plan\.id\]/);
 assert.match(card,/includes Security Access/i);
 assert.match(card,/\$9\.99\/month/);
 assert.match(card,/\$100 per year/);
 assert.match(card,/\/membership\?plan="\+plan\.id\+"#sponsor"/);
 assert.match(preview,/<section id="sponsor" className="membershipSponsor"/);
 assert.match(preview,/Stripe verifies payment before membership activation/);
 assert.match(card,/Checkout preview only; no payment is collected/);
 assert.doesNotMatch(card,/checkout\.sessions\.create|window\.location\.href\s*=|\.play\(MEMBERSHIP_GUIDE/);
 assert.match(fixed,/HudHud smart deal: reuses the EXISTING Command Center/);
 assert.match(fixed,/\.shcAccessGuideActions>a:focus-visible/);
 assert.match(fixed,/data-offer-active="true"/);
 assert.match(fixed,/margin-bottom:14px!important/);
});
