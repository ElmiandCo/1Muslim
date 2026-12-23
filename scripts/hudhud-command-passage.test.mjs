import {QURAN_SURAH_NAMES} from "../app/lib/quran-analytics-data.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudCommandPassage,hudHudCommandFocusedPassage,hudHudCommandScrollDelta} from "../app/lib/hudhud-command-passage.ts";
import {hudHudCitedVerseKey,hudHudQuranCloseIntent,hudHudRequestedVerseKey} from "../app/lib/hudhud-quran-request.ts";
import {QURAN_VERSE_COUNTS,adjacentHomeQuranVerseKey,homeQuranVerseKeys,adjacentQuranVerseKey,parseQuranVerseKey,quranGlobalAyah,quranSwipeDirection,quranVerseKey} from "../app/lib/quran-verse-navigation.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("Key Passages displays the COMPLETE real answer and highlights only the current sourced word",()=>{
 const text="First, explore the original map.\n\nHowever, I do not have a map of California to display right now.\n\nA sourced link may help.";
 const sentence="However, I do not have a map of California to display right now.";
 const start=text.indexOf(sentence),end=start+sentence.length;
 const scene={kind:"passage",fullText:text,range:{start,end},narration:sentence};
 const cursor=sentence.indexOf("have")+3;
 const view=hudHudCommandPassage(scene,cursor);
 assert.ok(view);
 assert.equal(view.text,text);
 assert.equal(view.before+view.spoken+view.upcoming+view.after,text);
 assert.equal(view.spoken,"have");
 assert.equal(view.isFullAnswer,true);
 assert.equal(view.start,start);
 assert.equal(view.end,end);
 assert.ok(view.before.includes("First, explore the original map."));
 assert.ok(view.after.includes("A sourced link may help."));
});
test("Long answers follow exact word progress well past the previous 620-character excerpt limit",()=>{
 const answer=("A long factual sentence for a careful reader. ").repeat(35);
 const scene={kind:"passage",narration:answer,fullText:answer,range:{start:0,end:answer.length}};
 const progress=hudHudCommandPassage(scene,850);
 assert.ok(progress);
 assert.equal(progress.before+progress.spoken+progress.upcoming+progress.after,answer);
 assert.ok(progress.before.length>620);
 assert.ok(progress.spoken.length>0);
});
test("Silent/no-scene and invalid offsets never invent text or mis-highlight",()=>{
 assert.equal(hudHudCommandPassage(null,4),null);
 const scene={kind:"passage",narration:"Real answer",fullText:"Not the same",range:{start:0,end:12}};
 const view=hudHudCommandPassage(scene,8);
 assert.equal(view?.isFullAnswer,false);
 assert.equal(view?.before+view?.spoken+view?.upcoming,"Real answer");
 assert.equal(hudHudCommandPassage(scene,-1)?.spoken,"");
 assert.equal(hudHudCommandPassage(scene,Infinity)?.spoken,"");
 assert.equal(hudHudCommandPassage(scene,999)?.text,"Real answer");
 assert.equal(hudHudCommandPassage({kind:"image",narration:"Here is a cat."},10)?.isFullAnswer,false);
});
test("Autoscroll targets only the internal caption viewport, never the main page",()=>{
 assert.equal(hudHudCommandScrollDelta(25,35,0,100),0);
 assert.ok(hudHudCommandScrollDelta(102,120,0,100)>0);
 assert.ok(hudHudCommandScrollDelta(-20,-10,0,100)<0);
 assert.equal(hudHudCommandScrollDelta(10,12,10,10),0);
 assert.equal(hudHudCommandScrollDelta(NaN,100,0,200),0);
});
test("Original glass card (not old full-screen UI or duplicate speech card) owns spoken highlights during image presentation",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const styles=read("app/search/search-hudhud-cards.css");
 const hook=read("app/components/useHudHudCardPositions.ts");
 assert.match(stack,/data-command-passage=\{hasReply&&commandCenter\?"true":"false"\}/);
 assert.match(stack,/className="shcVoiceCopy shcCommandCopy" ref=\{commandScroll\}/);
 assert.match(stack,/hudHudCommandFocusedPassage\(scene,activeChar\)/);
 assert.match(stack,/Math\.min\(scene\.narration\.length,storyboard\?\.activeChar\?\?0\)/);
 assert.match(stack,/hudHudCommandScrollDelta\(/);
 assert.match(stack,/onTouchStart=\{event=>\{readerInteracted\(\)/);
 assert.match(stack,/onPlayFrom\(storyboard\?\.sceneIndex\?\?0\)/);
 assert.match(stack,/className="shcNarrationCursor"/);
 assert.match(styles,/data-command-passage="true"\]\[data-presenting="true"\]>.shcStack/);
 assert.match(styles,/\.shcStoryOverlay \.hldText\{\s*opacity:0!important;visibility:hidden!important/);
 assert.match(styles,/data-command-center="true"\] \.shcNarratedFullText mark/);
 assert.match(hook,/overlay&&kind==="text"&&root\.dataset\.commandPassage==="true"/);
 assert.match(hook,/\.shcStack \.shcVoiceEntrance/);
 assert.doesNotMatch(stack,/MediaRecorder|getUserMedia\(/);
});
test("Existing image/media story and security option rows remain mounted and independent",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(stack,/<HudHudLayeredPresentation line=\{line\}/);
 assert.match(stack,/shcPhotoEntrance/);
 assert.match(stack,/shcTierChooser/);
 assert.match(stack,/onDescribeMedia=\{onDescribeMedia\}/);
 const styles=read("app/search/search-hudhud-cards.css");
 assert.match(styles,/data-front="media"\]>.shcStack/);
 assert.match(styles,/prefers-reduced-motion:reduce/);
});

test("Search Home never injects full article text into the 260-character spoken window",()=>{
 const full=Array.from({length:42},(_,n)=>"Paragraph "+n+": More verified explanation for this speaker.").join("\n\n");
 const answer="3. Teamwork: Lionesses hunt in coordinated groups. "+full;
 const scene={kind:"passage",narration:answer,fullText:answer,
  range:{start:0,end:answer.length}};
 const start=hudHudCommandFocusedPassage(scene,0);
 const middle=hudHudCommandFocusedPassage(scene,750);
 const end=hudHudCommandFocusedPassage(scene,answer.length);
 for(const item of [start,middle,end]){
  assert.ok(item);
  assert.equal(item.isFullAnswer,false);
  assert.ok(item.text.length<=260);
  assert.equal(item.after,"");
  assert.ok(item.start>=0&&item.end<=answer.length);
  assert.equal(item.before+item.spoken+item.upcoming,item.text);
 }
 assert.ok(middle.start>0,"progress follows the spoken paragraph");
 assert.equal(hudHudCommandFocusedPassage(null,10),null);
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(stack,/hudHudCommandFocusedPassage\(scene,activeChar\)/);
 assert.doesNotMatch(stack,/extraReading&&<p className="shcFurtherReading"/);
 assert.match(stack,/Read full answer/);
});

