import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HUDHUD_PROPHET_NAMES,hudHudProphetVisual} from "../app/lib/hudhud-prophet-visual.ts";

const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("all 25 requested Arabic names and appropriate honorifics remain first party",()=>{
 const expected="آدم إدريس نوح هود صالح إبراهيم لوط إسماعيل إسحاق يعقوب يوسف أيوب شعيب موسى هارون ذو_الكفل داود سليمان إلياس اليسع يونس زكريا يحيى عيسى محمد".split(" ").map(name=>name.replace("_"," "));
 assert.deepEqual(HUDHUD_PROPHET_NAMES.map(name=>name.arabic),expected);
 assert.equal(HUDHUD_PROPHET_NAMES.at(-1)?.honorific,"صلى الله عليه وسلم");
 assert.ok(HUDHUD_PROPHET_NAMES.slice(0,-1).every(name=>name.honorific==="عليه السلام"));
 for(const name of HUDHUD_PROPHET_NAMES)
  assert.equal(hudHudProphetVisual("النبي "+name.arabic)?.arabic,name.arabic);
});

test("Solomon switches to David at the spoken mention; ordinary Solomon Islands has no prophetic portrait rule",()=>{
 assert.equal(hudHudProphetVisual("Tell me about Prophet Solomon")?.arabic,"سليمان");
 const speech="Prophet Sulayman taught wisely. Prophet Dawud praised Allah.";
 assert.equal(hudHudProphetVisual("The prophets",speech,8)?.arabic,"سليمان");
 assert.equal(hudHudProphetVisual("The prophets",speech,speech.indexOf("Dawud")+3)?.arabic,"داود");
 assert.equal(hudHudProphetVisual("Solomon Islands travel"),null);
 assert.equal(hudHudProphetVisual("I have a job today"),null);
 assert.equal(hudHudProphetVisual("Prophet Ayyub")?.arabic,"أيوب");
});

test("production Home gates recognized greeting echo before any transcript or search and hides every alternate media layer",()=>{
 const home=source("app/search/SearchMemberHome.tsx");
 const result=home.slice(home.indexOf("rec.onresult=event=>{"),home.indexOf("rec.onerror=event=>{"));
 assert.ok(result.indexOf("suppressHudHudGreetingResult(")<result.indexOf("setLiveTranscript(spoken)"));
 assert.ok(result.indexOf("suppressHudHudGreetingResult(")<result.indexOf("yieldVoiceForUser(spoken)"));
 assert.match(result,/consumed=total;spoken="";unfinishedVoice\.current=""/);
 assert.match(home,/if\(startupGreeting\)beginHudHudGreeting\(greetingGuard\.current,text\)/);
 assert.match(home,/document\.addEventListener\("pointerdown",interruptGreeting,true\)/);
 assert.match(home,/!greetingGuard\.current\.active&&/);
 const calligraphy=source("app/components/hudhud-prophet-calligraphy.css");
 assert.match(calligraphy,/data-prophet-active="true"\]>:not\(\.hudhudProphetCalligraphy\)/);
 assert.match(calligraphy,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(source("app/components/HudHudLayeredPresentation.tsx"),/data-prophet-active=\{prophetVisual\?"true":"false"\}/);
 assert.match(source("app/search/SearchHudHudCardStack.tsx"),/data-prophet-active=\{prophetVisual\?"true":"false"\}/);
});

test("guest and member Explore mask old photos immediately and skip prophet image searches",()=>{
 const rails=source("app/search/SearchFeatureRails.tsx");
 assert.match(rails,/const currentQuery=editorial\?\(isHudHudSceneQuestion\(query\)\?"":query.trim\(\)\):\(query.trim\(\)\|\|lastQuery\)/);
 assert.match(rails,/const prophetQuery=Boolean\(hudHudProphetVisual\(currentQuery\)\)/);
 assert.ok(rails.indexOf("if(prophetQuery){setSearchedPhotos([]);return}")<rails.indexOf('void fetch("/api/web-search/images?q="'));
 assert.match(rails,/if\(prophetQuery\)\{setSearchedPhotos\(\[\]\);return\}/);
 assert.match(rails,/const photos=useMemo\(\(\)=>prophetQuery\?\[\]:/);
 assert.match(rails,/\{!prophetQuery&&deepWatchCard\}/);
 assert.match(source("app/search/SearchGuestLanding.tsx"),/SearchFeatureRails layout="editorial" query=\{publicTopic\}/);
 assert.match(source("app/search/SearchMemberHome.tsx"),/SearchFeatureRails layout="editorial" query=\{request\?\.mode==="chat"\?"":request\?\.query\|\|""\}/);
 const results=source("app/search/SearchHomeTopResults.tsx");
 assert.match(results,/const prophetQuery=Boolean\(hudHudProphetVisual\(query\)\)/);
 assert.match(results,/item\.thumbnailUrl&&!prophetQuery\?<img/);
});
