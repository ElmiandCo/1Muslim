import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {hudHudImageTopics}=hudHudMediaTestModules().subject;
const places=hudHudMediaTestModules().places;
const publicTopics=hudHudMediaTestModules().publicTopics;
const visualTrack=hudHudMediaTestModules().visualTrack;
const openVisual=hudHudMediaTestModules().openVisual;
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
// Execute the actual TypeScript planner using TypeScript's checked CommonJS
// transpilation; the Next.js source intentionally uses extensionless imports.
const compiled=ts.transpileModule(read("app/lib/hudhud-media-director.ts"),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
}).outputText;
const mediaModule={exports:{}};
new Function("module","exports","require",compiled)(mediaModule,mediaModule.exports,
 name=>{if(name==="./hudhud-image-subject")return {hudHudImageTopics};if(name==="./hudhud-scene-topics")return hudHudMediaTestModules().sceneTopics;if(name==="./hudhud-visual-places")return places;if(name==="./hudhud-public-scene-topics")return publicTopics;if(name==="./hudhud-visual-keyword-timeline")return visualTrack;if(name==="./hudhud-open-visual-intent")return openVisual;if(name==="./hudhud-family-visual-safety.ts")return hudHudMediaTestModules().familySafety;throw new Error(name)});
const {planHudHudMedia,describeHudHudMedia}=mediaModule.exports;

test("HudHud decides how many real images are useful per subject and answer",()=>{
 const one=planHudHudMedia("Why do cats purr?","Cats purr for many reasons.");
 assert.equal(one.subject,"cats");
 assert.equal(one.photoTarget,6);
 const complex=planHudHudMedia("What is California famous for?",("Hollywood, Silicon Valley and Yosemite are important. ").repeat(25));
 assert.ok(complex.photoTarget>=9);
 assert.equal(complex.videoTarget,0,"length alone never triggers an unrelated video");
 const explicit=planHudHudMedia("Show 12 photos of cats","Here are cats.");
 assert.equal(explicit.photoTarget,12);
 const cartoon=planHudHudMedia("Tell me about Tom and Jerry","Tom and Jerry are cartoon characters.");
 assert.equal(cartoon.subject,"Tom and Jerry");
 assert.equal(cartoon.videoTarget,3,"named public cartoons offer optional playable clips");
 assert.equal(cartoon.videoRequested,false,"clip preview is not an autoplay request");
 const other=planHudHudMedia("Tell me about Mickey Mouse","Mickey Mouse debuted in animation.");
 assert.equal(other.videoTarget,3,"no manual per-show video catalog");
 const video=planHudHudMedia("Show me videos about California","California is a US state.");
 assert.equal(video.videoTarget,5);
 assert.equal(video.videoRequested,true);
 const allah=planHudHudMedia("Show me videos about Allah","Allah is the Creator.");
 assert.equal(allah.videoSubject,"Allah","video subject cannot degrade to a mosque-photo search");
 assert.equal(allah.videoTarget,5);
 const life=planHudHudMedia("Show me videos about the Prophet's life",
  "The Seerah covers the life of Prophet Muhammad.");
 assert.equal(life.videoSubject,"prophet muhammad");
 assert.equal(life.videoTarget,5);
 const shortMenu=planHudHudMedia("Show me verified Shorts","Choose approved short-form content.");
 assert.equal(shortMenu.videoSubject,"shorts");
 assert.equal(shortMenu.videoTarget,5);
 const noVideo=planHudHudMedia("Why do cats purr?","Cats purr.");
 assert.equal(noVideo.videoTarget,0,"no implicit unrelated video autoplay");
 const religion=planHudHudMedia("Why do people believe Islam is true?","Many Muslims refer to the Quran.");
 assert.equal(religion.subject,"Masjid al Haram Mecca architecture");
 const privateQuestion=planHudHudMedia("Can I see my private account email?","Your account is private.");
 assert.equal(privateQuestion.photoTarget,0);
 assert.equal(privateQuestion.videoTarget,0);
});

