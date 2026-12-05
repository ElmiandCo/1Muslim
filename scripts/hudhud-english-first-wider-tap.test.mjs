import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudLanguage,hudHudRecognitionLang,setHudHudLanguage} from "../app/lib/hudhud-language-preference.ts";
import {hudHudConversationalWelcome} from "../app/lib/hudhud-conversational-welcome.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("HudHud defaults to English on first visit and preserves a deliberate Arabic selection",()=>{
 assert.equal(hudHudLanguage(),"en");
 assert.equal(hudHudRecognitionLang(),"en-US");
 const oldWin=globalThis.window,oldStore=globalThis.localStorage,oldEvent=globalThis.CustomEvent;
 const data=new Map();
 try{
  globalThis.window={dispatchEvent:()=>{}};
  globalThis.localStorage={getItem:key=>data.get(key)??null,setItem:(key,v)=>data.set(key,v)};
  globalThis.CustomEvent=class{constructor(type){this.type=type}};
  assert.equal(hudHudLanguage(),"en","unset preference must default English");
  data.set("1muslim:hudhud:language","ar");
  assert.equal(hudHudLanguage(),"ar");assert.equal(hudHudRecognitionLang(),"ar-SA");
  data.set("1muslim:hudhud:language","auto");
  assert.equal(hudHudLanguage(),"auto","explicit Automatic stays available");
  setHudHudLanguage("en");assert.equal(hudHudLanguage(),"en");
 }finally{
  globalThis.window=oldWin;globalThis.localStorage=oldStore;globalThis.CustomEvent=oldEvent;
 }
 assert.match(hudHudConversationalWelcome("Elmi",null,1800000000000),/^Hello! As-salamu alaykum/);
});

test("English starts both Home experiences and server replies, Arabic remains available on request",()=>{
 const guest=read("app/search/SearchGuestHudHudHome.tsx"),member=read("app/search/SearchMemberHome.tsx");
 const api=read("app/api/discover/ask/route.ts");
 const settings=read("app/settings/SettingsHudHudCenter.tsx");
 const composer=read("app/search/HudHudMessengerComposer.tsx");
 assert.match(guest,/introText="Hello! As-salamu alaykum/);
 assert.match(member,/introText="Hello! As-salamu alaykum/);
 assert.match(api,/body\?\.responseLanguage==="auto"\?"auto":"en"/);
 assert.match(settings,/useState<HudHudLanguage>\("en"\)/);
 assert.match(composer,/useState<HudHudLanguage>\("en"\)/);
 assert.match(settings,/<option value="ar">/);
 assert.match(guest,/setHudHudLanguage\(languageCommand\)/);
});

test("the existing microphone receives lower-strip taps without stealing interactive controls",()=>{
 const guest=read("app/search/SearchGuestHudHudHome.tsx"),stage=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-guest-live-voice.css");
 assert.match(guest,/onCommandCenterTap=\{activateCommandMic\}/);
 assert.match(guest,/onClick=\{activateCommandMic\}/);
 assert.match(guest,/!line&&!thinking&&!error&&!dictation\.active&&/);
 assert.match(stage,/\.shcSpeechShelf,\.shcCommandResizeHandle/);
 assert.doesNotMatch(stage,/\.shcSpeechShelf,\.shcMessengerComposer/);
 assert.match(css,/\.dsGuestExtendedTalkSurface\{/);
 assert.match(css,/position:absolute;left:0;right:0;top:100%;z-index:4/);
 assert.match(css,/height:clamp\(43px,6svh,59px\)/);
 assert.match(css,/\.smhExplore\{/);
});
