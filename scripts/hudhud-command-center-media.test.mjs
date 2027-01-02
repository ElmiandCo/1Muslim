import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("After first submitted query the original membership speech card becomes a persistent HudHud command center",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/const \[searchedBefore,setSearchedBefore\]=useState\(false\)/);
 assert.match(home,/const commandCenter=searchedBefore\|\|hasReply\|\|preparing\|\|Boolean\(question\.trim\(\)\)/);
 assert.match(home,/localStorage\.setItem\(firstSearchKey,"1"\)/);
 assert.match(home,/data-command-center=\{commandCenter\?"true":"false"\}/);
 assert.match(home,/commandCenter\?<div className="shcSpeechWindow"[^\n]*><div className="shcVoiceCopy shcCommandCopy"/);
 assert.match(home,/const commandText=\(preparing/);
 assert.match(home,/status=commandCenter\?"HudHud":/);
 assert.match(home,/shcTierChooser/,"membership buttons remain in original location");
 // Validate the actual eligibility expression rather than its operand order.
 const visibility=home.match(/const presentationVisible=([^;]+);/)?.[1];
 assert.ok(visibility,"presentation visibility must have an explicit guard");
 const gates=["conversationVisualActive","hasReply","showingMembership","quickPersonActive","pendingPhoto","rapidPhotoSubject","heldColorCue","quickReaction"];
 const evaluate=Function(...gates,"line","return ("+visibility+");");
 const baseline=gates.map(name=>name==="hasReply");
 assert.equal(evaluate(...baseline,{homeVisual:"photo"}),true);
 for(const gate of gates.filter(name=>name!=="quickReaction"||visibility.includes(name))){
  const values=baseline.map((value,i)=>gates[i]===gate?!value:value);
  assert.equal(evaluate(...values,{homeVisual:"photo"}),false,gate+" must independently block the presentation");
 }
 assert.equal(evaluate(...baseline,{homeVisual:"unavailable"}),false);
 const speech=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(speech,/const displayText=cleanHudHudPresentationText/);
 assert.match(speech,/const spokenChars=activeChar\?/);
});
test("six-dot photo switches sizes; full view keeps Y and image tap restores both cards",()=>{
 const drag=read("app/components/useHudHudCardPositions.ts");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/search/search-hudhud-cards.css");
 assert.match(drag,/const \[mediaCompact,setMediaCompact\]=useState\(true\)/);
 assert.match(drag,/setMediaCompact\(!expanding\)/);
 assert.match(drag,/media:\{x:0,y:positionsRef\.current\.media\.y\}/);
 assert.match(drag,/if\(!mediaCompact\|\|moved\)reset\(\)/);
 assert.match(drag,/else toggleMedia\(\)/);
 assert.match(drag,/onClick:\(event:MouseEvent<HTMLButtonElement>\)=>\{event\.stopPropagation\(\);toggleMedia\(\)\}/);
 assert.match(drag,/setMediaTapActive\(false\)/);
 assert.match(home,/data-media-pulse=\{drag\.mediaTapActive\?/);
 assert.match(layered,/data-media-pulse=\{drag\.mediaTapActive\?/);
 assert.match(css,/animation:shcMediaTapPopA 1s/);
 assert.match(css,/animation:shcMediaTapPopB 1s/);
 assert.doesNotMatch(home,/onPointerDownCapture=\{\(\)=>drag\.setFront\("media"\)\}/);
});
test("Narration shows source-matched photos with 3.2s holds and pinned user preference",()=>{
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(layered,/const scenePhotoPool=useMemo/);
 assert.match(layered,/hudHudSourceMatchesSubject\(item\.title,named\)/);
 assert.match(layered,/hudHudPhotoIsRelevant\(item\.title,visualQuestion,beat\)/);
 assert.match(layered,/hudHudCarBrandMatches\(item\.title,beat\)/);
 assert.match(layered,/useHudHudSinglePhotoDirector\(\{/);
 assert.match(layered,/hudHudPhotoMatchesBeatCategory/);
 assert.doesNotMatch(layered,/window\.setInterval\(\(\)=>setScenePhotoTick/);
 // Both the director and displayed frame must honor explicit original-asset
 // rejection, while transient decode failure remains rendition-specific.
 assert.match(layered,/pinned:pinnedPhoto&&!isBlockedPhoto\(pinnedPhoto\.src\)\?pinnedPhoto:null/);
 assert.match(layered,/const photo:Photo\|null=pinnedPhoto&&!isBlockedPhoto\(pinnedPhoto\.src\)\?\{\.\.\.pinnedPhoto,pinned:true\}/);
 assert.match(layered,/const rejectedAssetKeys=new Set\(\[\.\.\.rejectedPhotoUrls,\.\.\.\(rejectedByOwner\|\|\[\]\)\]\.map\(hudHudPhotoAssetKey\)\.filter\(Boolean\)\)/);
 assert.match(layered,/const failedSourceUrls=new Set\(failedPhotoUrls\)/);
 const blockedExpression=layered.match(/const isBlockedPhoto=\(src:string\)=>([^;]+);/)?.[1];
 assert.ok(blockedExpression,"pin rejection must use the actual shared block predicate");
 const pinExpression=layered.match(/pinned:(pinnedPhoto[^,\n]+),/)?.[1];
 assert.ok(pinExpression,"director must have an explicit pin eligibility gate");
 const blocked=Function("src","failedSourceUrls","rejectedAssetKeys","hudHudPhotoAssetKey","return ("+blockedExpression+");");
 const pin=Function("pinnedPhoto","isBlockedPhoto","return ("+pinExpression+");");
 // Deterministic identity adapter: two renditions share one original.
 const assetKey=src=>src.split("?")[0];
 const original="https://fixtures.invalid/prayer.jpg?w=1200";
 const thumbnail="https://fixtures.invalid/prayer.jpg?w=320";
 const meal="https://fixtures.invalid/meal.jpg";
 const rejected=new Set([assetKey(original)]);
 const failed=new Set([original]);
 const deny=(src,failures,rejections)=>blocked(src,failures,rejections,assetKey);
 for(const src of [original,thumbnail]){
  assert.equal(pin({src},url=>deny(url,new Set(),rejected)),null,"rejected original must not be pinned through an alternate rendition");
 }
 assert.equal(pin({src:original},url=>deny(url,failed,new Set())),null);
 for(const src of [thumbnail,meal]){
  const choice={src};
  assert.equal(pin(choice,url=>deny(url,failed,new Set())),choice,"a viable rendition or unrelated image remains selectable");
 }
 assert.equal(pin(null,()=>false),null);
 const unrelated={src:meal};
 assert.equal(pin(unrelated,url=>deny(url,failed,rejected)),unrelated);
});
test("Idle Home uses curated cinematic originals, never low-resolution private search history",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const photos=read("app/search/search-home-gallery-data.ts");
 const style=read("app/search/search-hudhud-cards.css");
 assert.doesNotMatch(home,/setInterval\(\(\)=>setGalleryCycle/);
 assert.match(home,/const cycleIdlePhoto=\(direction:number\)=>/);
 assert.match(home,/cycleIdlePhoto\(direction\)/);
 assert.match(home,/HOME_AMBIENT_PHOTOS\.filter\(photo=>/);
 assert.match(home,/HUDHUD_AESTHETIC_STILLS/);
 assert.doesNotMatch(home,/useHomeInterestReel\(/);
 assert.match(home,/const basePhotoUrl=displayedPreview\?/);
 assert.match(home,/hasReply\?\(manualPhoto\?photoUrl:directedUrl\|\|photoUrl\):\s*preparing\|\|question\.trim\(\)\|\|privateConversation\|\|rapidPhotoSubject\?null:galleryPhoto\.imageUrl/);
 assert.match(home,/if\(!idleMotionActive\)return/);
 assert.match(home,/if\(elapsed>=30_000\)/);
 assert.match(home,/lastIdleInteraction.current=now/);
 assert.match(home,/const onTouchEnd=\(endX:number,endY:number\)=>/);
 assert.match(photos,/topic:"Community".*Muslim women and community/);
 assert.match(photos,/topic:"Qibla".*Architecture and Qibla stories/);
 assert.match(photos,/topic:"Cars".*Cars and road trips/);
 assert.match(style,/animation:shcExplorePhotoFade 1500ms/);
});

test("HudHud live caption uses exact TTS words, keeps the card doubled until Reset and moves following content",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const css=read("app/search/search-hudhud-live-words.css");
 const helper=read("app/lib/hudhud-live-words.ts");
 assert.match(home,/setCommandHeight\(current=>Math.max\(current,clampResize\(COMMAND_HEIGHT_DEFAULT\*2\)\)\)/);
 assert.match(home,/data-live-captions=\{liveCaption\?"true":"false"\}/);
 assert.match(home,/data-reset-fading=\{resetFading\?"true":"false"\}/);
 assert.match(home,/hudHudLiveWords\(displayNarration,spokenWordProgress,captionFinished\)/);
 assert.match(home,/ref=\{narratedWord\}/);
 assert.match(home,/hudHudCinematicSpeech\(/);
 assert.match(home,/onReset=\{requestPresentationReset\}/);
 assert.match(home,/onStopForReset\?\.\(\)/);
 assert.match(home,/setDepartingScene\(previous.text\)/);
 assert.match(home,/const idleCommand=commandCenter&&!hasReply/);
 assert.match(home,/!commandCenter&&<span className="shcVoiceHint"/);
 assert.match(css,/transition:height 1s cubic-bezier/);
 assert.match(css,/shcSpokenWordPop/);
 assert.match(css,/shcOldCaptionFade/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(helper,/matchAll\(\/\\s\+\|\\S\+\/gu\)/);
 assert.match(member,/onStopForReset=\{\(\)=>\{stopAudio\(\)\}\}/);
 // Reset silences narration without releasing an already permitted microphone.
 assert.doesNotMatch(member,/onStopForReset=\{\(\)=>\{stopRecognition\(\)/);
 assert.match(guest,/onStopForReset=\{stop\}/);
});