test("Qur’an Arabic and source English are paired in a single continuous Home viewport",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 const verseCard=read("app/components/HudHudVerseCard.tsx");
 const css=read("app/search/search-hudhud-stable-presentation.css");
 assert.match(verseCard,/if\(featured\)return <StoryReader/);
 assert.match(verseCard,/<HudHudContinuousQuranReader embedded/);
 assert.match(verseCard,/visible\.arabic/);
 assert.match(verseCard,/visible\.english/);
 assert.doesNotMatch(layered,/arabicOnly=|<span className="hldQuranKicker"/);
 assert.match(layered,/className="hldQuranArt hudVersePresentation"/);
 assert.match(card,/hudHudRequestedVerseKey\(question\)\|\|\(quranScene\?\.kind==="verse"\?quranScene\.verse\.key:hudHudCitedVerseKey/);
 assert.match(card,/data-quran-home-layout=\{requestedVerseKey\?"landing":"none"\}/);
 assert.match(card,/hasReply&&line&&!requestedVerseKey&&!directDirectionRequest&&<div className="shcStoryOverlay"/);
 assert.match(card,/data-quran-translation="bottom"/);
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.ok(reader.indexOf('sourceText("ar")')<reader.indexOf('sourceText("en")'));
 assert.ok(reader.includes('language==="ar"?verse.arabic:verse.english'));
 assert.ok(reader.includes("data.translation.credit"));
 assert.match(reader,/encodeURIComponent\(narration\.visibleKey\)/);
 assert.match(css,/QURAN ARABIC TOP \/ VERIFIED ENGLISH HUDHUD DOCK/);
 assert.doesNotMatch(css,/data-quran-home-layout="split"/);
 assert.match(css,/\.hudVerseArabic\{/);
 assert.match(css,/\.shcSpeechNow:has\(>\.shcQuranTranslation\)\{\s*justify-content:flex-start!important/);
 assert.match(css,/\.shcRestoredCommandDock \.shcQuranEnglish\{/);
 assert.match(css,/overflow-y:auto!important/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(card,/>Blessed is the One Who sent down/);
 assert.doesNotMatch(verseCard,/dangerouslySetInnerHTML|new Audio\(/);
});

test("idle Home keeps imagery and only a verified chapter replaces it on an explicit reference",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const api=read("app/api/hudhud/verse/route.ts");
 const css=read("app/search/search-hudhud-stable-presentation.css");
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 const boundary=read("app/lib/hudhud-home-quran-reader.ts");
 assert.ok(card.includes("useHomeQuranSession(requestedVerseKey,readerIdentity"));
 assert.ok(card.includes("requestedVerseKey=editorial&&!allowCardDrag&&!privateConversation?"));
 assert.doesNotMatch(card,/idleVerseVisible|verseLookupKey=requestedVerseKey\|\|"25:1"/);
 assert.ok(reader.includes('fetch("/api/hudhud/quran-chapter?chapter="+chapter'));
 assert.ok(reader.includes('parseHomeQuranChapter(await response.json(),chapter)'));
 assert.ok(reader.includes('HUDHUD_CHAPTER_ATTRIBUTION.edition'));
 assert.ok(boundary.includes('!row.arabic.trim()')&&boundary.includes('!row.english.trim()'));
 assert.ok(boundary.includes('row.key!==chapter+":"+(i+1)'));
 assert.match(card,/data-quran-home-layout=\{requestedVerseKey\?"landing":"none"\}/);
 assert.ok(card.includes('requestedVerseKey&&verseLookupKey&&reader.frame?<div className="shcQuranLanding"'));
 assert.ok(card.includes('<HudHudContinuousQuranReader key={readerIdentity}'));
 assert.doesNotMatch(card,/HudHudVerseCard|\/api\/hudhud\/verse\?key=|verseSpokenChars/);
 assert.match(card,/!requestedVerseKey&&!hasReply&&!quickPersonActive&&!preparing/);
 assert.match(card,/idleMotionActive/);
 assert.match(card,/postStoryAdAt===null/);
 assert.ok(reader.includes("data.translation.publisherUrl"));
 assert.ok(reader.includes('data.verses.map((verse,i)=>'));
 assert.match(css,/ON-DEMAND QURAN VERSE LAYOUT/);
 assert.match(css,/data-quran-home-layout="landing"/);
 assert.match(css,/background:#fff/);
 assert.match(api,/ar\.alafasy/);
 assert.match(api,/en\.asad/);
 assert.match(api,/data\?\.data\?\.numberInSurah!==verse/);
 assert.doesNotMatch(card,/تبارك الذي|Blessed is the One/);
});

test("Qur'an verse requests use first-party verified text; no unrelated photo, manuscript or calligrapher",()=>{
 assert.equal(hudHudRequestedVerseKey("Quran first verse"),"1:1");
 assert.equal(hudHudRequestedVerseKey("show me the first verse of the Quran"),"1:1");
 assert.equal(hudHudRequestedVerseKey("Qur'an 25:1"),"25:1");
 assert.equal(hudHudRequestedVerseKey("Surah 25 verse 1"),"25:1");
 assert.equal(hudHudRequestedVerseKey("Surah Al-Fatiha verse one"),"1:1");
 assert.equal(hudHudRequestedVerseKey("Show me photos of a Qur'an calligrapher"),null);
 assert.equal(hudHudRequestedVerseKey("What is the Qur'an?"),null);
 assert.equal(hudHudRequestedVerseKey("Tell me about verse 500:1"),null);
 assert.equal(hudHudRequestedVerseKey("25:1"),null); // Never guess a standalone ratio is scripture.
 const card=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(card,/requestedVerseKey=editorial&&!allowCardDrag&&!privateConversation/);
 assert.ok(card.includes("const verseLookupKey=reader.key"));
 assert.match(card,/useHudHudTopicImages\(privateConversation\|\|requestedVerseKey\|\|directDirectionRequest\|\|noWebPhotos\?"private":question/); // Verified verse, direction and conversation visuals do not fetch unrelated topic photos.
 assert.match(card,/return requestedVerseKey\|\|hudHudConversationNeedsNoWebPhotos\(question\)\?\[\]/);
 assert.match(card,/hasReply&&line&&!requestedVerseKey&&!directDirectionRequest&&<div className="shcStoryOverlay"/); // A lesson retains its underlying visual; a direct compass request owns its own stage.
 assert.match(card,/!requestedVerseKey&&imageUrl\?</);
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.ok(reader.includes("Verified chapter text is unavailable."));
 assert.ok(reader.includes('if(!parsed)throw Error("Incomplete chapter")'));
 assert.ok(card.includes("queryVerseVisible=reader.ready&&!!verseLookupKey"));
 assert.match(card,/data-quran-home-layout=\{requestedVerseKey\?"landing"/);
 assert.ok(reader.includes("const data=result?.chapter===chapter?result.data:null"));
 assert.match(card,/data-quran-translation="bottom"/);
 assert.doesNotMatch(card,/apnews\.com|ebay\.com/);
 const css=read("app/search/search-hudhud-stable-presentation.css");
 assert.match(css,/QURAN VERIFIED SOURCE GUARD/);
 assert.match(css,/\.shcQuranSourceStatus\{/);
});


test("Explicit canonical named and numeric Qur'an requests resolve only valid ayahs in all 114 surahs",()=>{
 // Read the independent existing dashboard names, not the request parser's list.
 const names=QURAN_SURAH_NAMES;
 assert.equal(names.length,114);
 assert.equal(names.length,QURAN_VERSE_COUNTS.length);
 for(const [index,name] of names.entries()){
  const chapter=index+1,count=QURAN_VERSE_COUNTS[index];
  for(const verse of [1,count,count+1]){
   const expected=verse<=count?`${chapter}:${verse}`:null;
   for(const phrase of [`Surah ${name} verse ${verse}`,`Ayah ${verse} of Surah ${name}`,`Qur'an ${chapter}:${verse}`]){
    assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
    assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
   }
  }
 }
 for(const phrase of ["Tell me about Yusuf","Surah made-up verse 1","Surah Al-Baqarah verse 0","Quran 115:1","Quran 2:287"]){
  assert.equal(hudHudRequestedVerseKey(phrase),null,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),null,phrase);
 }
});

test("Explicit numeric Qur'an references handle Arabic-Indic and Persian digits without accepting bare times",()=>{
 const localized=(n,digits)=>String(n).replace(/[0-9]/g,d=>digits[Number(d)]);
 for(const [index,count] of QURAN_VERSE_COUNTS.entries()){
  const chapter=index+1;
  for(const verse of [1,count,count+1]){
   const expected=verse<=count?chapter+":"+verse:null;
   for(const digits of ["٠١٢٣٤٥٦٧٨٩","۰۱۲۳۴۵۶۷۸۹"]){
    const c=localized(chapter,digits),v=localized(verse,digits);
    for(const phrase of ["Qur’an "+c+" : "+v,"Surah "+c+" verse "+v,"Chapter "+c+", ayah "+v]){
     assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
     assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
    }
   }
   const phrase="Surah "+chapter+" verse "+verse;
   assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
   assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
  }
 }
 for(const phrase of ["Meet me at ٢:٢٧","۲ : ۲۷","A score of ٢:٢٧","Qur’an ٢:٢٨٧","Surah ۱۱۵ verse ۱","Qur’an ١:٠"]){
  assert.equal(hudHudRequestedVerseKey(phrase),null,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),null,phrase);
 }
});

test("Full Quran reader navigation preserves exact verse order and cross-surah boundaries",()=>{
 assert.equal(adjacentQuranVerseKey("2:227",1),"2:228");
 assert.equal(adjacentQuranVerseKey("2:228",-1),"2:227");
 assert.equal(adjacentQuranVerseKey("2:286",1),"3:1");
 assert.equal(adjacentQuranVerseKey("3:1",-1),"2:286");
 assert.equal(adjacentQuranVerseKey("1:1",-1),null);
 assert.equal(adjacentQuranVerseKey("114:6",1),null);
 assert.equal(quranVerseKey(2,287),null);
 assert.equal(parseQuranVerseKey("114:7"),null);
 assert.equal(quranGlobalAyah("2:1"),8);
 assert.equal(quranGlobalAyah("114:6"),6236);
 assert.equal(hudHudCitedVerseKey("Qur’an 56:29 describes the delights of Paradise"),"56:29");
 assert.equal(hudHudCitedVerseKey("A score of 56:29"),null);
 assert.equal(quranSwipeDirection(2,-90,true,true),1);
 assert.equal(quranSwipeDirection(2,90,true,true),-1);
 assert.equal(quranSwipeDirection(90,10,true,true),null);
 assert.equal(quranSwipeDirection(2,-90,true,false),null,"long verses remain scrollable until their bottom");
});
test("Home ayah controls stay inside every surah and preserve ascending verse order",()=>{
 for(const [index,count] of QURAN_VERSE_COUNTS.entries()){
  const chapter=index+1,first=`${chapter}:1`,last=`${chapter}:${count}`;
  assert.equal(adjacentHomeQuranVerseKey(first,-1),null);
  assert.equal(adjacentHomeQuranVerseKey(last,1),null);
  assert.deepEqual(homeQuranVerseKeys(last),Array.from({length:count},(_,i)=>`${chapter}:${i+1}`));
  for(let verse=1;verse<count;verse++){
   assert.equal(adjacentHomeQuranVerseKey(`${chapter}:${verse}`,1),`${chapter}:${verse+1}`);
   assert.equal(adjacentHomeQuranVerseKey(`${chapter}:${verse+1}`,-1),`${chapter}:${verse}`);
  }
 }
 assert.equal(adjacentHomeQuranVerseKey("2:227",1),"2:228");
 assert.deepEqual(homeQuranVerseKeys("2:287"),[]);
 assert.equal(adjacentHomeQuranVerseKey("115:1",1),null);
 const controls=read("app/search/HudHudQuranPlayerControls.tsx");
 assert.match(controls,/adjacentHomeQuranVerseKey\(verseKey,-1\)/);
 assert.match(controls,/adjacentHomeQuranVerseKey\(verseKey,1\)/);
 assert.doesNotMatch(controls,/adjacentQuranVerseKey\(|aria-label="Surah"/);
 assert.match(controls,/href=\{"\/quran-library\?verse="\+encodeURIComponent\(verseKey\)\}/);
 assert.match(controls,/disabled=\{!previous\}/);assert.match(controls,/disabled=\{!next\}/);
});
test("the reader X ends the entire presentation and only the center control returns to a story",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.match(reader,/aria-label="Close entire presentation"[^>]*onClick=\{onClose\}/);
 assert.match(card,/<HudHudContinuousQuranReader\b[\s\S]*?onClose=\{closeEntirePresentation\}/);
 assert.match(card,/<QuranReturnButton\b[^>]*onReturn=\{returnToStory\}/);
 assert.doesNotMatch(card,/onClose=\{returnToStory\}/);
 assert.match(card,/const closeEntirePresentation=\(\)=>\{\s*reader\.stop\(\);onStopForReset\?\.\(\);onReset\?\.\(\)/);
});
test("Qur'an closes locally on explicit Done or voice exit and restores the price row",()=>{
 for(const phrase of ["Done","HudHud close the Quran","I'm done","go back to the original screen"])
  assert.equal(hudHudQuranCloseIntent(phrase),true,phrase);
 for(const phrase of ["done with my work","close this article","What is the Qur'an?"])
  assert.equal(hudHudQuranCloseIntent(phrase),false,phrase);
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-quran-layout.css");
 assert.match(card,/data-quran-suppressed=\{requestedVerseKey\?"true":"false"\}/);
 assert.match(css,/grid-row:2!important/);
 assert.match(css,/grid-template-rows:minmax\(190px,1fr\) 0px!important/);
 assert.match(css,/height:0!important;min-height:0!important;opacity:0!important/);
 assert.match(css,/data-offer-active="false"\]:not\(\[data-quran-home-layout="landing"\]\):not\(:has\(\.hldDeck\)\)\{\s*margin-bottom:0!important/);
 assert.match(css,/data-offer-active="false"\]:not\(\[data-quran-home-layout="landing"\]\):not\(:has\(\.hldDeck\)\)>\.shcStack>\.shcTierChooser\{\s*transform:none!important/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 const guest=read("app/search/SearchGuestHudHudHome.tsx"),member=read("app/search/SearchMemberHome.tsx");
 assert.match(guest,/quranActive,/);assert.match(member,/quranReaderOpen&&hudHudQuranCloseIntent/);
});
test("Arabic recitation stays separate from English narration and both share the same selected ayah",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx"),controls=read("app/search/HudHudQuranPlayerControls.tsx");
 const audio=read("app/search/useHudHudQuranRecitation.ts"),css=read("app/search/search-hudhud-stable-presentation.css");
 const session=read("app/search/useHomeQuranSession.ts");
 assert.ok(session.includes("const key=frame?.narration.visibleKey??null"));
 assert.ok(session.includes("useHudHudQuranRecitation(key)"));
 assert.ok(session.includes("transport?.pause();")&&session.includes("arabic.toggle(stopStory)"));
 assert.ok(card.includes("onPlay={reader.play}"));
 assert.ok(controls.includes('language="Arabic"'));
 assert.ok(read("app/search/HudHudContinuousQuranReader.tsx").includes('language="English"'));
 assert.ok(!card.includes('Label the explanation as commentary'));
 assert.ok(card.includes('else if(playbackPaused)onPause?.()'));
 assert.match(card,/<HudHudQuranPlayerControls verseKey=\{verseLookupKey\} ready=\{queryVerseVisible\} playing=\{recitation\.playing\} onPlay=\{playQuranVerse\}/);
 assert.match(controls,/aria-label="Previous verse"/);assert.match(controls,/aria-label="Next verse"/);
 assert.match(controls,/Surah \{ref\.chapter\}/);assert.match(controls,/aria-label="Ayah"/);
 assert.match(audio,/quranGlobalAyah\(verseKey\)/);
 assert.match(audio,/source\?\.key===verseKey\?source\.url:/);
 assert.match(audio,/old\.clip\.pause\(\)/);
 assert.match(css,/\.shcQuranReadingBody\{[\s\S]*?overflow-y:auto!important/);
 assert.match(css,/\.shcQuranPlayer\{[\s\S]*?flex:0 0 auto/);
 const motion=read("app/search/search-hudhud-quran-reader.css");
 assert.match(motion,/shcQuranReadingBody\[data-quran-direction="forward"\]/);
 assert.match(motion,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(css,/@keyframes.*translate[XY]/);
 assert.doesNotMatch(card,/activeHomeVerse/);
});


test("Explicit Arabic and reverse-order English numeric verse requests preserve exact chapter bounds",()=>{
 const localized=(n,digits)=>String(n).replace(/[0-9]/g,d=>digits[Number(d)]);
 for(const [index,count] of QURAN_VERSE_COUNTS.entries()){
  const chapter=index+1;
  for(const verse of [1,count,count+1]){
   const expected=verse<=count?chapter+":"+verse:null;
   for(const digits of ["0123456789","٠١٢٣٤٥٦٧٨٩","۰۱۲۳۴۵۶۷۸۹"]){
    const c=localized(chapter,digits),v=localized(verse,digits);
    for(const phrase of ["القرآن "+c+":"+v,"سُورَة "+c+"، الآيَة "+v,"الآية رقم "+v+" من سورة رقم "+c,"verse "+v+" of chapter "+c,"Quran "+c+":"+v,"Surah "+c+" verse "+v]){
     assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
     assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
    }
   }
  }
 }
 for(const phrase of ["موعد الساعة ٢:٢٧","النتيجة ۲:۲۷","٢:٢٧","Quran 2:287","سورة ١١٥ الآية ١","الآية ٠ من سورة ١","سورة ٢ الآية ٢٢٧٨","الاية ١ من سورة ١١٥٠","x2:227"]){
  assert.equal(hudHudRequestedVerseKey(phrase),null,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),null,phrase);
 }
});


test("Explicit Arabic named surahs support both word orders without guessing verses",()=>{
 const names=["الفاتحة","البقرة","آل عمران","النساء","المائدة","الأنعام","الأعراف","الأنفال","التوبة","يونس","هود","يوسف","الرعد","إبراهيم","الحجر","النحل","الإسراء","الكهف","مريم","طه","الأنبياء","الحج","المؤمنون","النور","الفرقان","الشعراء","النمل","القصص","العنكبوت","الروم","لقمان","السجدة","الأحزاب","سبأ","فاطر","يس","الصافات","ص","الزمر","غافر","فصلت","الشورى","الزخرف","الدخان","الجاثية","الأحقاف","محمد","الفتح","الحجرات","ق","الذاريات","الطور","النجم","القمر","الرحمن","الواقعة","الحديد","المجادلة","الحشر","الممتحنة","الصف","الجمعة","المنافقون","التغابن","الطلاق","التحريم","الملك","القلم","الحاقة","المعارج","نوح","الجن","المزمل","المدثر","القيامة","الإنسان","المرسلات","النبأ","النازعات","عبس","التكوير","الانفطار","المطففين","الانشقاق","البروج","الطارق","الأعلى","الغاشية","الفجر","البلد","الشمس","الليل","الضحى","الشرح","التين","العلق","القدر","البينة","الزلزلة","العاديات","القارعة","التكاثر","العصر","الهمزة","الفيل","قريش","الماعون","الكوثر","الكافرون","النصر","المسد","الإخلاص","الفلق","الناس"];
 assert.equal(names.length,QURAN_VERSE_COUNTS.length);
 const local=(n,digits)=>String(n).replace(/[0-9]/g,d=>digits[Number(d)]);
 for(const [i,name] of names.entries()){
  const count=QURAN_VERSE_COUNTS[i];
  for(const verse of [1,count,count+1]){
   const expected=verse<=count?(i+1)+":"+verse:null;
   for(const digits of ["0123456789","٠١٢٣٤٥٦٧٨٩","۰۱۲۳۴۵۶۷۸۹"]){
    const v=local(verse,digits);
    for(const phrase of ["سُورَة "+name+"، الآيَة "+v,"الآية رقم "+v+" من سورة "+name,"سورة "+name+" الآية "+v]){
     assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
     assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
    }
   }
  }
 }
 for(const [phrase,expected] of [["سورة آل عمران الآية 200","3:200"],["الآية ٢٢٧ من سورة البقرة","2:227"],["سورة الإخلاص،الآية ٤","112:4"],["سورة الفاتحه الآية ٧","1:7"],["حدثني عن يوسف",null],["سورة البقرة",null],["سورة مجهولة الآية 1",null],["سورة البقرة الآية 2278",null],["الآية 1 من سورة البقرة الأخرى",null],["سورة البقرة الآية 0",null],["موعد الساعة ٢:٢٧",null]]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


// Continuous-reader boundary regression. All text below is synthetic, not scripture.
import {homeQuranBoundaryFromUtterance,parseHomeQuranChapter,homeQuranVisibleKey,homeQuranVisibleKeyAt,isHomeQuranBrowseGesture,homeQuranTouchStep,canHomeQuranBrowse,homeQuranScrollOffset,homeQuranScrollEvent,homeQuranAlignmentOffset,homeQuranRevealOffset,homeQuranSourceHighlight,homeQuranLayoutChanged} from "../app/lib/hudhud-home-quran-reader.ts";
import {HUDHUD_CHAPTER_ATTRIBUTION as readerCredit} from "../app/lib/hudhud-quran-chapter.ts";
test("Home continuous reader accepts complete ordered same-surah rows and rejects stale/mixed data",()=>{
 for(const [i,count] of QURAN_VERSE_COUNTS.entries()){
  const chapter=i+1;
  const payload={chapter,translation:{...readerCredit},verses:Array.from({length:count},(_,j)=>({key:chapter+":"+(j+1),arabic:" synthetic Arabic ",english:" synthetic English ",translation:readerCredit.translator,source:"AlQuran Cloud"}))};
  const parsed=parseHomeQuranChapter(payload,chapter);
  assert.deepEqual(parsed?.verses,payload.verses);
  assert.equal(parseHomeQuranChapter(payload,chapter===114?1:chapter+1),null);
  assert.equal(parseHomeQuranChapter({...payload,translation:{...readerCredit,credit:"missing attribution"}},chapter),null);
  assert.equal(parseHomeQuranChapter({...payload,verses:payload.verses.slice(1)},chapter),null);
  for(const patch of [{key:chapter+":0"},{english:" "},{arabic:""},{translation:"Other"},{source:"Other"}]){
   assert.equal(parseHomeQuranChapter({...payload,verses:[{...payload.verses[0],...patch},...payload.verses.slice(1)]},chapter),null);
  }
 }
 assert.equal(parseHomeQuranChapter(null,2),null);
});
test("Home scroll tracks long and adjacent verses by reading line, not playback timing",()=>{
 const rows=[{key:"2:227",top:0,bottom:450},{key:"2:228",top:450,bottom:570},{key:"2:229",top:570,bottom:830}];
 assert.equal(homeQuranVisibleKey(rows,449),"2:227");
 assert.equal(homeQuranVisibleKey(rows,450),"2:228");
 assert.equal(homeQuranVisibleKey(rows,570),"2:229");
 assert.equal(homeQuranVisibleKey([],0),null);
 assert.equal(homeQuranVisibleKey(rows,NaN),null);
});


test("continuous reader uses bounded layout reads and fails closed on incomplete layout",()=>{
 const rows=Array.from({length:286},(_,i)=>({key:"2:"+(i+1),bottom:(i+1)*100}));
 for(const line of [-1,0,99,100,22699,22700,28599,28600]){
  let reads=0;
  const actual=homeQuranVisibleKeyAt(rows.length,index=>{reads++;return rows[index]},line);
  assert.equal(actual,"2:"+Math.min(286,Math.max(1,Math.floor(line/100)+1)));
  assert.ok(reads<=10,"bounded layout reads: "+reads);
 }
 assert.equal(homeQuranVisibleKeyAt(286,()=>null,400),null);
 assert.equal(homeQuranVisibleKeyAt(1,()=>({key:"2:1",bottom:NaN}),400),null);
 assert.equal(homeQuranVisibleKeyAt(0,()=>{throw Error("unexpected read")},0),null);
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.match(reader,/!manualScroll\.current/);
 assert.match(reader,/homeQuranVisibleKeyAt\(data\.verses\.length/);
 assert.doesNotMatch(reader,/data\.verses\.flatMap/);
});


test("Quran reader separates vertical browsing from horizontal motion and zoom gestures",()=>{
 assert.equal(isHomeQuranBrowseGesture(3,18,4),true);
 assert.equal(isHomeQuranBrowseGesture(3,-18,4),true);
 for(const [x,y] of [[18,3],[5,5],[0,4],[0,0],[NaN,9],[0,Infinity]])assert.equal(isHomeQuranBrowseGesture(x,y,4),false);
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.match(reader,/!event\.ctrlKey&&!event\.metaKey&&isHomeQuranBrowseGesture/);
 assert.match(reader,/event\.touches\.length===1\?event\.touches\[0\]:null/);
 assert.match(reader,/if\(event\.touches\.length!==1\)\{touchOrigin\.current=null;return\}/);
});


test("Quran programmatic jumps and duplicate scroll events do not pause new narration",()=>{
 assert.equal(homeQuranScrollEvent(0,320,320),"programmatic");
 assert.equal(homeQuranScrollEvent(320,null,320),"unchanged");
 assert.equal(homeQuranScrollEvent(320,null,321),"browse");
 assert.equal(homeQuranScrollEvent(321,null,320.5),"browse");
 assert.equal(homeQuranScrollEvent(320,450,320),"unchanged");
 assert.equal(homeQuranScrollEvent(320,450,450),"programmatic");
 assert.equal(homeQuranScrollEvent(450,null,NaN),"unchanged");
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.match(reader,/expectedScroll\.current=homeQuranScrollOffset\(box\.scrollTop,box\.scrollHeight,box\.clientHeight\)/);
 assert.match(reader,/lastScroll\.current=actual/);
 assert.match(reader,/if\(event!=="browse"\)return;\s*manualScroll\.current=true/);
});

test("Continuous Qur'an reader only highlights exact current source boundaries, never stale narration or recap",()=>{
 // Synthetic strings, not scripture. Preserve exact source spacing and code points.
 const row={key:"2:227",arabic:"  بَ تَ  ",english:"  first second  ",translation:readerCredit.translator,source:"AlQuran Cloud"};
 const state={visibleKey:row.key,bookmarkKey:row.key,token:8,sentence:2,word:1,phase:"playing",recap:false};
 const boundary={key:row.key,token:8,sentence:2,word:1,language:"en",start:8,end:14,text:"second"};
 const match=homeQuranSourceHighlight(state,row,"en",boundary);
 assert.deepEqual(match,["  first ","second","  "]);
 assert.equal(match.join(""),row.english);
 const ar={...boundary,language:"ar",start:2,end:4,text:"بَ"};
 assert.deepEqual(homeQuranSourceHighlight(state,row,"ar",ar),["  ","بَ"," تَ  "]);
 for(const patch of [{phase:"paused"},{phase:"starting"},{phase:"completed"},{phase:"overview-offer"},{recap:true},{word:null},{word:2},{sentence:3},{token:9},{visibleKey:"2:228"},{bookmarkKey:"2:228"}]){
  assert.equal(homeQuranSourceHighlight({...state,...patch},row,"en",boundary),null);
 }
 for(const patch of [{key:"2:228"},{token:7},{word:0},{sentence:1},{language:"ar"},{start:9,text:"econd"},{end:13,text:"secon"},{text:"invented"},{start:NaN}]){
  assert.equal(homeQuranSourceHighlight(state,row,"en",{...boundary,...patch}),null);
 }
 assert.equal(homeQuranSourceHighlight(state,row,"ar",{...ar,end:3,text:"ب"}),null);
 assert.equal(homeQuranSourceHighlight(state,row,"en"),null);
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.match(reader,/homeQuranSourceHighlight\(narration,verse,language,sourceBoundary\)/);
 assert.match(reader,/range\[0\].*<mark.*range\[1\].*<\/mark>.*range\[2\]/);
});

test("Continuous reader isolates word updates to the active memoized verse and keeps stable row refs",()=>{
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.match(reader,/const QuranVerseRow=memo\(function QuranVerseRow/);
 assert.match(reader,/const active=narration\.visibleKey===verse\.key/);
 assert.match(reader,/narration=\{active\?narration:null\}/);
 assert.match(reader,/sourceBoundary=\{active\?\(sourceBoundary\?\?null\):null\}/);
 assert.match(reader,/const register=useCallback/);
 assert.match(reader,/const rowRef=useCallback/);
 assert.match(reader,/ref=\{rowRef\}/);
 assert.match(reader,/aria-current=\{narration\?"true":undefined\}/);
});


test("Continuous reader fits the bounded Home pane and zooms text without scaling fixed controls",()=>{
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.ok(reader.includes('minHeight:0,height:"100%",maxHeight:"100%"'));
 assert.ok(reader.includes('flex:"1 1 auto",minHeight:0,overflowY:"auto"'));
 assert.ok(reader.includes('gridTemplateColumns:"minmax(0,1fr) auto minmax(0,1fr)"'));
 assert.ok(reader.includes('fontSize:"calc(clamp(24px, 5vw, 34px) * var(--hh-zoom, 1))"'));
 assert.ok(reader.includes('fontSize:"calc(16px * var(--hh-zoom, 1))"'));
 assert.ok(read('app/search/search-hudhud-quran-reader.css').includes('min-width:48px;min-height:44px'));
 assert.ok(reader.indexOf('Loading verified chapter')<reader.indexOf('gridTemplateColumns:"minmax(0,1fr) auto minmax(0,1fr)"'));
});

test("Continuous reader distinguishes viewport reflow from user browsing and preserves the narrated verse",()=>{
 const before={width:320,height:240,contentHeight:4000};
 assert.equal(homeQuranLayoutChanged(null,before),false);
 assert.equal(homeQuranLayoutChanged(before,{...before}),false);
 for(const changed of [{width:640},{height:100},{contentHeight:8000}]){
  assert.equal(homeQuranLayoutChanged(before,{...before,...changed}),true);
 }
 assert.equal(homeQuranLayoutChanged(before,{...before,width:NaN}),false);
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.ok(reader.includes("new ResizeObserver"));
 assert.ok(reader.includes("observer.disconnect()"));
 assert.match(reader,/if\(reflow&&\(narration\.phase==="playing"\|\|narration\.phase==="starting"\)&&!manualScroll\.current\)\{\s*alignVisibleVerse\(\);\s*return;/);
});

test("Quran chapter edge gestures do not pause narration when no browsing is possible",()=>{
 assert.equal(canHomeQuranBrowse(0,900,300,-1),false);
 assert.equal(canHomeQuranBrowse(0,900,300,1),true);
 assert.equal(canHomeQuranBrowse(600,900,300,1),false);
 assert.equal(canHomeQuranBrowse(600,900,300,-1),true);
 assert.equal(canHomeQuranBrowse(599.5,900,300,1),true);
 assert.equal(canHomeQuranBrowse(-5,900,300,-1),false);
 assert.equal(canHomeQuranBrowse(605,900,300,1),false);
 assert.equal(canHomeQuranBrowse(0,300,300,1),false);
 assert.equal(canHomeQuranBrowse(0,900,300,0),false);
 assert.equal(canHomeQuranBrowse(NaN,900,300,1),false);
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.ok(reader.includes("&&canBrowse(event.deltaY)"));
 assert.ok(reader.includes("&&canBrowse(step.delta)"));
 assert.ok(reader.includes("if(canBrowse(up?-1:1))beginBrowse()"));
});

test("Elastic scroll events at both chapter edges cannot masquerade as manual browsing",()=>{
 const bounded=raw=>homeQuranScrollOffset(raw,900,300);
 for(const [edge,sequence] of [[0,[-8,-21,-2,0]],[600,[604,630,601,600]]]){
  let previous=edge;
  for(const raw of sequence){
   const actual=bounded(raw);
   assert.equal(actual,edge);
   assert.equal(homeQuranScrollEvent(previous,null,actual),"unchanged");
   previous=actual;
  }
 }
 assert.equal(homeQuranScrollEvent(0,null,bounded(0.5)),"browse");
 assert.equal(homeQuranScrollEvent(600,null,bounded(599.5)),"browse");
 assert.equal(homeQuranScrollEvent(599.5,600,bounded(610)),"programmatic");
 assert.equal(homeQuranScrollOffset(-9,200,300),0);
 assert.equal(homeQuranScrollOffset(9,200,300),0);
 assert.equal(homeQuranScrollOffset(NaN,900,300),null);
 assert.equal(homeQuranScrollOffset(0,900,0),null);
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.match(reader,/const actual=homeQuranScrollOffset\(box\.scrollTop,box\.scrollHeight,box\.clientHeight\);\s*if\(actual===null\)return;/);
 assert.ok(reader.includes("lastScroll.current=homeQuranScrollOffset(box.scrollTop,box.scrollHeight,box.clientHeight)"));
});

test("Touch direction reverses at chapter edges without waiting to cross the initial touch point",()=>{
 const origin={x:20,y:100};
 assert.equal(homeQuranTouchStep(origin,{x:21,y:103}),null);
 const outward=homeQuranTouchStep(origin,{x:20,y:130});
 assert.equal(outward.delta,-30);
 assert.equal(canHomeQuranBrowse(0,900,300,outward.delta),false);
 const inward=homeQuranTouchStep(outward.anchor,{x:20,y:120});
 assert.equal(inward.delta,10);
 assert.equal(canHomeQuranBrowse(0,900,300,inward.delta),true);
 const bottomOutward=homeQuranTouchStep(origin,{x:20,y:70});
 assert.equal(canHomeQuranBrowse(600,900,300,bottomOutward.delta),false);
 const bottomInward=homeQuranTouchStep(bottomOutward.anchor,{x:20,y:80});
 assert.equal(canHomeQuranBrowse(600,900,300,bottomInward.delta),true);
 const horizontal=homeQuranTouchStep(origin,{x:50,y:101});
 assert.equal(horizontal.delta,0);
 assert.deepEqual(horizontal.anchor,{x:50,y:101});
 assert.equal(homeQuranTouchStep(origin,{x:NaN,y:200}),null);
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.ok(reader.includes("touchOrigin.current=step.anchor"));
});


test("Long ayahs follow only actual source word marks with minimal bounded scrolling",()=>{
 const cases=[[[100,1000,200,20,30,60],null],[[100,1000,200,20,205,245],125],[[100,1000,200,20,0,15],80],[[100,1000,200,20,10,250],null],[[100,1000,200,20,400,700],480],[[800,1000,200,20,210,250],null],[[5,1000,200,20,0,15],0],[[-5,1000,200,20,300,320],null],[[805,1000,200,20,0,10],null],[[100,1000,200,20,30,29],null],[[100,1000,200,20,215,220.5],null],[[100,1000,0,20,300,320],null]];
 for(const [args,expected] of cases)assert.equal(homeQuranRevealOffset(...args),expected,JSON.stringify(args));
 assert.equal(homeQuranRevealOffset(100,1000,200,20,NaN,250),null);
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.ok(reader.includes('data-hudhud-source-word="true"'));
 assert.ok(reader.includes('row.querySelector<HTMLElement>("[data-hudhud-source-word]")'));
 assert.ok(reader.includes('narration.phase!=="playing"||'));
 assert.ok(reader.includes('narration.recap||manualScroll.current)return;'));
 assert.ok(reader.includes('const target=homeQuranRevealOffset(box.scrollTop,box.scrollHeight,box.clientHeight,top,rect.top,rect.bottom)'));
 assert.ok(reader.includes('lastScroll.current=expectedScroll.current;'));
 assert.equal(homeQuranScrollEvent(100,125,125),"programmatic");
 assert.equal(homeQuranScrollEvent(125,null,125),"unchanged");
 assert.equal(homeQuranScrollEvent(125,null,126),"browse");
});

test("Quran requested verse positioning waits for measurable Home geometry",()=>{
 const cases=[
  [[0,12000,0,0,0,0,0],null],
  [[0,12000,320,0,0,5000,5200],null],
  [[0,12000,0,300,0,5000,5200],null],
  [[0,12000,320,300,0,5000,5000],null],
  [[0,12000,320,300,20,5020,5220],5000],
  [[5000,12000,320,300,20,20,220],5000],
  [[11000,12000,320,300,20,1000,1300],11700],
  [[100,12000,320,300,20,-200,100],0],
  [[0,12000,320,300,NaN,5000,5200],null],
  [[0,200,320,300,20,20,220],null],
  [[0,300,320,300,20,20,320],0]
 ];
 for(const [args,expected] of cases)assert.equal(homeQuranAlignmentOffset(...args),expected,JSON.stringify(args));
 const reader=read("app/search/HudHudContinuousQuranReader.tsx");
 assert.ok(reader.includes("if(target===null){reported.current=null;return;}"));
 assert.equal(reader.split("if(reported.current===null){alignVisibleVerse();return;}").length,3);
 assert.match(reader,/function beginBrowse\(\)\{\s*if\(reported.current===null\)return;/);
});

test("Actual audio character boundaries map only exact source segments, never recap or explanations",()=>{
 const row={key:"2:227",arabic:"  بَ تَ  ",english:"  first second third  ",translation:readerCredit.translator,source:"AlQuran Cloud"};
 const identity={key:row.key,token:8,sentence:2,word:1,language:"en"};
 const segment={kind:"source",utterance:"second third",sourceStart:8};
 const match=homeQuranBoundaryFromUtterance(row,identity,segment,0);
 assert.deepEqual(match,{...identity,start:8,end:14,text:"second"});
 assert.deepEqual(homeQuranBoundaryFromUtterance(row,identity,segment,7),{...identity,start:15,end:20,text:"third"});
 for(const i of [1,6,12,-1,NaN,0.5])assert.equal(homeQuranBoundaryFromUtterance(row,identity,segment,i),null);
 for(const patch of [{kind:"recap"},{kind:"explanation"},{utterance:"second invented"},{sourceStart:9},{utterance:"secon"}])assert.equal(homeQuranBoundaryFromUtterance(row,identity,{...segment,...patch},0),null);
 for(const patch of [{key:"2:228"},{token:-1},{word:NaN}])assert.equal(homeQuranBoundaryFromUtterance(row,{...identity,...patch},segment,0),null);
 const ar={...identity,language:"ar"};
 assert.deepEqual(homeQuranBoundaryFromUtterance(row,ar,{kind:"source",utterance:"بَ تَ",sourceStart:2},3),{...ar,start:5,end:7,text:"تَ"});
 const state={visibleKey:row.key,bookmarkKey:row.key,token:8,sentence:2,word:1,phase:"playing",recap:false};
 assert.deepEqual(homeQuranSourceHighlight(state,row,"en",match),["  first ","second"," third  "]);
 assert.equal(homeQuranSourceHighlight({...state,token:9},row,"en",match),null);
 assert.equal(homeQuranSourceHighlight({...state,phase:"paused"},row,"en",match),null);
});

import {createReaderTransport,sourceSentences} from "../app/lib/hudhud-reader-transport.ts";
import "./hudhud-reader-browser.test.mjs";
const chapterFixture=()=>({chapter:114,translation:readerCredit,verses:Array.from({length:6},(_,i)=>({
 key:"114:"+(i+1),arabic:"synthetic",english:"  Sample "+(i+1)+".  Test again!",translation:readerCredit.translator,source:"AlQuran Cloud"
}))});
test("source playback is exact, starts on demand and ends on the last same-surah audio callback",async()=>{
 const transitions=[],heard=[];
 const transport=createReaderTransport("114:5",frame=>transitions.push(frame));
 assert.equal(transitions.length,0);
 assert.deepEqual(sourceSentences("  First.   Last?  ").map(p=>p.sourceStart),[2,11]);
 const play=async(text,start)=>{heard.push(text);start();return true};
 await transport.play(chapterFixture(),play);
 assert.deepEqual(heard,["Sample 5.","Test again!","Sample 6.","Test again!"]);
 assert.equal(transitions.at(-1).narration.phase,"completed");
 assert.equal(transitions.at(-1).narration.visibleKey,"114:6");
 assert.ok(transitions.every(frame=>frame.sourceBoundary===null),"cloud start alone is not a word boundary");
 await transport.play(chapterFixture(),play);
 assert.equal(transitions.at(-1).narration.phase,"overview-offer");
 assert.equal(heard.length,4);
});
test("browsing preserves audio until explicit pause, then stale callbacks cannot advance and resume restores the bookmark",async()=>{
 let frame,release,stale,signal;
 const t=createReaderTransport("114:6",f=>{frame=f});
 const job=t.play(chapterFixture(),async(text,start,word,abort)=>{
  start();
  if(text==="Sample 6.")return true;
  word(0);signal=abort;stale=word;
  return new Promise(resolve=>{release=resolve});
 });
 await Promise.resolve();
 assert.equal(frame.sourceBoundary.text,"Test");
 assert.equal(frame.narration.sentence,1);
 const token=frame.narration.token;
 const audibleBoundary=frame.sourceBoundary;
 t.browse("114:6");
 assert.equal(frame.sourceBoundary,audibleBoundary,"scrolling within the audible ayah keeps the real word");
 t.browse("114:3");
 assert.equal(frame.sourceBoundary,audibleBoundary,"browsing detaches the viewport, not the audio boundary");
 t.browse("114:6");
 assert.equal(frame.sourceBoundary,audibleBoundary,"returning to the audible ayah does not wait for another word event");
 t.browse("114:3");
 assert.equal(signal.aborted,false);
 assert.equal(frame.narration.phase,"playing");
 assert.equal(frame.narration.token,token);
 stale(5);
 assert.equal(frame.narration.word,5);
 t.pause();
 assert.equal(signal.aborted,true);
 assert.equal(frame.narration.visibleKey,"114:3");
 assert.equal(frame.narration.bookmarkKey,"114:6");
 assert.equal(frame.sourceBoundary,null);
 const before=frame;
 stale(5);release(true);await job;
 assert.equal(frame,before);
 const heard=[];
 await t.play(chapterFixture(),async(text,start,word)=>{
  heard.push(text);start();word(0);
  if(heard.length===1){assert.equal(frame.sourceBoundary,null);assert.ok(frame.narration.recap)}
  return true;
 });
 assert.match(heard[0],/Returning to surah 114, verse 6.*Sample 6\./);
 assert.deepEqual(heard.slice(1),["Test again!"]);
 assert.equal(frame.narration.phase,"completed");
});
test("failed or unstarted audio cannot advance and switching sessions invalidates a pending read",async()=>{
 let frame;
 const t=createReaderTransport("114:5",f=>{frame=f});
 await t.play(chapterFixture(),async()=>true);
 assert.equal(frame.narration.phase,"paused");assert.equal(frame.error,true);
 t.select("1:1");assert.equal(frame.narration.visibleKey,"114:5");
 t.select("114:4");
 let released;
 const job=t.play(chapterFixture(),async(text,start)=>{start();return new Promise(r=>{released=r})});
 t.cancel();
 const prior=frame;released(true);await job;
 assert.equal(frame,prior);
});
test("both real Home owners bind unique sessions, consented voice and fixed chapter controls",()=>{
 for(const [path,identity] of [["SearchMemberHome","member-"],["SearchGuestHudHudHome","guest-"]]){
  const home=read("app/search/"+path+".tsx");
  assert.ok(home.includes('readerSession={"'+identity));
  assert.ok(home.includes("readerVoice={()=>"));
 }
 const hook=read("app/search/useHomeQuranSession.ts");
 assert.ok(hook.includes("player.play(text,start,{signal,onBoundary})"));
 assert.ok(hook.includes("transport?.cancel()")&&hook.includes("document.hidden"));
 assert.doesNotMatch(hook,/onProgress|allowNativeFallback|getUserMedia|speechSynthesis/);
 const player=read("app/lib/hudhud-ai-voice-player.ts");
 assert.ok(player.includes('addEventListener("abort",cancelTurn,{once:true})'));
 assert.ok(player.includes('const cancelTurn=()=>{if(epoch===turn)stop()}'));
});

import {hudHudVoiceSettledPlan as settledVersePlan} from "../app/lib/hudhud-voice-live-draft.mjs";
test("complete spoken verse references reach Home in both languages, incomplete or sensitive fragments stay out",()=>{
 for(const [phrase,key] of [["Surah 114 verse 4","114:4"],["Read Quran 2:255","2:255"],
   ["Quran chapter 2 verse 227","2:227"],["Surah Al-Fatiha verse one","1:1"],["سورة البقرة الآية ٢٥٥","2:255"]]){
  const choice=settledVersePlan(phrase);
  assert.equal(choice.autoSubmit,true,phrase);assert.equal(choice.context,phrase);
  assert.equal(hudHudRequestedVerseKey(choice.topic),key);
  assert.ok(choice.silenceMs>=1200);
 }
 for(const phrase of ["Quran chapter 2 verse 227 and","Surah 114 verse","2:255","Surah 114 verse 7",
   "Read Quran 2:255 and my password","سورة البقرة الآية ٢٥٥ ثم"]){
  assert.notEqual(settledVersePlan(phrase).kind,"search",phrase);
 }
});

test("completed sentence clears its mark during the next audio load and ignores late boundaries",async()=>{
 let frame;
 const pending=[];
 const t=createReaderTransport("114:6",value=>{frame=value});
 const job=t.play(chapterFixture(),(text,start,word)=>new Promise(resolve=>{
  pending.push({text,start,word,resolve});
 }));
 assert.equal(pending.length,1);
 pending[0].start();pending[0].word(0);
 assert.equal(frame.sourceBoundary.text,"Sample");
 pending[0].resolve(true);
 await Promise.resolve();
 assert.equal(pending.length,2);
 assert.equal(frame.sourceBoundary,null,"no stale mark while next sentence buffers");
 assert.equal(frame.narration.word,null);
 assert.equal(frame.narration.sentence,0,"only an audible start advances the bookmark");
 const quiet=frame;
 pending[0].word(7);pending[0].start();pending[1].word(0);
 assert.equal(frame,quiet,"completed and unstarted segments cannot highlight");
 pending[1].start();pending[1].word(0);
 assert.equal(frame.narration.sentence,1);
 assert.equal(frame.sourceBoundary.text,"Test");
 const active=frame;
 pending[0].word(0);
 assert.equal(frame,active);
 pending[1].resolve(true);
 await job;
 assert.equal(frame.narration.phase,"completed");
 assert.equal(frame.sourceBoundary,null);
});

test("resume refuses a recap that reports completion without audible start and rejects delayed recap callbacks",async()=>{
 let frame,release,lateStart;
 const t=createReaderTransport("114:6",value=>{frame=value});
 const first=t.play(chapterFixture(),(text,start,word)=>new Promise(resolve=>{
  start();word(0);release=resolve;
 }));
 t.pause();release(false);await first;
 const heard=[];
 await t.play(chapterFixture(),async(text,start)=>{
  heard.push(text);lateStart=start;return true;
 });
 assert.equal(heard.length,1,"do not continue to the source when recap audio never started");
 assert.equal(frame.narration.phase,"paused");
 assert.equal(frame.narration.bookmarkKey,"114:6");
 assert.equal(frame.narration.word,null);
 assert.equal(frame.sourceBoundary,null);
 assert.equal(frame.error,true);
 const failed=frame;
 lateStart();assert.equal(frame,failed,"settled recap cannot revive playback");
 const retry=[];
 await t.play(chapterFixture(),async(text,start)=>{
  retry.push(text);start();lateStart();return true;
 });
 assert.match(retry[0],/Returning to surah 114, verse 6/);
 assert.deepEqual(retry.slice(1),["Sample 6.","Test again!"]);
 assert.equal(frame.narration.phase,"completed");
});

test("long prior source sentence cannot make a bookmarked recap permanently unplayable",async()=>{
 const chapter=chapterFixture();
 const prior="word ".repeat(356)+"end.";
 chapter.verses[5].english=prior+" Test again!";
 assert.ok(prior.length<=1800);
 assert.ok(("Returning to surah 114, verse 6. The previous sentence was: "+prior).length>1800);
 let frame,release;
 const t=createReaderTransport("114:6",value=>{frame=value});
 const first=t.play(chapter,async(text,start)=>{
  start();
  if(text===prior)return true;
  return new Promise(resolve=>{release=resolve});
 });
 await Promise.resolve();
 assert.equal(frame.narration.sentence,1);
 t.pause();release(false);await first;
 const heard=[];
 await t.play(chapter,async(text,start,word)=>{
  heard.push(text);assert.ok(text.length<=1800);start();word(0);
  if(heard.length===1)assert.equal(frame.sourceBoundary,null);
  return true;
 });
 assert.deepEqual(heard,["Returning to surah 114, verse 6. Resuming the English translation.","Test again!"]);
 assert.equal(frame.narration.phase,"completed");
});

test("over-limit source sentence plays in exact bounded word spans and resumes the active span",async()=>{
 const chapter=chapterFixture();
 const english="word ".repeat(400)+"end.";
 chapter.verses[5].english=english;
 const spans=sourceSentences(english);
 assert.ok(spans.length>1);
 assert.ok(spans.every(p=>p.fragment&&p.utterance.length<=1800&&
  english.slice(p.sourceStart,p.sourceStart+p.utterance.length)===p.utterance));
 assert.deepEqual(spans.flatMap(p=>p.utterance.match(/\S+/gu)),english.match(/\S+/gu));
 let frame,release;
 const transport=createReaderTransport("114:6",value=>{frame=value});
 const first=transport.play(chapter,async(text,start,word)=>{
  start();word(0);
  if(text===spans[0].utterance)return true;
  return new Promise(resolve=>{release=resolve});
 });
 await Promise.resolve();
 assert.equal(frame.narration.sentence,1);
 assert.equal(frame.sourceBoundary.start,spans[1].sourceStart);
 transport.pause();release(false);await first;
 const heard=[];
 await transport.play(chapter,async(text,start,word)=>{
  heard.push(text);assert.ok(text.length<=1800);start();word(0);
  if(heard.length===1)assert.equal(frame.sourceBoundary,null);
  return true;
 });
 assert.deepEqual(heard,["Returning to surah 114, verse 6. Resuming the English translation.",...spans.slice(1).map(p=>p.utterance)]);
 assert.equal(frame.narration.phase,"completed");
 assert.equal(frame.sourceBoundary,null);
});

test("an indivisible over-limit source word remains fail-closed rather than truncated",()=>{
 const text="x".repeat(1801)+".";
 assert.deepEqual(sourceSentences(text),[{kind:"source",utterance:text,sourceStart:0}]);
});

import {verseExplanationRequest,verseExplanationText,explanationOpening} from "../app/lib/hudhud-verse-explanation.ts";
test("Explain sends only the selected verified passage and speaks one plain explanation without a reading",()=>{
 const row={key:"17:35",english:"This is a synthetic example of a verified source row."};
 const body=verseExplanationRequest(row);
 assert.equal(body.history.map(m=>m.content).join(""),row.english);
 assert.match(body.message,/17:35/);
 assert.equal(explanationOpening,"Certainly, I can explain this to you.");
 const explanation="Here is the lesson in everyday terms.";
 assert.equal(verseExplanationText(row.english+" "+explanation,row),explanationOpening+" "+explanation);
 assert.equal(verseExplanationText(explanationOpening+" "+explanation,row),explanationOpening+" "+explanation);
 assert.equal(verseExplanationText('Translation: "Another reading."\nExplanation: '+explanation,row),explanationOpening+" "+explanation);
 assert.equal(verseExplanationText(row.english,row),null);
 assert.equal(verseExplanationText("ترجمة",row),null);
});
test("manual scrolling during buffering, including within a single row, survives ayah changes",async()=>{
 const frames=[],heard=[];
 const t=createReaderTransport("114:5",frame=>frames.push(frame));
 await t.play(chapterFixture(),async(text,start,word,signal)=>{
  if(!heard.length)t.browse("114:5");
  heard.push(text);start();word(0);
  assert.equal(signal.aborted,false);
  return true;
 });
 assert.equal(heard.length,4);
 assert.equal(frames.at(-1).narration.visibleKey,"114:5");
 assert.equal(frames.at(-1).narration.bookmarkKey,"114:6");
 assert.equal(frames.at(-1).narration.phase,"completed");
});
