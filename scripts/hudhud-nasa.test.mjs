import test from "node:test";
import assert from "node:assert/strict";
import {createNasaPresentation,nasaCommand,nasaCommandDraft,isNasaPresentationTopic,isBroadSpaceExploration,hudHudBroadSpaceCaptionMatches,
 NASA_PREVIEW_MS,NASA_LOAD_TIMEOUT_MS,NASA_EXIT_MS,NASA_SOLAR_SYSTEM_URL} from "../app/lib/hudhud-nasa.ts";

function fixture(initial={},canRender=()=>true){
 let time=0,sequence=0,toggles=0;
 const tasks=new Map(),frames=[];
 const playback={session:"turn-1",owner:{answer:1},playing:true,paused:false,canPause:true,...initial};
 const model=createNasaPresentation({
  now:()=>time,later:(fn,ms)=>{const id=++sequence;tasks.set(id,{fn,at:time+ms});return id},cancel:id=>tasks.delete(id),
  playback:()=>playback,togglePause:()=>{toggles++;playback.paused=!playback.paused;playback.playing=!playback.paused},
  frame:expanded=>frames.push(expanded),exitMs:()=>NASA_EXIT_MS,canRender
 });
 const advance=ms=>{
  const until=time+ms;
  while(true){
   const next=[...tasks.entries()].sort((a,b)=>a[1].at-b[1].at)[0];
   if(!next||next[1].at>until)break;
   time=next[1].at;tasks.delete(next[0]);next[1].fn();
  }
  time=until;
 };
 const loaded=()=>model.loaded(model.snapshot().revision);
 return {model,advance,loaded,playback,frames,toggles:()=>toggles,tasks};
}

