import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {buildHudHudStoryboard,hudHudImageClarifyingQuestion,shortStoryAnswer,storyExcerpt,storySceneHoldMs,approximateStoryWordChar,requestedIllustratedVerseKey}
 from "../app/lib/hudhud-storyboard.ts";
import {homeReply} from "../app/lib/hudhud-home-reply.ts";
import {hudHudSalahGuideIntent,hudHudSalahPassages,SALAH_ILLUSTRATIONS} from "../app/lib/hudhud-salah-guide.ts";
import {SALAH_STEPS} from "../app/components/PrayerEducationData.ts";
import {hudHudContinuousStory} from "../app/lib/hudhud-story-handoff.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const image={title:"A playful brown dog",imageUrl:"https://commons.wikimedia.org/dog.jpg",thumbnailUrl:"https://commons.wikimedia.org/dog-small.jpg",pageUrl:"https://commons.wikimedia.org/wiki/Dog",source:"Wikimedia Commons"};
const verse={key:"2:255",arabic:"اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ",english:"Allah - there is no deity except Him, the Ever-Living, the Sustainer of existence.",translation:"Sahih International"};
const hadith={verified:true,collection:"Sahih Muslim",number:"104",excerpt:"A sample source-linked narration for test purposes only.",sourceUrl:"https://sunnah.com/muslim:104"};
test("single HudHud answer sequences independently sourced image, Quran, cited hadith, then large takeaway",()=>{
 const line={role:"assistant",content:"Start with kindness. Faith encourages care for others.",
  presentation:{kind:"image",query:"a dog"},images:[image],verses:[verse],verifiedHadith:hadith};
 const story=buildHudHudStoryboard(line);
 assert.deepEqual(story.map(s=>s.kind),["image","image-expanded","verse","hadith","answer"]);
 assert.equal(story[0].image.imageUrl,image.imageUrl);
 assert.equal(story[2].verse.arabic,verse.arabic);
 assert.equal(story[3].hadith.sourceUrl,hadith.sourceUrl);
 assert.equal(story[4].text,"Faith encourages care for others.");
 assert.ok(story.filter(s=>s.kind!=="image-expanded").every(s=>s.narration.length>0));
 assert.equal(story[1].narration,"","substantive answers get a silent expanded photo");
});
test("image requests deliver up to fifteen provider-backed photos in swipeable three-image grids",()=>{
 const photos=Array.from({length:15},(_,i)=>({...image,title:"Cat photo "+(i+1),
  imageUrl:"https://commons.wikimedia.org/img-"+i+".jpg",
  pageUrl:"https://commons.wikimedia.org/wiki/Photo_"+i}));
 const story=buildHudHudStoryboard({role:"assistant",content:"Here are real photos of cats.",presentation:{kind:"image",query:"cats"},images:photos});
 assert.deepEqual(story.map(s=>s.kind),["image","image-expanded","gallery"]);
 assert.equal(story[0].image.imageUrl,photos[0].imageUrl);
 assert.deepEqual(story[2].images.map(p=>p.imageUrl),photos.slice(2).map(p=>p.imageUrl));
 const capped=buildHudHudStoryboard({role:"assistant",content:"Here are real photos of cats.",
  presentation:{kind:"image",query:"cats"},images:[...photos,{...image,title:"Sixteenth photo"}]});
 assert.equal(capped[2].images.length,13);
 assert.equal(capped[2].images[12].imageUrl,photos[14].imageUrl);
 assert.equal(capped[2].images.some(p=>p.title==="Sixteenth photo"),false);
 assert.equal(story.at(-1).kind,"gallery","The last scene keeps real photos visible, not a text-only instruction");
 assert.deepEqual(buildHudHudStoryboard({role:"assistant",content:"Here is a photo. Tap it for details.",
  presentation:{kind:"image",query:"a cat"},images:[image]}).map(s=>s.kind),["image","image-expanded"],
  "When only one verified photo exists, do not present an empty final text slide");
 const route=read("app/api/discover/ask/route.ts");
 const home=read("app/profile/ProfileImmersiveStage.tsx");
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 const css=read("app/hudhud/hudhud-focus.css");
 assert.match(route,/const images=ranked\.filter/);
 assert.match(route,/presentation,images,matches:/);
 assert.match(home,/fetch\("\/api\/discover\/ask"/);
 assert.match(stage,/hudStoryPhotoCarousel/);
 assert.match(stage,/hudStoryPhotoPage/);
 assert.match(stage,/hudStoryTallRight/);
 assert.match(stage,/hudStoryTallLeft/);
 assert.match(stage,/offset\+=3/);
 assert.match(stage,/onImageOpen\(offset\+localIndex\)/);
 assert.match(stage,/scene\.kind==="gallery"/);
 assert.doesNotMatch(stage,/Scene \{sceneIndex\+1\} of \{scenes\.length\}/);
 assert.doesNotMatch(stage,/>Replay ↻<\/button>/);
 const fullChat=read("app/hudhud/page.tsx");
 const tabHistory=read("app/lib/hudhud-tab-history.ts");
 assert.match(route,/\}\)\.slice\(0,15\)/);
 assert.match(fullChat,/images:Array\.isArray\(data\.images\)\?data\.images\.slice\(0,15\)/);
 assert.match(tabHistory,/source\.images\.slice\(0,15\)/);
 assert.match(stage,/onImageOpen\(offset\+localIndex\)/);
 const mosaicCss=read("app/hudhud/hudhud-storyboard.css");
 assert.match(mosaicCss,/\.hudStoryPhotoCarousel/);
 assert.match(mosaicCss,/scroll-snap-type:x mandatory/);
 assert.match(mosaicCss,/scroll-snap-stop:always/);
 assert.match(mosaicCss,/\.hudStoryTallRight>\.hudStoryGalleryPhoto:first-child/);
 assert.match(mosaicCss,/\.hudStoryTallLeft>\.hudStoryGalleryPhoto:first-child/);
 assert.doesNotMatch(stage,/Scene \{sceneIndex\+1\} of/);
 assert.doesNotMatch(stage,/>Replay ↻<\/button>/);
});

