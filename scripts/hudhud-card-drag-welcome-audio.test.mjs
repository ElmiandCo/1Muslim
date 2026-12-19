import "./hudhud-media-gestures.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudElapsedWelcome,hudHudConversationalWelcome} from "../app/lib/hudhud-conversational-welcome.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("HudHud speaks conversationally without inventing a previous visit or a hardware test",()=>{
 const now=1_800_000_000_000;
 assert.equal(hudHudElapsedWelcome(null,now),"");
 assert.equal(hudHudElapsedWelcome(now+100000,now),"");
 assert.match(hudHudElapsedWelcome(now-3.2*86400000,now),/about 3 days/);
 const first=hudHudConversationalWelcome("Amina Ibrahim",null,now);
 assert.match(first,/Amina/);
 assert.doesNotMatch(first,/days since|about \d+ days|I checked your microphone|I can hear you/i);
 assert.match(first,/As-salamu alaykum/);
 assert.doesNotMatch(first,/improved our voice|voice system|we've made the presentation cards more flexible/i);
 const greetings=Array.from({length:6},(_,day)=>
  hudHudConversationalWelcome("Amina Ibrahim",null,now+day*86400000));
 assert.equal(new Set(greetings).size,6,"rotate greetings instead of repeating one announcement");
 assert.ok(greetings.some(s=>/MashaAllah/i.test(s)),"MashaAllah is a sometimes-greeting, not a constant refrain");
 const returning=hudHudConversationalWelcome("Abdi",now-3*86400000,now);
 assert.match(returning,/3 days/);
 assert.equal(returning.split("As-salamu alaykum").length,2);
});
test("HudHud preserves multilingual names and limits them to 28 Unicode characters",()=>{
 const now=1_800_000_000_000;
 for(const [name,expected] of [
  ["Ame\u0301lie Laurent","Amélie"],
  ["مُحَمَّد علي","مُحَمَّد"],
  ["O’Connor Smith","O’Connor"],
  ["<Amina>","Amina"],
  ["𐐀".repeat(29),"𐐀".repeat(28)]
 ]) assert.ok(hudHudConversationalWelcome(name,null,now).includes(", "+expected+"."),name);
});
test("Companion drag hooks stay disabled on Home while fixed photo permits slide swipes without recording audio",()=>{
 const hook=read("app/components/useHudHudCardPositions.ts");
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 const homeCss=read("app/search/search-hudhud-cards.css");
 assert.match(hook,/onPointerDown:start,onPointerMove:move,onPointerUp:finish/);
 assert.match(hook,/onPointerCancel:finish,onKeyDown:key/);
 assert.match(hook,/localStorage\.setItem\(storage/);
 assert.match(hook,/ResizeObserver/);
 assert.match(hook,/ArrowLeft/);
 assert.match(hook,/Escape/);
 assert.doesNotMatch(hook,/fetch\(|getUserMedia|MediaRecorder/);
 assert.match(stage,/cardDrag\?:HudHudCardPositions/);
 assert.match(stage,/drag\.gripProps\("media"\)/);
 assert.match(stage,/drag\.gripProps\("text"\)/);
 assert.match(stage,/onTouchEnd=\{touchFinish\}/);
 // Exercise the mounted handler's two ordered Home branches rather than a
 // particular nesting style. An independent visual swipe must not also seek narration.
 const start=stage.indexOf("    if(staticHomeMedia&&independentTrack&&independentEntries.length>1){");
 const end=stage.indexOf('    if((event.target as HTMLElement).closest(".hldMedia")',start);
 assert.ok(start>=0&&end>start);
 const run=new Function("staticHomeMedia","independentTrack","independentEntries","currentVisualId","dx","chooseVisual","go",stage.slice(start,end));
 const entries=[{id:"a"},{id:"b"},{id:"c"}];
 const verify=(home,independent,id,dx,expected,items=entries)=>{
  const calls=[];run(home,independent,items,id,dx,item=>calls.push(["visual",item.id]),step=>calls.push(["scene",step]));
  assert.deepEqual(calls,expected);
 };
 verify(true,true,"b",-80,[["visual","c"]]);
 verify(true,true,"b",80,[["visual","a"]]);
 verify(true,true,"c",-80,[["visual","c"]]);
 verify(true,true,"a",80,[["visual","a"]]);
 verify(true,true,"missing",-80,[["visual","a"]]);
 verify(true,false,"b",-80,[["scene",1]]);
 verify(true,true,"a",80,[["scene",-1]],[entries[0]]);
 verify(false,true,"b",-80,[]);
 assert.match(stage,/className="hldSlideNavigator"/);
 assert.match(stage,/hldInlinePhoto/);
 assert.match(home,/cardDrag=\{drag\}/);
 assert.match(home,/drag\.style\("media"\)/);
 assert.match(home,/drag\.style\("text"\)/);
 assert.match(css,/touch-action:none!important/);
 assert.match(css,/data-card-dragged="true"/);
 assert.match(homeCss,/shcWelcomeCopy/);
});
test("A single greeting uses real streamed voice timing and fading end, not multiple clicking clips",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const player=read("app/lib/hudhud-ai-voice-player.ts");
 assert.match(home,/hudHudConversationalWelcome\(nameOf\(member\),lastVisitAt\.current\)/);
 assert.match(home,/setWelcomeChars\(approximateStoryWordChar\(text,elapsed,duration\)\)/);
 assert.match(home,/welcomeText=\{welcomeText\}/);
 assert.match(home,/welcomeActive=\{welcomeActive\}/);
 assert.match(home,/lastVisitAt\.current/);
 assert.match(home,/onProgress\?\{onProgress,onBoundary:startupGreeting\?index=>/);
 assert.match(player,/const endFadeFrom=Math\.max/);
 assert.match(player,/output\.gain\.linearRampToValueAtTime\(\.0001,nextAt\)/);
 assert.match(player,/retiring\.gain\.linearRampToValueAtTime\(0,now\+\.028\)/);
});
