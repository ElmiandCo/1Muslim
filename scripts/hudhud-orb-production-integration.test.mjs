import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
test("preserve latest production narration and display only one colorful user transcript",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/HudHudNumberedBeat/);
 assert.match(home,/HudHudSpokenLine/);
 assert.match(home,/\{!\(editorial&&commandCenter\)&&<p dir="auto"/);
 assert.match(home,/editorial&&commandCenter&&<HudHudUserIntentCanvas/);
 assert.match(home,/hudhud-voice-magnetic-upgrade\.css/);
});
test("permanent liquid-glass orb has no bird and follows consented user + HudHud speech",()=>{
 const orb=read("app/components/HudHudNanoOrb.tsx");
 const gpu=read("app/components/HudHudNanoWebGL.tsx");
 const voice=read("app/lib/hudhud-ai-voice-player.ts");
 assert.doesNotMatch(orb,/birdRef|birdPoint|wakeAt|hnOrbBird/);
 assert.doesNotMatch(gpu,/birdTarget|uMorph|birdRef/);
 assert.match(voice,/1muslim:hudhud:audio-bands/);
 assert.match(read("app/search/SearchMemberHome.tsx"),/1muslim:hudhud:user-sound-start/);
 assert.match(read("app/lib/use-hudhud-guest-voice-caption.ts"),/1muslim:hudhud:user-sound-start/);
});
test("no opaque rectangular orb backing; keep sourced photos, color, Qur'an and game stages",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/const techOrbVisible=editorial&&!directionMode&&!requestedVerseKey/);
 assert.match(home,/data-nano-transparent=\{/);
 assert.doesNotMatch(home,/<HudHudPresentationOrb/);
 assert.match(home,/const techOrbOnly=techOrbVisible&&!heldColorCue&&\(!hasReply\|\|/);
 assert.match(home,/data-nano-transparent=\{techOrbOnly\?"true":"false"\}/);
 assert.match(read("app/search/HudHudNumberedBeat.tsx"),/<HudHudNanoOrb speaking=\{speaking\}/);
 const styles=read("app/search/search-hudhud-cards.css");
 const fixedMedia=read("app/search/search-fixed-home-media.css");
 assert.match(styles,/ORB-ONLY LANDING/);
 assert.match(fixedMedia, /\.shcPhotoEntrance:not\(\[data-nano-transparent="true"\]\)/);
 assert.match(fixedMedia, /\.shcPhotoFloat:not\(\[data-nano-transparent="true"\]\)/);
 assert.match(home,/<div className="shcAtmosphere" data-nano-transparent=\{techOrbOnly\?/);
 assert.match(home,/className="shcNanoIdleLayer" data-has-reply=\{hasReply\?"true":"false"\} data-nano-transparent=\{techOrbOnly\?/);
 assert.match(styles,/\.shcAtmosphere\[data-nano-transparent="true"\]\{[\s\S]*?display:none!important/);
 assert.match(styles,/\.shcPhotoEntrance\[data-nano-transparent="true"\]\{[\s\S]*?width:100%!important/);
 assert.match(styles,/data-orb-only="true"\]\s*\.hnOrbField\{[\s\S]*?width:100%!important;height:100%!important;[\s\S]*?aspect-ratio:auto!important/);
 assert.match(styles,/\.shcNanoIdleLayer\[data-nano-transparent="true"\] \.hnOrbVoiceRings\{[\s\S]*?mask-image:linear-gradient\(90deg,transparent/);
 const gpu=read("app/components/HudHudNanoWebGL.tsx");
 assert.match(gpu,/getContext\("webgl2",\{alpha:true/);
 assert.match(gpu,/setClearColor\(0x000000,0\)/);
 assert.match(read("app/components/HudHudNanoOrb.tsx"),/getContext\("2d",\{alpha:true\}\)/);
});
test("a photo-free Prophet or analytics scene never inherits the transparent idle mask",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const guard=home.match(/const techOrbVisible=([^;]+);/)[1];
 assert.match(guard,/!prophetVisual/);
 assert.match(guard,/!quranAnalytics/);
 assert.match(home,/data-nano-transparent=\{techOrbOnly\?/);
});

test("the speaking orb stays round and inside both canvas edges through rotation",async()=>{
 const {PerspectiveCamera,Vector3}=await import("three");
 const {fitOrbCamera}=await import("../app/lib/hudhud-orb-camera.ts");
 const camera=new PerspectiveCamera(39,1,.1,30);
 camera.position.z=4.35;
 camera.updateMatrixWorld();
 for(const [width,height] of [[414,740],[320,800],[844,300],[400,400],[390,760]]){
  fitOrbCamera(camera,width,height);
  // Bound the .995 shell with room for voice scaling and vertical drift.
  for(let angle=0;angle<Math.PI*2;angle+=Math.PI/90){
   const radius=1.08*Math.cos(angle),z=1.08*Math.sin(angle);
   const edge=new Vector3(radius,radius+.09,z).project(camera);
   assert.ok(Math.max(Math.abs(edge.x),Math.abs(edge.y))<1,`clipped at ${width}x${height}`);
  }
  const rim=new Vector3(1,1,0).project(camera);
  assert.ok(Math.abs(rim.x*width-rim.y*height)<1e-6);
  assert.ok(Math.abs(rim.x*width/Math.min(width,height)-.65)<.01);
 }
});

test("guest and member keep a single renderer above color and below the transport",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-dual-home.css");
 assert.equal(card.match(/<HudHudNanoOrb\b/g)?.length,1);
 assert.match(card,/if\(suspended\|\|hasReply\|\|heldColorCue/);
 assert.match(card,/currentSpeakerLabel!=="HudHud"/);
 assert.match(css,/\.hhFlight\{\s*position:absolute;inset:0;z-index:3/);
 assert.match(css,/\.hhTransport\{\s*position:absolute;z-index:10/);
 assert.match(css,/data-orb-mode=listening\]\{background:#fff/);
 const binding=read("app/components/hudhud-flight-binding.ts");
 assert.match(binding,/if\(kind==="tap"\)handle.click\(\)/);
 assert.match(binding,/e.detail>0/);
});
test("bookmark owns pause only for the same playing answer and uses existing consent paths",()=>{
 const hook=read("app/lib/use-hudhud-orb-presentation.ts");
 assert.match(hook,/resume=playing&&!paused/);
 assert.match(hook,/bookmark.current\?\.answer!==answer/);
 assert.match(hook,/bookmark.current\?\.resume&&paused/);
 assert.doesNotMatch(hook,/\.stop\(|setTimeout|SpeechRecognition|getUserMedia/);
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 assert.match(guest,/onOrbListen=\{dictation.ensureListening\}/);
 assert.match(member,/onOrbListen=\{\(\)=>\{\s*if\(bargeInActive\|\|listening\|\|recognition.current\|\|micPermission==="denied"\)return;[^}]+startRecognition\(true\)/);
 const player=read("app/lib/hudhud-ai-voice-player.ts");
 assert.match(player,/function prime\(\)\{\s*if\(playbackPaused\)return/);
 assert.match(player,/if\(!playbackPaused\)void player.play/);
 assert.match(player,/playbackPaused=true;freezeWatch/);
 assert.match(player,/playbackPaused=false;thawWatch/);
});
test("local colors precede search and leave the pending conversational choice intact",()=>{
 const before=(file,a,b)=>{
  const source=read(file);
  assert.ok(source.includes(a)&&source.indexOf(a)<source.indexOf(b),file);
 };
 // The guest submit may be a single statement or a block that clears the draft.
 const guest=read("app/search/SearchGuestLanding.tsx");
 const localColor=guest.indexOf('if(hudHudLiveColorCue(value)&&localCommands.current?.(value))');
 const submit=guest.match(/if\(value\.trim\(\)\)\s*\{?\s*onSubmit\(\)/);
 assert.ok(localColor>=0&&submit&&localColor<submit.index,"guest local color handled before remote submit");
 assert.match(guest,/if\(hudHudLiveColorCue\(value\)&&localCommands\.current\?\.\(value\)\)\{onValueChange\(""\);return\}/);
 before("app/lib/use-hudhud-guest-voice-caption.ts","hudHudLiveColorCue(full)","callbacks.current.onInterim?.(full)");
 before("app/search/SearchGuestHudHudHome.tsx","hudHudLiveColorCue(spokenQuestion)","hudHudResolveOfferedFollowup(pendingAssistantOffer.current");
 before("app/search/SearchMemberHome.tsx","hudHudLiveColorCue(text)","hudHudResolveOfferedFollowup(pendingAssistantOffer.current");
 before("app/search/SearchMemberHome.tsx","hudHudLiveColorCue(spoken)","yieldVoiceForUser(spoken)");
 before("app/hudhud/page.tsx","presentColor(message)","const globalDirective=");
});

test("calm measured voice and scoped co-brand layering; canonical night artwork",()=>{
 const living=read("app/search/hudhud-living.css"),ribbon=read("app/components/hudhud-voice-ribbon.css"),brand=read("app/brand-night-appearance.css");
 assert.ok(living.includes("opacity:calc(.42 * var(--hh-amplitude,0))"));
 assert.ok(living.includes(".hhPanes:has(>.hhArrival .hhArrivalCoBrand)>.hhFlight{z-index:9!important;pointer-events:none!important}"));
 assert.ok(ribbon.includes("opacity:min(.34,calc(.75 * var(--hvr-energy,0)))"));
 assert.ok(brand.includes('data-one-chrome="night"'));assert.ok(brand.includes("1shop-logo-night.svg"));assert.ok(brand.includes("1news-logo-night.svg"));
 assert.ok(read("public/assets/1news-logo-night.svg").includes('fill="#080d14"'));
 assert.ok(read("public/assets/1shop-logo-night.svg").includes("warmMask"));
 assert.ok(read("app/layout.tsx").includes('import "./brand-night-appearance.css"'));
});

import "./hudhud-home-celestial-depth.test.mjs";