test("Media reports describe only actual available sources and counts",()=>{
 const photos=[{title:"California Golden Gate Bridge",source:"Wikimedia"},{title:"Hollywood hills sign",source:"Local archive"}];
 const videos=[{title:"California documentary",source:"Brave Video Search"}];
 const report=describeHudHudMedia("California",photos,videos);
 assert.match(report,/2 relevant images and 1 video/);
 assert.match(report,/Image 1: California Golden Gate Bridge/);
 assert.match(report,/Video 1: California documentary/);
 assert.match(report,/sources' titles/);
 assert.match(describeHudHudMedia("California",[],[]),/couldn't verify/);
});

test("Shared HudHud screen has source counts, three-photo gallery, media descriptions and true video playback",()=>{
 const component=read("app/components/HudHudLayeredPresentation.tsx");
 const style=read("app/components/hudhud-layered-presentation.css");
 const search=read("app/search/useHudHudApprovedVideos.ts");
 const imageHook=read("app/search/useHudHudTopicImages.ts");
 const route=read("app/api/hudhud/approved-videos/route.ts");
 assert.match(component,/useHudHudTopicImages\(privateConversation\?"private":question/);
 assert.match(component,/privateConversation\?"":line\.content/);
 assert.match(component,/useHudHudApprovedVideos\(mediaPlan\)/);
 assert.match(component,/describeHudHudMedia\(mediaPlan\.subject/);
 assert.match(component,/hldTripleGallery/);
 assert.match(component,/className="hldCornerBird"/);
 assert.match(component,/aria-label=\{"HudHud media sources and presentation details"\}/);
 assert.match(component,/onDescribeMedia\(mediaSummary\)/);
 assert.match(component,/<HudHudClipPlayer/);
 assert.match(read("app/components/HudHudClipPlayer.tsx"),/youtube-nocookie\.com\/embed/);
 assert.match(component,/setVideoPlaying\(true\)/);
 assert.match(style,/\.hldCornerBird/);
 assert.match(style,/\.hldTripleGallery/);
 assert.match(style,/\.hldMediaInfo/);
 assert.match(imageHook,/imageLimit=Math\.min\(30,Math\.max\(decision\.photoTarget,shared\.length,1\)\)/);
 assert.match(search,/\/api\/hudhud\/approved-videos/);
 assert.match(route,/\.eq\("status","approved"\)/);
 assert.match(route,/safesearch","strict"/);
 assert.match(route,/Brave Video Search/);
 assert.match(route,/YouTube Video Search/);
 assert.match(route,/videoEmbeddable/);
 assert.match(route,/hudHudMediaTitleMatchesCaption/);
 assert.match(route,/YOUTUBE_DATA_API_KEY/);
 assert.match(search,/plan\.videoRequested\?"&expand=1":""/);
 assert.doesNotMatch(route,/API_KEY\s*\+|console\.log\(.*process\.env/);
});

test("small corner HudHud replaces obstructive center controls and zero-photo badge",()=>{
 const component=read("app/components/HudHudLayeredPresentation.tsx");
 const style=read("app/components/hudhud-layered-presentation.css");
 const subject=read("app/lib/hudhud-image-subject.ts");
 assert.match(component,/className="hldCornerBird"/);
 assert.match(component,/setPhotoPage\(0\)/);
 assert.match(component,/setViewIndex\(liveIndex\)/);
 assert.match(component,/7000/);
 assert.match(component,/const nextPhotoPage=/);
 assert.match(component,/\.slice\(photoPage\*3,photoPage\*3\+3\)/);
 assert.match(component,/\.\.\.\(line\.images\|\|\[\]\),\.\.\.searchedPhotos/);
 assert.doesNotMatch(component,/className="hldTransport"/);
 assert.doesNotMatch(component,/className="hldMediaBadge"/);
 assert.doesNotMatch(component,/className="hldMediaNavigation"/);
 assert.doesNotMatch(component,/HudHud · exploring/);
 assert.match(style,/\.hldDeck\[data-media="none"\] \.hldMedia\{display:none\}/);
 assert.match(style,/\.shcStack\.shcLayeredActive:has\(>\.hldDeck\[data-media="none"\]\)/);
 assert.match(style,/\.hldDeck \.hldCornerBird/);
 assert.equal(hudHudImageTopics("What do folders look like on an app?","On apps, folders hold files.")[0],"folder icon");
});
