import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {homeFeatureSlot,homeFeatureNextTick,homeFeatureIndex,HOME_FEATURE_ROTATION_MS}
 from "../app/lib/home-feature-rotation.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("All feature slots are synchronized to half-hour wall clock boundaries",()=>{
 assert.equal(HOME_FEATURE_ROTATION_MS,1_800_000);
 assert.equal(homeFeatureSlot(0),0);
 assert.equal(homeFeatureSlot(1_799_999),0);
 assert.equal(homeFeatureSlot(1_800_000),1);
 assert.equal(homeFeatureNextTick(1_799_999),36);
 assert.equal(homeFeatureIndex(5,3),2);
 assert.equal(homeFeatureIndex(6,3),0);
 assert.equal(homeFeatureIndex(6,0),0);
});
test("DeepWatch main spotlight picks a different real featured film every half-hour",()=>{
 const page=read("app/deepwatch/page.tsx");
 assert.match(page,/homeFeatureSlot\(now\)/);
 assert.match(page,/homeFeatureNextTick\(now\)/);
 assert.match(page,/setHeroIndex\(tab==="Home"\?homeFeatureIndex\(featureSlot,heroSlides\.length\):0\)/);
 assert.match(page,/if\(tab==="Home"\|\|heroPaused\|\|selected/);
 assert.match(page,/const featured=heroSlides\[heroIndex\]\|\|heroSlides\[0\]/);
 assert.match(page,/onFeaturedStep=/);
});
test("Explore replaces HudHud logo with actual approved movie still or cinema photo",()=>{
 const rail=read("app/search/SearchFeatureRails.tsx");
 assert.match(rail,/\.eq\("status","approved"\)\.limit\(150\)/);
 assert.match(rail,/movies\?\|films\?\|cinema/);
 assert.match(rail,/const theaterPhoto="https:\/\/images\.unsplash\.com\/photo-1489599849927-2ee91cede3ba/);
 assert.match(rail,/episode\?\(episode\.cover\|\|"https:\/\/i\.ytimg\.com\/vi\/"\+episode\.id/);
 assert.doesNotMatch(rail,/\/assets\/deepwatch-icon\.PNG/);
 assert.doesNotMatch(rail,/Prophet's Life · Ep 11/);
 assert.match(rail,/homeFeatureIndex\(featureSlot,approvedMovies\.length\)/);
});
test("Explore cards keep own field, no moose for cats or movies for cars",()=>{
 const rail=read("app/search/SearchFeatureRails.tsx");
 assert.match(rail,/const group=new Map<string,GalleryPhoto\[\]>\(\)/);
 assert.match(rail,/group\.get\(photo\.topic\)/);
 assert.match(rail,/homeFeatureIndex\(featureSlot,peers\.length,index\)/);
 assert.match(rail,/layout==="editorial"&&activeTopic\)return photos/);
 assert.match(rail,/photosFor===activeTopic\?searchedPhotos:\[\]/);
 assert.match(rail,/\(!editorial\|\|!showShortcuts\)&&/);
 assert.match(rail,/hudHudSourceMatchesSubject\(photo.title,"wolf"\)/);
 assert.match(rail,/rotatingPhotos\.slice\(0,3\)/);
 assert.match(rail,/rotatingPhotos\.slice\(3\)/);
 const gallery=read("app/search/search-home-gallery-data.ts");
 assert.match(gallery,/title:"Elephants in the wild"/);
 assert.match(gallery,/title:"Domestic cat"/);
 assert.match(gallery,/title:"City skyline at night"/);
 const css=read("app/search/search-feature-rails.css");
 assert.match(css,/@keyframes dsHomeCategoryPictureIn/);
});
test("user speech immediately owns the cinematic stage; only finalized words go to history",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-cards.css");
 assert.match(home,/liveTranscript=\{liveTranscript\} heardText=\{heardTurns\[0\]\?\.text\|\|""\}/);
 assert.match(home,/onCommandCenterTap=\{ensureMicListening\}/);
 assert.match(home,/const ensureMicListening=\(\)=>\{/);
 assert.match(card,/liveTranscript\?:string/);
 assert.match(card,/const interimWords=liveTranscript\.trim\(\)/);
 assert.match(card,/const showInlineVoice=/);
 assert.match(card,/className="shcInlineSpeech shcSpeakerUser shcUserTopSpeech"/);
 // Only UNEXPIRED current speech renders; archival words stay in the lower review.
 assert.match(card,/userOwnsSpeechStage&&<div className="shcInlineSpeech shcSpeakerUser shcUserTopSpeech"/);
 assert.match(card,/const currentSpeakerLabel=userOwnsSpeechStage\?"You":commandCenter\?"HudHud"/);
 assert.doesNotMatch(card,/HudHud finishing thought/);
 assert.match(card,/hudHudUnexpiredTopWords\(userWordTrail,topWordFirstSeen.current,now\)/);
 assert.match(card,/\{showingOffer\?/);
 assert.match(card,/inlineVoiceText/);
 assert.match(css,/\.shcInlineSpeechLabel/);
 assert.doesNotMatch(card,/className="shcSpeechTether"/);
 assert.doesNotMatch(card,/MediaRecorder|getUserMedia|new Audio\(/);
});
