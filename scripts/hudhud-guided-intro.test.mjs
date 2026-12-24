import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {guidedIntroCue,guidedIntroSpoken,GUIDED_INTRO_BEATS} from "../app/search/hudhud-guided-intro.ts";
import {HOME_ENTRY_WELCOME,HOME_ENTRY_STORIES_WELCOME} from "../app/search/hudhud-entry.ts";
import {welcomeDemo} from "../app/lib/hudhud-conversational-welcome.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("all three authorized greetings own the same ordered, speech-synchronized beats",()=>{
 for(const script of [HOME_ENTRY_WELCOME,HOME_ENTRY_STORIES_WELCOME,welcomeDemo]){
  let last=-1;
  for(const beat of GUIDED_INTRO_BEATS){
   const at=script.indexOf(beat.anchor);assert.ok(at>last,beat.id);last=at;
   assert.equal(guidedIntroCue(script,at,true)?.id,beat.id);
   assert.equal(guidedIntroCue(script,at,false),null);
   assert.equal(guidedIntroSpoken(script,at,beat),"");
  }
 }
 assert.equal(guidedIntroCue("Tell me about 1Shop and PuLsE",100,true),null);
});
test("real feature preview is owned by the welcome, not a timer or extra narrator",()=>{
 const view=read("app/search/HudHudGuidedIntro.tsx"),card=read("app/search/SearchHudHudCardStack.tsx"),css=read("app/search/hudhud-guided-intro.css");
 assert.match(card,/guidedIntroCue\(welcomeText,welcomeChars,welcomeActive\)/);
 assert.match(card,/!guided&&dual&&techOrbVisible/);
 assert.match(view,/useHudHudShopResults\("shop for prayer mats"/);
 assert.match(view,/HomeEntryGameLens/);assert.match(view,/NASA_SOLAR_SYSTEM_URL/);
 assert.match(view,/community-posts\?pulse=1&post_type=pulse&limit=8/);
 assert.match(view,/homePulseDiscovery/);assert.match(view,/QuietVerse/);
 assert.match(view,/img.decode\(\)/);assert.match(view,/controller.abort\(\)/);
 assert.match(view,/data-guided-dock="true"/);
 assert.match(css,/data-guided-intro=true/);
 assert.doesNotMatch(view,/getUserMedia|SpeechRecognition|\/api\/discover\/ask|\/api\/community-posts.*method:/);
});

test("news uses published editorial records and web demo requests strict filtered results",()=>{const view=read("app/search/HudHudGuidedIntro.tsx"),route=read("app/api/web-search/route.ts"),server=read("lib/server/one-muslim-web-search.ts");assert.match(view,/eq\("status","published"\)/);assert.match(view,/eq\("published",true\)/);assert.match(view,/filter=halal/);assert.match(route,/get\("filter"\)==="halal"/);assert.match(server,/strict\?"strict":"moderate"/);assert.match(server,/strict\?"strict:":"moderate:"/);});
