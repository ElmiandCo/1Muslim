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
 assert.match(home,/data-words=\{cinematic.capacity\}/);
 assert.match(home,/outgoingCinema&&/);
 assert.match(css,/\.shcCinemaNow\[data-words="1"\]/);
 assert.match(css,/\.shcCinemaNow\[data-words="3"\]/);
 assert.match(css,/\.shcCinemaNow\[data-words="5"\]/);
 assert.match(css,/animation:shcCinemaDepart \.52s/);
 assert.match(css,/@keyframes shcCinemaSlideIn/);
 assert.match(css,/@keyframes shcCinemaDropIn/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(home,/shcInlineSpeech shcSpeakerUser/);
 assert.match(home,/aria-label=\{liveUserWordsText\}/);
 assert.match(home,/const liveUserSpeaking=commandCenter&&Boolean\(interimWords\)/);
});
test("sourced-image details never displace the verified-limit swipeable plan sheet",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-cinematic-speech-info.css");
 assert.equal((home.match(/<nav className="shcTierChooser"/g)||[]).length,1);
 assert.doesNotMatch(home,/<nav className="shcEditorialOffers"/);
 assert.match(home,/const mediaInfoMode=Boolean\(!freeLimitReached&&!requestedVerseKey&&!directionMode&&hasReply&&presentationVisible&&!preparing&&!resetFading&&/); // Compass requires the existing offer cells to be navigation actions, not photo information.
 assert.match(home,/imageUrl&&mediaInfoTitle&&!showingMembership/);
 assert.match(home,/const showPrices=false;/);
 assert.match(home,/<HudHudLimitPlanCarousel active=\{freeLimitReached\}/);
 assert.match(home,/className="shcFreeLimitUpgrade"/);
 assert.match(home,/\{showPrices&&tiers\}/);
 assert.match(home,/data-media-connected=\{mediaInfoMode\?"true":"false"\}/);
 assert.match(home,/className="shcMediaInfoStrip"/);
 assert.match(home,/mediaInfoSource/);
 assert.match(home,/disabled=\{mediaInfoMode\|\|Boolean\(requestedVerseKey\)\}/);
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
test("every spoken word has stable font density, exact line layout and one-way reveal",()=>{
 const text="African elephants are larger and the Asian elephant is usually smaller. Both are magnificent animals.";
 const groups=new Map();
 for(let i=1;i<=text.length;i++){
  const c=hudHudCinematicSpeech(text,i);
  if(!c.phrase)continue;
  assert.equal(c.slots.length,c.capacity);
  assert.equal(c.words,c.slots.filter(slot=>slot.spoken).length);
  assert.equal(c.phrase,c.slots.filter(slot=>slot.spoken).map(slot=>slot.word).join(" "));
  const layout=c.slots.map(slot=>slot.word).join(" ");
  if(groups.has(c.group)){
   assert.equal(layout,groups.get(c.group).layout,"words must never alter their reserved geometry");
   assert.equal(c.capacity,groups.get(c.group).capacity,"font-size selector must remain stable");
   assert.equal(c.density,groups.get(c.group).density,"compact font must not switch mid-line");
  }else{
   groups.set(c.group,{layout,capacity:c.capacity,density:c.density});
  }
 }
 assert.ok(groups.size>=3);
 assert.equal(hudHudCinematicSpeech("Africa",0).slots.length,0);
 const first=hudHudCinematicSpeech("African elephants are larger",1);
 assert.equal(first.slots[0].spoken,true);
 assert.ok(first.slots.slice(1).every(slot=>!slot.spoken));
});

test("spelled-out font, size, and weight stay intact; only line-wrap animation changes",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-cinematic-speech-info.css");
 assert.match(home,/key=\{cinemaKey\}/);
 assert.match(home,/data-words=\{cinematic.capacity\}/);
 assert.match(home,/data-visible-words=\{cinematic.words\}/);
 assert.match(home,/cinematic.slots.map\(\(slot,index\)=>/);
 assert.match(home,/className="shcCinemaWord"/);
 assert.match(home,/data-spoken=\{slot.spoken\?"true":"false"\}/);
 assert.match(css,/font:780 clamp\(33px,9vw,63px\)\/1\.14/);
 assert.match(css,/letter-spacing:-\.052em/);
 assert.match(css,/height:clamp\(152px,18svh,205px\)/);
 assert.match(css,/\.shcCinemaWord\[data-spoken="true"\]/);
 assert.match(css,/transition:opacity \.28s/);
 assert.match(css,/visibility:hidden;opacity:0/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(home,/key=\{cinematic.phrase\}/);
});