test("image follow-ups ask one useful question and then yield to the existing listening flow",()=>{
 const car={...image,title:"Dark green Nissan Z sports car"};
 const cars=buildHudHudStoryboard({role:"assistant",content:"Here are real photos of this car.",
  presentation:{kind:"image",query:"Nissan sports car"},images:[car]});
 assert.deepEqual(cars.map(s=>s.kind),["image","image-expanded"]);
 assert.match(cars.at(-1).narration,/model details, performance, or price/);
 assert.ok(cars.every(s=>!s.narration.includes("Take a closer look")));
 const gallery=buildHudHudStoryboard({role:"assistant",content:"Here are real photos of cats.",
  presentation:{kind:"image",query:"cats"},images:[{...image,title:"Tabby cat outdoors"},{...image,title:"Cat napping",imageUrl:"https://commons.wikimedia.org/other.jpg"}]});
 assert.deepEqual(gallery.map(s=>s.kind),["image","image-expanded","gallery"]);
 assert.match(gallery[1].narration,/cat's breed, behavior, or care/);
 assert.equal(gallery[2].narration,"","gallery is quiet before hands-free listening resumes");
 const unknown=buildHudHudStoryboard({role:"assistant",content:"Here is a photo.",
  presentation:{kind:"image",query:"a unique sculpture"},images:[{...image,title:"Unidentified sculpture"}]});
 assert.deepEqual(unknown.map(s=>s.kind),["image","image-expanded"],"preserve image expansion");
 assert.equal(unknown.at(-1).narration,"","unknown photos do not trigger filler speech");
 assert.equal(storySceneHoldMs(unknown.at(-1)),2400,"quiet visual beat is held long enough to read without flashing");
 const explanation=buildHudHudStoryboard({role:"assistant",
  content:"This Nissan Z has a rich history and specific specifications that we should explain.",
  presentation:{kind:"results",query:"Nissan Z"},images:[car]});
 assert.equal(explanation[1].kind,"image-expanded");
 assert.equal(explanation[1].narration,"","avoid speaking over substantive answers");
 const detailedPhoto=buildHudHudStoryboard({role:"assistant",
  content:"The Nissan Z uses a twin-turbo V6. Its performance and pricing depend on the model year.",
  presentation:{kind:"image",query:"Nissan Z"},images:[car]});
 assert.deepEqual(detailedPhoto.map(s=>s.kind),["image","image-expanded","answer"]);
 assert.equal(detailedPhoto[1].narration,"","substantive photo explanations get no question");
 assert.equal(hudHudImageClarifyingQuestion("Unspecified photograph"),null);
});
test("generic AI-produced hadith claims never become a verified citation scene",()=>{
 const fake={role:"assistant",content:"The model says this hadith is authentic.",verifiedHadith:{
  verified:true,collection:"Sahih Bukhari",number:"123",excerpt:"Invented content",sourceUrl:"https://example.org/hadith"}};
 assert.deepEqual(buildHudHudStoryboard(fake).map(s=>s.kind),["answer"]);
 assert.equal(buildHudHudStoryboard({...fake,verifiedHadith:{...hadith,verified:false}}).length,1);
 assert.deepEqual(buildHudHudStoryboard({role:"user",content:"What is hadith?"}),[]);
});
test("untrusted image URLs and malformed Quran citation are excluded",()=>{
 const line={role:"assistant",content:"The original text stays readable.",
  images:[{...image,imageUrl:"javascript:alert(1)"}],
  verses:[{...verse,key:"999:999"}]};
 assert.deepEqual(buildHudHudStoryboard(line).map(s=>s.kind),["answer"]);
 assert.ok(!JSON.stringify(buildHudHudStoryboard(line)).includes("javascript:"));
});
test("brief narration never fabricates scripture or discards the original answer",()=>{
 const text="The first sentence explains an important subject. The ending provides a useful summary.";
 assert.equal(storyExcerpt(text,30),"The first sentence explains an important subject.");
 assert.equal(shortStoryAnswer(text),"The ending provides a useful summary.");
 assert.ok(storyExcerpt("word ".repeat(90),20).endsWith("…"));
});
test("silent scene holds are bounded, and audio progress locates just one active word",()=>{
 const story=buildHudHudStoryboard({role:"assistant",content:"Here is a short answer."});
 assert.ok(storySceneHoldMs(story[0])>=2400);
 assert.ok(storySceneHoldMs({...story[0],text:"a ".repeat(300)})<=7500);
 const sample="In the beginning";
 assert.equal(approximateStoryWordChar(sample,0,2400),0);
 assert.equal(approximateStoryWordChar(sample,1000,2400),3);
 assert.equal(approximateStoryWordChar(sample,2300,2400),7);
 assert.equal(approximateStoryWordChar("",1000),-1);
});
test("storyboard uses one live visual stage and audio-owned scene completion, not arbitrary fades",()=>{
 const focus=read("app/hudhud/HudHudFocusStage.tsx");
 const page=read("app/hudhud/page.tsx");
 const player=read("app/lib/hudhud-ai-voice-player.ts");
 const css=read("app/hudhud/hudhud-storyboard.css");
 assert.match(focus,/currentScene\s*\?\s*<>/);
 assert.match(focus,/HudHudStorySceneView/);
 assert.match(focus,/onStoryboardInterrupt/);
 assert.match(focus,/hudStoryWordActive/);
 assert.match(page,/playHudHudStoryboard/);
 assert.match(page,/const played=await player\.play\(scene\.narration/);
 assert.match(page,/if\(audible\)\{\s*\/\/ Hold the mic gate between scenes[\s\S]*setSpeechPending\(true\)/);
 assert.match(page,/if\(!audible\)\{/);
 assert.match(page,/await waitForStory\(storySceneHoldMs\(scene\)\)/);
 assert.match(page,/if\(storyRun\.current!==run\)return/);
 assert.match(page,/onStoryboardInterrupt=\{\(\)=>cancelStoryboard\(true\)\}/);
 assert.match(page,/if\(document\.hidden\)\{stopVoice\(true\);cancelStoryboard\(\);\}/);
 assert.match(player,/utterance\.onboundary/);
 assert.match(player,/onProgress/);
 assert.match(player,/player\.currentTime\*1000/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/hudStorySceneEnter/);
});

test("explicit illustrated Qur'an references can join a provider image without inventing evidence",()=>{
 assert.equal(requestedIllustratedVerseKey("Show me an image of a dog and Qur'an 18:18"),"18:18");
 assert.equal(requestedIllustratedVerseKey("Show a photo alongside Surah 2 verse 255"),"2:255");
 assert.equal(requestedIllustratedVerseKey("Show me an image of a dog and Qur'an 999:777"),null);
 assert.equal(requestedIllustratedVerseKey("Tell me about dogs in Islam"),null);
 assert.equal(requestedIllustratedVerseKey("Show me an image of a dog"),null);
 const page=read("app/hudhud/page.tsx");
 assert.match(page,/requestedIllustratedVerseKey\(message\)/);
 assert.match(page,/\/api\/hudhud\/verse\?key=/);
 assert.match(page,/data\.key!==illustratedKey/);
 assert.match(page,/verifiedIllustrationVerse/);
 assert.match(page,/assistantLine\.verses=\[verifiedIllustrationVerse\]/);
});

test("general prayer guides reuse the existing local curriculum, pose illustrations and per-step audio",()=>{
 for(const q of ["how to pray","How do I pray in Islam?","HudHud, show me how to pray step by step","teach me how to perform Salah","salah tutorial","how to pray for beginners"])assert.equal(hudHudSalahGuideIntent(q),true,q);
 for(const q of ["how to pray for my family","how to pray Fajr","how to pray in Christianity","how to pray sitting down","how to make wudu","why do Muslims pray","which way to pray","how to pray according to Hanafi school"])assert.equal(hudHudSalahGuideIntent(q),false,q);
 const line=homeReply("how to pray",{role:"assistant",content:"Unreviewed generic reply",images:[image]});
 assert.equal(line.salahGuide,true);
 assert.equal(line.images,undefined);
 const scenes=buildHudHudStoryboard(line);
 assert.equal(scenes.length,SALAH_STEPS.length);
 assert.deepEqual(scenes.map(s=>s.prayerStep.id),SALAH_STEPS.map(s=>s.id));
 assert.deepEqual(scenes.map(s=>s.prayerStep.pose),["takbir","qiyam","qiyam","ruku","qiyam","sujud","tashahhud","sujud","tashahhud","tashahhud","taslim"]);
 assert.equal(scenes[4].prayerStep.representative,true);
 assert.equal(scenes[6].prayerStep.representative,true);
 for(const scene of scenes){assert.equal(scene.fullText.slice(scene.range.start,scene.range.end),scene.narration);assert.ok(scene.prayerStep.source);assert.ok(scene.narration.includes(SALAH_STEPS[scene.prayerStep.index-1].instructions));}
 assert.equal(hudHudContinuousStory(scenes),null);
 for(const {src} of Object.values(SALAH_ILLUSTRATIONS)){const buf=readFileSync(new URL("../public"+src,import.meta.url));assert.deepEqual([...buf.subarray(0,8)],[137,80,78,71,13,10,26,10],src);}
 const stack=read("app/search/SearchHudHudCardStack.tsx"),stage=read("app/search/HudHudSalahStage.tsx"),visual=read("app/components/PrayerVisuals.tsx");
 assert.ok(stack.includes("prayerStep&&!resetFading?<HudHudSalahStage step={prayerStep}/>"));
 assert.ok(stack.includes("const singleHero=salahGuide||"));
 assert.ok(stack.includes("const noWebPhotos=salahRequest||salahGuide||"));
 assert.ok(visual.includes("salahPoseForStep(stage,stepId)"));
 assert.ok(stage.includes("data-active={pose===step.pose&&!failed[pose]}"));
 assert.ok(stage.includes("fetchPriority={pose===step.pose"));
 assert.ok(read("app/search/hudhud-salah-stage.css").includes("object-fit:contain!important"));
});
