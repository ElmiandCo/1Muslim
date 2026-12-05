import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudCinematicSpeech} from "../app/lib/hudhud-cinematic-speech.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("HudHud says only TTS-started words, never future text or a duplicate transcript",()=>{
 const text="Washington, D.C. is the capital of the United States of America.";
 const early=hudHudCinematicSpeech(text,1);
 assert.equal(early.phrase,"Washington,");
 assert.equal(early.words,1);
 const next=hudHudCinematicSpeech(text,text.indexOf("D.C.")+1);
 assert.match(next.phrase,/Washington, D\.C\./);
 assert.doesNotMatch(next.phrase,/capital/);
 for(let i=1;i<text.length;i++){
  const segment=hudHudCinematicSpeech(text,i);
  assert.ok(segment.words>=1&&segment.words<=5,JSON.stringify(segment));
  const spokenStarts=[...text.matchAll(/\S+/gu)].filter(match=>match.index<i).map(match=>match[0]);
  assert.ok(spokenStarts.join(" ").includes(segment.phrase),
   "Cannot show future speech at "+i+" "+JSON.stringify(segment));
 }
 assert.equal(hudHudCinematicSpeech(text,-1).phrase,"");
});
test("short phrases use variable word counts and varied soft cinematic motions",()=>{
 const text="First. Second and third. Here are several more examples of beautiful places in America.";
 const results=[];
 for(let i=1;i<=text.length;i++){
  const item=hudHudCinematicSpeech(text,i);
  if(item.phrase&&!results.some(x=>x.group===item.group))results.push(item);
 }
 assert.ok(results.length>=3);
 assert.ok(results.some(x=>x.words===1));
 assert.ok(new Set(results.map(x=>x.motion)).size>=3);
 assert.ok(results.every(x=>x.words<=5&&x.phrase.length<90));
 const last=hudHudCinematicSpeech(text,text.length,true);
 assert.ok(last.phrase.length>0&&last.words<=5);
});
test("cinematic TTS is only in the existing HudHud green Command Center, not the user blue speech",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-cinematic-speech-info.css");
 assert.match(home,/hudHudCinematicSpeech\(\s*displayNarration,spokenWordProgress,captionFinished\)/);
 assert.match(home,/key=\{cinemaKey\}/);
 assert.match(home,/ref=\{narratedWord\}/);
 assert.match(home,/className="shcSpokenPhrase shcCinemaNow"/);
 assert.match(home,/data-words=\{cinematic.words\}/);
 assert.match(home,/outgoingCinema&&/);
 assert.match(css,/\.shcCinemaNow\[data-words="1"\]/);
 assert.match(css,/\.shcCinemaNow\[data-words="3"\]/);
 assert.match(css,/\.shcCinemaNow\[data-words="5"\]/);
 assert.match(css,/animation:shcCinemaDepart 1\.14s/);
 assert.match(css,/@keyframes shcCinemaSlideIn/);
 assert.match(css,/@keyframes shcCinemaDropIn/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(home,/shcInlineSpeech shcSpeakerUser/);
 assert.match(home,/aria-label=\{liveUserWordsText\}/);
 assert.match(home,/showInlineVoice&&liveTopWords.length>0/);
});
test("the existing three offer cells MORPH into ONE image detail bar only for a sourced image",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-cinematic-speech-info.css");
 assert.equal((home.match(/<nav className="shcTierChooser"/g)||[]).length,1);
 assert.doesNotMatch(home,/<nav className="shcEditorialOffers"/);
 assert.match(home,/const mediaInfoMode=Boolean\(!requestedVerseKey&&!directionMode&&hasReply&&presentationVisible&&!preparing&&!resetFading&&/); // Compass requires the existing offer cells to be navigation actions, not photo information.
 assert.match(home,/imageUrl&&mediaInfoTitle&&!showingMembership/);
 assert.match(home,/data-media-connected=\{mediaInfoMode\?"true":"false"\}/);
 assert.match(home,/className="shcMediaInfoStrip"/);
 assert.match(home,/mediaInfoSource/);
 assert.match(home,/disabled=\{mediaInfoMode\}/);
 assert.match(css,/\.shcTierChooser\[data-media-connected="true"\]>\.shcTierButton/);
 assert.match(css,/\.shcTierChooser\[data-media-connected="true"\]>\.shcMediaInfoStrip/);
 assert.match(css,/transition:opacity 1s ease,transform 1s/);
 assert.match(css,/position:absolute;inset:0/);
});
test("previous/next only navigate the EXISTING presentation; do not trigger AI or modify photo dimensions",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-cinematic-speech-info.css");
 assert.match(home,/storyboard&&scenes.length>1&&onSelectSlide/);
 assert.match(home,/onSelectSlide\?\.\(Math\.max\(0,sceneIndex-1\)\)/);
 assert.match(home,/onSelectSlide\?\.\(Math\.min\(scenes.length-1,sceneIndex\+1\)\)/);
 assert.match(home,/disabled=\{!mediaInfoMode\|\|sceneIndex<=0\}/);
 assert.match(home,/disabled=\{!mediaInfoMode\|\|sceneIndex>=scenes.length-1\}/);
 assert.doesNotMatch(css,/\.shcPhotoEntrance\s*\{/);
 assert.doesNotMatch(css,/\.shcPhotoFloat\s*\{/);
 const passage=read("app/search/hudhud-transparent-command-captions.css");
 assert.match(passage,/height:max\(var\(--shc-command-height/);
});
