import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {hudHudImageTopics}=hudHudMediaTestModules().subject;
const places=hudHudMediaTestModules().places;
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
// Execute the actual TypeScript planner using TypeScript's checked CommonJS
// transpilation; the Next.js source intentionally uses extensionless imports.
const compiled=ts.transpileModule(read("app/lib/hudhud-media-director.ts"),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
}).outputText;
const mediaModule={exports:{}};
new Function("module","exports","require",compiled)(mediaModule,mediaModule.exports,
 name=>{if(name==="./hudhud-image-subject")return {hudHudImageTopics};if(name==="./hudhud-visual-places")return places;throw new Error(name)});
const {planHudHudMedia,describeHudHudMedia,hudHudOverviewVisualTopics}=mediaModule.exports;

test("HudHud decides how many real images are useful per subject and answer",()=>{
 const one=planHudHudMedia("Why do cats purr?","Cats purr for many reasons.");
 assert.equal(one.subject,"cats");
 assert.equal(one.photoTarget,6);
 const complex=planHudHudMedia("What is California famous for?",("Hollywood, Silicon Valley and Yosemite are important. ").repeat(25));
 assert.ok(complex.photoTarget>=9);
 assert.equal(complex.videoTarget,0,"length alone never triggers an unrelated video");
 const explicit=planHudHudMedia("Show 12 photos of cats","Here are cats.");
 assert.equal(explicit.photoTarget,12);
 const video=planHudHudMedia("Show me videos about California","California is a US state.");
 assert.equal(video.videoTarget,3);
 assert.equal(video.videoRequested,true);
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
 assert.match(component,/useHudHudTopicImages\(question,line\.content/);
 assert.match(component,/useHudHudApprovedVideos\(mediaPlan\)/);
 assert.match(component,/describeHudHudMedia\(mediaPlan\.subject/);
 assert.match(component,/hldTripleGallery/);
 assert.match(component,/className="hldCornerBird"/);
 assert.match(component,/aria-label=\{"HudHud media sources and presentation details"\}/);
 assert.match(component,/onDescribeMedia\(mediaSummary\)/);
 assert.match(component,/youtube-nocookie\.com\/embed/);
 assert.match(component,/setVideoPlaying\(true\)/);
 assert.match(style,/\.hldCornerBird/);
 assert.match(style,/\.hldTripleGallery/);
 assert.match(style,/\.hldMediaInfo/);
 assert.match(imageHook,/imageLimit=decision\.photoTarget/);
 assert.match(search,/\/api\/hudhud\/approved-videos/);
 assert.match(route,/\.eq\("status","approved"\)/);
 assert.match(route,/safesearch","strict"/);
 assert.match(route,/Brave Video Search/);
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

test("keep the prior precise rocket source searches ahead of generic overview categories",()=>{
 const question="How does a rocket launch work?";
 const answer="1. Rocket fuel and oxidizer.\n2. Rocket engine ignition and combustion.\n3. Thrust nozzle directs the exhaust.";
 const former=hudHudImageTopics(question,answer);
 const plan=planHudHudMedia(question,answer);
 assert.deepEqual(plan.topics.slice(0,4),former.slice(0,4),
  "the four existing source queries for fuel, ignition and nozzle must survive the fetch budget");
 assert.ok(plan.topics.some(topic=>/nozzle|thrust/i.test(topic)));
});

test("overview, not the opening subject, provides ordered image categories for narrated beats",()=>{
 const answer="1. Birds can be understood.\n2. An ant warned the other ants.\n3. Dinosaurs and chickens are different.\n4. Forests and waterfalls are habitats.";
 const plan=planHudHudMedia("Tell the story of Prophet Sulayman",answer);
 assert.deepEqual(plan.topics.slice(1,7),["birds","ant colony","dinosaur","chicken","forest","waterfall"]);
 assert.ok(plan.photoTarget>=9);
 const mixed=planHudHudMedia("Explain lions and volcanoes","Lions live in groups.\nVolcanoes can erupt.");
 assert.deepEqual(mixed.topics.slice(0,2),["lions","volcano"]);
 assert.equal(planHudHudMedia("Show my private account data","Ants and lions").topics.length,0);
 assert.equal(planHudHudMedia("Text only, no photos of nature","Ants, lions, birds").topics.length,0);
});

test("overview visual intents are bounded, nonreligious and safe to query",()=>{
 assert.deepEqual(hudHudOverviewVisualTopics("Explain wildlife","Ants, birds, dinosaurs and chickens"),["ant colony","birds","dinosaur","chicken"]);
 assert.deepEqual(hudHudOverviewVisualTopics("Quote exact verse from Qur'an","The ants spoke and the birds flew"),[]);
 assert.equal(hudHudOverviewVisualTopics("Tell me about my confidential profile","Birds and chickens").length,0);
 assert.ok(hudHudOverviewVisualTopics("Explain the universe",("Lions birds ants dinosaurs chicken forests waterfalls volcanoes oceans robot rockets solar panels ").repeat(3)).length<=12);
});