test("NASA commands open the native map without treating ordinary space questions as commands",()=>{
 for(const text of ["NASA map","space","Show me the NASA map!","Can you open space, please?","HudHud, bring up NASA Eyes","solar system"])
  assert.equal(nasaCommand(text),"open",text);
 assert.equal(nasaCommand("Expand the NASA map"),"expand");
 for(const text of ["Continue Presentation","resume the presentation","close the NASA map"])assert.equal(nasaCommand(text),"continue",text);
 for(const text of ["explain outer space","I need more storage space","don't open NASA","NASA map https://evil.example","show me office space","what is NASA?"])
  assert.equal(nasaCommand(text),null,text);
 assert.equal(new URL(NASA_SOLAR_SYSTEM_URL).origin,"https://eyes.nasa.gov");
 assert.ok(!NASA_SOLAR_SYSTEM_URL.includes("embed=true"));
});
test("only scientific topics offer a cameo; command drafts preserve voice playback",()=>{
 for(const text of ["Tell me about the solar system","How do planets orbit the sun?","NASA space exploration","The moon orbits the Earth."])
  assert.equal(isNasaPresentationTopic(text),true,text);
 for(const text of ["office space","movie stars","storage space on a Galaxy phone","Mars bar","Mercury poisoning"])
  assert.equal(isNasaPresentationTopic(text),false,text);
 for(const text of ["NASA","show me NASA","open spa","continue pres","expand NASA"])
  assert.equal(nasaCommandDraft(text),true,text);
 assert.equal(nasaCommandDraft("explain the solar system"),false);
});
test("the cameo lasts ten visible seconds after document load, without pausing a running story",()=>{
 const f=fixture();f.model.begin();f.advance(4000);
 assert.equal(f.model.snapshot().phase,"loading");
 f.loaded();f.advance(NASA_PREVIEW_MS-1);
 assert.equal(f.model.snapshot().phase,"preview");
 f.advance(1);assert.equal(f.model.snapshot().phase,"closing");
 assert.equal(f.model.snapshot().frame,true);
 f.advance(NASA_EXIT_MS);assert.equal(f.model.snapshot().phase,"off");
 assert.equal(f.model.snapshot().frame,false);assert.equal(f.toggles(),0);
});
test("background tabs and an independently paused story retain the remaining preview time",()=>{
 const f=fixture();f.model.begin();f.loaded();f.advance(3000);f.model.suspend(true);
 f.advance(60_000);assert.equal(f.model.snapshot().phase,"preview");
 f.model.suspend(false);f.advance(6999);assert.equal(f.model.snapshot().phase,"preview");
 f.advance(1);assert.equal(f.model.snapshot().phase,"closing");
});
test("expand holds playback once and Continue resumes within the same user gesture for Safari",()=>{
 const f=fixture();f.model.begin();f.loaded();f.advance(2000);
 f.model.expand();f.model.expand();f.advance(60_000);
 assert.equal(f.model.snapshot().expanded,true);assert.equal(f.model.snapshot().phase,"preview");
 assert.equal(f.playback.paused,true);assert.equal(f.toggles(),1);
 f.model.close();assert.equal(f.toggles(),2);f.model.close();f.advance(NASA_EXIT_MS-1);assert.equal(f.toggles(),2);
 f.advance(1);assert.equal(f.playback.playing,true);assert.equal(f.toggles(),2);
 assert.deepEqual(f.frames,[true,false]);assert.equal(f.tasks.size,0);
});
test("a pause that existed before expansion stays paused when the map closes",()=>{
 const f=fixture({paused:true,playing:false});f.model.begin();f.loaded();f.model.expand();f.model.close();f.advance(NASA_EXIT_MS);
 assert.equal(f.toggles(),0);assert.equal(f.playback.paused,true);
});
test("new answers and new sessions cannot be resumed by stale Continue callbacks",()=>{
 for(const changed of [{session:"turn-2"},{owner:{answer:2}}]){
  const f=fixture();f.model.begin();f.loaded();f.model.expand();
  Object.assign(f.playback,changed);f.model.close();f.advance(NASA_EXIT_MS);
  assert.equal(f.toggles(),1);
 }
 const f=fixture();f.model.begin();f.loaded();f.model.expand();f.model.reset();f.advance(20_000);
 assert.equal(f.toggles(),1);assert.equal(f.model.snapshot().phase,"off");assert.equal(f.tasks.size,0);
});
test("loading has a bounded failure path and a failed frame is not recreated during exit",()=>{
 const f=fixture();f.model.begin();f.advance(NASA_LOAD_TIMEOUT_MS);
 assert.equal(f.model.snapshot().phase,"failed");assert.equal(f.model.snapshot().frame,false);
 f.model.close();assert.equal(f.model.snapshot().frame,false);f.advance(NASA_EXIT_MS);
 assert.equal(f.model.snapshot().phase,"off");assert.equal(f.toggles(),0);
});
test("late load events after a retry or session reset cannot revive an old map",()=>{
 const f=fixture();f.model.begin();const old=f.model.snapshot().revision;
 f.model.failed(old);f.model.retry();const current=f.model.snapshot().revision;
 f.model.loaded(old);assert.equal(f.model.snapshot().phase,"loading");
 f.model.loaded(current);assert.equal(f.model.snapshot().phase,"preview");
 f.model.reset();f.model.loaded(current);assert.equal(f.model.snapshot().phase,"off");
});
test("reduced motion and low-data offers do not load NASA until a deliberate action",()=>{
 const f=fixture();f.model.begin(false);
 assert.equal(f.model.snapshot().phase,"offer");assert.equal(f.model.snapshot().frame,false);
 f.model.expand();assert.equal(f.model.snapshot().phase,"loading");assert.equal(f.model.snapshot().frame,true);
 f.advance(NASA_LOAD_TIMEOUT_MS);assert.equal(f.model.snapshot().phase,"failed");
 f.advance(60_000);assert.equal(f.model.snapshot().phase,"failed");
 f.model.close();f.advance(NASA_EXIT_MS);assert.equal(f.toggles(),2);
});
test("browsers without 3D support offer a bounded fallback and preserve Continue",()=>{
 const f=fixture({},()=>false);f.model.begin();
 assert.equal(f.model.snapshot().phase,"unavailable");assert.equal(f.model.snapshot().frame,false);
 f.advance(NASA_PREVIEW_MS);assert.equal(f.model.snapshot().phase,"closing");f.advance(NASA_EXIT_MS);
 assert.equal(f.model.snapshot().phase,"off");assert.equal(f.toggles(),0);
 f.model.begin();f.model.expand();f.advance(60_000);
 assert.equal(f.model.snapshot().phase,"unavailable");assert.equal(f.playback.paused,true);
 f.model.close();assert.equal(f.playback.paused,false);f.advance(NASA_EXIT_MS);
 assert.equal(f.toggles(),2);assert.equal(f.tasks.size,0);
});

test("broad astronomy discovery requires a complete scientific intent",()=>{
 for(const q of ["show me space","explore outer space","space exploration","exploring space","HudHud, show me space","Could you please explore space in 3D?","Tell me about outer space","outer space","show me space and the planets"])assert.equal(isBroadSpaceExploration(q),true,q);
 for(const q of ["show me space heaters","explore space saving furniture","show me space station models for kids","space exploration game","show me space-themed wallpaper","explore space tourism prices","show me office space","show me my space","show me space without images","show me space no images","show me space for our private account","show me space @example.com","show me space text-only","space exploration movie","show me space heater reviews"])assert.equal(isBroadSpaceExploration(q),false,q);
});

test("broad astronomy caption evidence rejects generic labels, products and substitutes",()=>{
 for(const title of ["Astronaut on a spacewalk outside the ISS","Solar system planets","Orion nebula photographed by Hubble","Milky Way over the horizon","Andromeda galaxy","Saturn's rings","Earth from space","James Webb Space Telescope image","Mars rover on the surface","Spiral galaxy in deep space"])assert.equal(hudHudBroadSpaceCaptionMatches(title),true,title);
 for(const title of ["Space heater on sale","Planet Fitness gym","Galaxy S26 smartphone","Office space for rent","Orbit chewing gum","Astronaut costume for kids","Solar system wallpaper","Mars rover toy model","Galaxy gaming logo","Space exploration game","Planet","Space","Galaxy","Orbit",""])assert.equal(hudHudBroadSpaceCaptionMatches(title),false,title);
});
