import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildHudHudSceneVisuals,hudHudPhotoMatchesBeatCategory} from "../app/lib/hudhud-scene-visual.ts";
import {storySceneHoldMs,planHudHudSpokenPassages} from "../app/lib/hudhud-storyboard.ts";
import {HOME_GALLERY_PHOTOS,photoQuickHudHudQuery} from "../app/search/search-home-gallery-data.ts";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("every distinct bullet keeps its own image category, not the previous topic",()=>{
 const points=planHudHudSpokenPassages(
  "- Domestic cats are playful animals.\n- Domestic dogs enjoy walking.\n- Mobile banking helps people make electronic payments.");
 assert.ok(points.length>=3);
 const scenes=points.map(p=>({kind:"passage",narration:p.text,fullText:points.map(x=>x.text).join("\n")}));
 const topics=buildHudHudSceneVisuals(scenes).map(x=>x.topic);
 assert.equal(topics[0],"cats");
 assert.equal(topics[1],"dogs");
 assert.ok(topics[2].startsWith("finance"));
 assert.equal(hudHudPhotoMatchesBeatCategory("Tabby cat close-up","cats"),true);
 assert.equal(hudHudPhotoMatchesBeatCategory("A moose in the forest","cats"),false);
 assert.equal(hudHudPhotoMatchesBeatCategory("Beautiful dog at the park","cats"),false);
 assert.equal(hudHudPhotoMatchesBeatCategory("Domestic cat portrait","dogs"),false);
 assert.equal(hudHudPhotoMatchesBeatCategory("Mobile banking app on a smartphone","finance_digital"),true);
 assert.equal(hudHudPhotoMatchesBeatCategory("Purple sports car","finance_digital"),false);
 assert.equal(hudHudPhotoMatchesBeatCategory("Silver Maserati GranTurismo coupe","car"),true);
 assert.equal(hudHudPhotoMatchesBeatCategory("Grey Audi R8 on the racetrack","car"),true);
 assert.equal(hudHudPhotoMatchesBeatCategory("Orange tabby cat","car"),false);
});
test("still and silent slide durations are not one-second flashes",()=>{
 assert.equal(storySceneHoldMs({kind:"gallery",images:[],narration:""}),2400);
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(layer,/useHudHudSinglePhotoDirector\(\{/);
 assert.match(layer,/!browsing&&!mediaExpanded&&!videoPlaying/);
 // Guest now uses pause/resume-safe holdScene() in 150ms chunks rather than
 // one uninterruptible timeout. Both silent and still scenes keep their
 // planned minimum duration, but pause no longer burns through the hold.
 assert.match(guest,/await holdScene\(storySceneHoldMs\(scene\)\)/);
 assert.match(guest,/const portion=Math\.min\(remaining,150\)/);
 assert.match(guest,/await new Promise<void>\(resolve=>setTimeout\(resolve,portion\)\)/);
 assert.doesNotMatch(layer,/setScenePhotoTick\(tick=>tick\+1\),1000/);
});
test("source images are contained in white matte with load-triggered crossfade, not white flicker",()=>{
 const css=read("app/components/hudhud-layered-presentation.css");
 const source=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(css,/\.hldPhotoCrossfade \.hldPhotoCurrent\[data-ready="true"\]\{opacity:1\}/);
 assert.match(css,/object-fit:contain;object-position:center;background:transparent/);
 assert.match(css,/transition:opacity 1500ms/);
 assert.match(source,/img\.onload=loaded/);
 // Decode readiness is leased to the current presentation scene, never just the URL.
 assert.match(source,/if\(img\.decode\)await img\.decode\(\);\s*if\(!live\)return;\s*if\(!img\.naturalWidth\|\|!img\.naturalHeight\)\{imageLoadFailed\(photo\.src\);return\}\s*lastSettledPicture\.current=photo;setLoadedPicture\(\{key:pictureKey,src:photo\.src\}\)/);
 assert.match(source,/const loadedPhotoSrc=loadedPicture\?\.key===pictureKey\?loadedPicture\.src:""/);
 assert.match(source,/return\(\)=>\{live=false;img\.onload=null;img\.onerror=null\}/);
 assert.match(source,/const previousPicture=previousPictureState\?\.key===pictureKey&&mayRetainPicture\(previousPictureState\.photo\)\?previousPictureState\.photo:null/);
 assert.match(source,/const mayRetainPicture=.*?Boolean\(candidate&&!privateConversation&&\s*matchesContext\(candidate\.title\|\|"",exactBeat\)&&!blockedPhotos\.has\(candidate\.src\)&&\s*\(!syncedCue\|\|hudHudPhotoMatchesSpokenCue\(candidate\.title\|\|"",syncedCue\)\)&&\s*\(!scenes\[visualIndex\]\?\.narration\|\|hudHudPhotoIsRelevant\(candidate\.title\|\|"",question,scenes\[visualIndex\]\.narration\)\)\)/);
 assert.doesNotMatch(source,/onLoad=\{\(\)=>\{lastSettledPicture\.current=photo/);
 assert.match(source,/if\(!previousPicture\?\.src\|\|!photo\?\.src\|\|loadedPhotoSrc!==photo\.src\)return/);
});
test("photo mosaics promote their selected source and Hero can be swiped",()=>{
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const homeCss=read("app/search/search-hudhud-cards.css");
 assert.match(stage,/className="hldGalleryChoice"/);
 assert.match(stage,/setPinnedPhoto\(\{src:source,title:item\.title,source:item\.source\}\)/);
 assert.match(stage,/const swipePhoto=\(direction:number\)=>/);
 assert.match(home,/className=\{"shcGalleryChoice"/);
 assert.match(home,/setPromotedPhoto\(\{frameKey,photo\}\);setGalleryPage\(0\)/);
 assert.match(home,/promotedPhoto\?\.frameKey===frameKey&&sourceImages\.some/);
 assert.match(home,/cycleIdlePhoto\(direction\)/);
 assert.doesNotMatch(home,/setInterval\(\(\)=>setGalleryCycle/);
 assert.match(homeCss,/\.shcTripleGallery>\.shcGalleryChoice img\{/);
 assert.match(homeCss,/object-fit:contain;object-position:center/);
});
test("six-dot grip toggles size; full photo holds Y, body tap resets magnetic layout",()=>{
 const hook=read("app/components/useHudHudCardPositions.ts");
 assert.match(hook,/const \[mediaCompact,setMediaCompact\]=useState\(true\)/);
 assert.match(hook,/onClick:\(event:MouseEvent<HTMLButtonElement>\)=>\{event\.stopPropagation\(\);toggleMedia\(\)\}/);
 assert.match(hook,/media:\{x:0,y:positionsRef\.current\.media\.y\}/);
 assert.match(hook,/if\(!mediaCompact\|\|moved\)reset\(\)/);
 assert.match(hook,/else toggleMedia\(\)/);
 assert.match(hook,/hudHudShouldDragPhoto\(dx,dy,performance\.now\(\)-current\.at\)/);
 assert.match(hook,/const start=\(event:PointerEvent<HTMLButtonElement>\)=>/);
 assert.match(hook,/kind==="media"\?\(mediaCompact\?"\.94":"1"\)/);
});

test("curated source captions never shift to unrelated photos as gallery catalog grows",()=>{
 const scenes=buildHudHudSceneVisuals([
  {kind:"passage",narration:"Dogs are loyal pets and enjoy walking."},
  {kind:"passage",narration:"Cars can have powerful engines."},
  {kind:"passage",narration:"Technology uses computers and innovation."},
  {kind:"passage",narration:"Muslims visit mosques for prayer."}
 ]);
 assert.deepEqual(scenes.map(x=>x.topic),["dogs","car","technology","faith"]);
 assert.equal(scenes[0].photo?.topic,"Animals");
 assert.equal(scenes[0].photo?.title,"Animals and companionship");
 assert.equal(scenes[1].photo?.topic,"Cars");
 assert.equal(scenes[2].photo?.topic,"Technology");
 assert.equal(scenes[3].photo?.topic,"Qibla");
 const kitty=HOME_GALLERY_PHOTOS.find(p=>p.title==="Domestic cat");
 assert.ok(kitty);
 assert.equal(photoQuickHudHudQuery(kitty),"Show me photos of domestic cats");
});
