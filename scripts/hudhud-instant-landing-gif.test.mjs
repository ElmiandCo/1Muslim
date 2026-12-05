import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("FIRST curated hero is a real verified animated mountain GIF, not a delayed photo lookup",()=>{
 const gallery=read("app/search/search-home-gallery-data.ts");
 const clips=read("app/lib/hudhud-trusted-idle-gifs.ts");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(gallery,/title:"Mountain landscapes"/);
 assert.match(gallery,/export const HOME_AMBIENT_PHOTOS/);
 assert.match(gallery,/\.sort\(\(a,b\)=>a\.title==="Mountain landscapes"\?-1/);
 assert.match(clips,/"Mountain landscapes":\{/);
 assert.match(clips,/RYBNrav8JrTMcgLoHV/);
 assert.match(clips,/giphy\.gif/);
 assert.match(clips,/giphy\.mp4/);
 assert.match(clips,/Sunshine Village/);
 assert.match(home,/hudHudTrustedIdleGif\(galleryPhoto\.title\)/);
 assert.match(home,/original\.filter\(photo=>Boolean\(hudHudTrustedIdleGif\(photo\.title\)\)\)/);
 assert.match(home,/HOME_AMBIENT_PHOTOS\.filter\(photo=>/);
 assert.match(home,/HUDHUD_AESTHETIC_STILLS/);
 assert.match(home,/galleryPhoto\.idleType==="motion"/);
 assert.match(home,/<HudHudInstantIdleGif/);
 assert.match(home,/key=\{galleryPhoto\.imageUrl\} clip=\{immediateIdleClip\}/);
 assert.match(home,/!immediateIdleClip&&!presentationVisible/);
 assert.match(home,/postStoryAdAt===null/);
});

test("original image slot contains the motion and no new panel or homepage intro ad",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/components/hudhud-instant-idle-gif.css");
 assert.match(home,/className="shcPhotoFloat"/);
 const media=home.slice(home.indexOf('className="shcPhotoFloat"'),home.indexOf('{!dockedCommand&&voiceCard}'));
 assert.match(media,/<HudHudInstantIdleGif/);
 assert.match(media,/className="shcIdleMotionBackdrop"/);
 assert.match(media,/SearchLandingVideoIntro key=\{postStoryAdAt\}/);
 assert.match(media,/postStoryAdAt!==null&&!hasReply&&!preparing/);
 assert.match(css,/\.shcPhotoFloat>\.hudInstantIdleMotion/);
 assert.match(css,/position:absolute;inset:0;z-index:27/);
 assert.match(css,/width:100%;height:100%/);
 assert.doesNotMatch(css,/position:fixed|100vw|100dvh|z-index:9999/);
});

test("real GIF animates independently of video autoplay with one-pass video fade",()=>{
 const clip=read("app/components/HudHudInstantIdleGif.tsx");
 const css=read("app/components/hudhud-instant-idle-gif.css");
 assert.match(clip,/<img className="hudInstantIdleGif"/);
 assert.match(clip,/loading="eager" fetchPriority="high"/);
 assert.match(clip,/onLoad=\{gifLoaded\}/);
 assert.match(clip,/muted autoPlay playsInline/);
 assert.doesNotMatch(clip,/<video[^>]*\\bloop\\b/);
 assert.match(clip,/later\(fade,9000\)/);
 assert.match(clip,/seconds\/5\.5/);
 assert.match(clip,/node\.playbackRate=desiredRate/);
 assert.match(clip,/seconds\*1000\/effectiveRate/);
 assert.match(clip,/node\.duration-node\.currentTime<Math\.max\(\.1,node\.playbackRate\)\*1\.05/);
 assert.match(clip,/playMs-1000/);
 assert.match(clip,/onEnded=\{fade\}/);
 assert.match(clip,/data-phase=\{phase\}/);
 assert.match(css,/\[data-phase="gif"\]/);
 assert.match(css,/\[data-phase="video"\]/);
 assert.match(css,/\[data-phase="fading"\]/);
 assert.match(css,/transition:opacity 1000ms/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(clip,/fetch\(|new Audio\(|SpeechRecognition|process\.env/);
});

test("foreground resume and quiet-mode never strand the idle carousel or display white MP4 frames",()=>{
 const clip=read("app/components/HudHudInstantIdleGif.tsx");
 const css=read("app/components/hudhud-instant-idle-gif.css");
 assert.ok(clip.includes("connection?:{saveData?:boolean}"),"Save Data is checked before media mounts");
 assert.ok(clip.includes('prefers-reduced-motion: reduce'),"honor reduced motion");
 assert.ok(clip.includes("if(!allowMotion)return null"),"still photo remains when motion declined");
 assert.ok(clip.includes("if(document.hidden){clear();video.current?.pause();return;}"),"pause timer and playback on hide");
 assert.ok(clip.includes("if(done.current){finish();return;}"),"complete deferred faded scene after foreground return");
 assert.ok(clip.includes("node.play().then(armVideoTimer).catch"),"rebuild timer or GIF fallback on blocked resume");
 assert.ok(clip.includes('data-video-started={playing.current?"true":"false"}'),"record actual playing rendition");
 assert.ok(css.includes('[data-phase="fading"][data-video-started="true"]>video'),"only started video renders during fade");
 assert.ok(!css.includes('[data-phase="fading"]>video{opacity:1}'),"unstarted video cannot flash during dissolve");
});

test("vetted media is family-friendly, subject-specific and has direct GIPHY credits",()=>{
 const c=read("app/lib/hudhud-trusted-idle-gifs.ts");
 for(const key of ["Mountain landscapes","Architecture and Qibla stories",
  "Ocean and coastline","Elephants in the wild","Domestic cat"])
  assert.ok(c.includes('"'+key+'":{'),key);
 for(const producer of ["Sunshine Village","Earth Hour","Hallmark Channel",
  "Nat Geo Wild","Shelter Pet Project"])assert.ok(c.includes(producer));
 assert.match(c,/https:\/\/giphy\.com\/gifs\//);
 assert.ok(c.includes('".giphy.com/media/"'));
 const component=read("app/components/HudHudInstantIdleGif.tsx");
 assert.match(component,/Powered by GIPHY/);
 assert.match(component,/rel="noopener noreferrer"/);
});

test("the exact active HudHud subject still owns the scene",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const narrator=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(home,/const immediateIdleClip=idleMotionActive&&galleryPhoto\.idleType==="motion"\?/);
 assert.match(home,/!hasReply&&!preparing&&!question\.trim\(\)/);
 assert.match(home,/motionEnabled=\{motionAllowed&&presentationVisible\}/);
 assert.match(narrator,/activeMotionSubject=syncedCue\?\.query/);
 assert.match(home,/HudHudSpeechShelf/);
 assert.match(home,/className="shcTierChooser"/);
});
