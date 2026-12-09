import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudQuietInterrupt,hudHudVoiceSlideStep,hudHudVoiceSearchQuery,hudHudVoiceCommitPending} from "../app/lib/hudhud-voice-turn.ts";
import {hudHudLanguageCommand,hudHudLanguageAck,hudHudRecognitionLang,setHudHudLanguage,hudHudLanguage,HUDHUD_LANGUAGE_EVENT} from "../app/lib/hudhud-language-preference.ts";
const file=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("wait once, twice, thrice and HudHud itself stop silently",()=>{
 for(const word of ["wait","Wait wait","wait, wait, wait!","HudHud","Hey HudHud","HudHud wait","stop right there","hold on","pause"]){
  assert.equal(hudHudQuietInterrupt(word),true,word);
  assert.equal(hudHudVoiceSearchQuery(word),"",word);
 }
 for(const word of ["Wait for the next episode","Tell me when to wait","What is HudHud?"]){
  assert.equal(hudHudQuietInterrupt(word),false,word);
 }
});
test("back and forward move a SINGLE actual presentation slide, no AI turn",()=>{
 for(const word of ["go back","back","previous slide","HudHud go back","go back one slide","go to the last slide"]){
  assert.equal(hudHudVoiceSlideStep(word),-1,word);
  assert.equal(hudHudVoiceSearchQuery(word),"",word);
 }
 for(const word of ["next slide","go forward","next","HudHud next slide"]){
  assert.equal(hudHudVoiceSlideStep(word),1,word);
  assert.equal(hudHudVoiceSearchQuery(word),"",word);
 }
 assert.equal(hudHudVoiceSlideStep("Why did the gorilla go back?"),null);
});
test("verbose speech stays outside the search field until a real query emerges",()=>{
 const unfinished="Okay, and so I was just talking and thinking about other things";
 assert.equal(hudHudVoiceSearchQuery(unfinished),"");
 assert.equal(hudHudVoiceSearchQuery("um, and, well, okay"),"");
 assert.equal(hudHudVoiceSearchQuery("But actually, what I want to see right now is how to fight against a gorilla"),"how to fight against a gorilla");
 assert.equal(hudHudVoiceSearchQuery("And we're discussing the slides but my actual question is why do gorillas pound their chests"),"why do gorillas pound their chests");
 assert.equal(hudHudVoiceSearchQuery("HudHud, tell me about pandas"),"tell me about pandas");
 assert.equal(hudHudVoiceSearchQuery("how are rainbows formed"),"how are rainbows formed");
 assert.equal(hudHudVoiceSearchQuery("gorillas"),"gorillas");
 assert.equal(hudHudVoiceSearchQuery("yes"),"");
 assert.equal(hudHudVoiceSearchQuery("how do bees work and"),"");
});
test("existing speech barge-in, search and slide controls use the safe intent filter",()=>{
 const hook=file("app/lib/use-hudhud-barge-in.ts");
 const home=file("app/search/SearchMemberHome.tsx");
 const full=file("app/hudhud/page.tsx");
 const stage=file("app/components/HudHudLayeredPresentation.tsx");
 assert.match(hook,/hudHudQuietInterrupt\(heard\)/);
 assert.match(hook,/hudHudVoiceSlideStep\(heard\)/);
 assert.match(home,/hudHudSpeechDecision\(followed\)/);
 assert.match(home,/hudHudQuietInterrupt\(words\)/);
 assert.match(home,/hudHudVoiceSlideStep\(utterance\|\|words\)/);
 assert.match(full,/hudHudVoiceSearchQuery\(normalized\)/);
 assert.match(full,/hudHudQuietInterrupt\(words\)/);
 assert.match(stage,/onPointerDownCapture=\{revealTransport\}/);
 assert.match(stage,/hldSlideNavigator/);
});

test("human wake-ups interrupt immediately without turning into a search",()=>{
 for(const word of ["Hey hey","Hey, hey, hey!","Excuse me HudHud",
  "HudHud listen","Wait a minute","Stop talking","I need to interrupt"]){
  assert.equal(hudHudQuietInterrupt(word),true,word);
  assert.equal(hudHudVoiceSearchQuery(word),"",word);
 }
 for(const phrase of ["Tell me why people say hey hey in music",
  "What does please listen mean?","How did the person stop talking?"]){
  assert.equal(hudHudQuietInterrupt(phrase),false,phrase);
 }
});
test("a newly named subject takes the floor after the abandoned old topic",()=>{
 for(const [raw,want] of [
  ["Hey hey hey, show me photos of black holes","show me photos of black holes"],
  ["Forget the Higgs boson. Now show me pictures of elephants","show me pictures of elephants"],
  ["Now show me pictures of giraffes","show me pictures of giraffes"],
  ["Switch to photos of cheetahs","photos of cheetahs"],
  ["I want pictures of cats","show me pictures of cats"],
  ["Submit this: show me pictures of bees","show me pictures of bees"],
  ["Wait wait wait, show me real images of dogs","show me real images of dogs"],
  ["Excuse me HudHud, tell me about galaxies","tell me about galaxies"],
 ]){
  assert.equal(hudHudVoiceSearchQuery(raw),want,raw);
 }
});
test("submit this requires an actual pending query; don't send a fake query",()=>{
 for(const text of ["submit this","send it","HudHud submit this","search now"]){
  assert.equal(hudHudVoiceSearchQuery(text),"",text);
 }
 assert.equal(hudHudVoiceCommitPending("Submit this","Show me images of wolves"),
  "Show me images of wolves");
 assert.equal(hudHudVoiceCommitPending("HudHud submit this","What is a Higgs boson?"),
  "What is a Higgs boson");
 assert.equal(hudHudVoiceCommitPending("Go back","show me cats"),"");
 assert.equal(hudHudVoiceCommitPending("submit this","wait wait"),"");
 assert.equal(hudHudVoiceCommitPending("submit this",""),"");
});

test("explicit long topic switches are accepted without using the old response",()=>{
 assert.equal(hudHudVoiceSearchQuery("Let's move on to the history of the great pyramids of Giza"),
  "tell me about the history of the great pyramids of Giza");
 assert.equal(hudHudVoiceSearchQuery("Switch to the evolution of large mammals in Africa"),
  "tell me about the evolution of large mammals in Africa");
 assert.equal(hudHudVoiceSearchQuery("The history of large mammals in Africa is quite interesting"),"");
 assert.equal(hudHudVoiceSearchQuery("Switch to my password and address"),"");
 assert.equal(hudHudVoiceSearchQuery("Move on to how stars are formed"),"how stars are formed");
});

test("English/Arabic language switches are local settings, not billable searches",()=>{
 for(const utterance of ["Do you know how to speak Arabic?","Hey can you speak Arabic?","Switch to Arabic",
  "Arabic please","هل تستطيع التحدث بالعربية؟","تكلم بالعربية"]){
  assert.equal(hudHudLanguageCommand(utterance),"ar",utterance);
 }
 for(const utterance of ["Let's go back to English","Speak English","هل يمكنك التحدث بالإنجليزية؟","ارجع للإنجليزية"]){
  assert.equal(hudHudLanguageCommand(utterance),"en",utterance);
 }
 assert.equal(hudHudLanguageCommand("Enable automatic language mode"),"auto");
 for(const question of ["How do I learn Arabic?","History of Arabic calligraphy","What is English grammar?"]){
  assert.equal(hudHudLanguageCommand(question),null,question);
 }
 assert.match(hudHudLanguageAck("ar"),/العربية/u);
 const key="1muslim:hudhud:language", events=[];
 const originalWindow=globalThis.window,originalStorage=globalThis.localStorage,originalEvent=globalThis.CustomEvent;
 const storage=new Map();
 try{
  globalThis.window={dispatchEvent:e=>events.push(e.type)};
  globalThis.localStorage={getItem:x=>storage.get(x)??null,setItem:(x,v)=>storage.set(x,v)};
  globalThis.CustomEvent=class{constructor(type){this.type=type}};
  assert.equal(hudHudLanguage(),"en");
  assert.equal(hudHudRecognitionLang(),"en-US");
  setHudHudLanguage("ar");assert.equal(hudHudLanguage(),"ar");assert.equal(hudHudRecognitionLang(),"ar-SA");
  setHudHudLanguage("en");assert.equal(hudHudRecognitionLang(),"en-US");
  assert.deepEqual(events,[HUDHUD_LANGUAGE_EVENT,HUDHUD_LANGUAGE_EVENT]);
  assert.equal(storage.get(key),"en");
 }finally{globalThis.window=originalWindow;globalThis.localStorage=originalStorage;globalThis.CustomEvent=originalEvent}
});
test("both guest and member Home wire local language commands to one voice engine",()=>{
 assert.match(file("app/lib/use-hudhud-guest-voice-caption.ts"),/hudHudRecognitionLang\(\)/);
 assert.match(file("app/lib/use-hudhud-guest-voice-caption.ts"),/onLanguageCommand/);
 assert.match(file("app/search/SearchGuestHudHudHome.tsx"),/languageReply/);
 assert.match(file("app/search/SearchMemberHome.tsx"),/handleLanguageSwitch\(raw\)/);
 assert.match(file("app/search/SearchMemberHome.tsx"),/hudHudRecognitionLang\(\)/);
 assert.match(file("app/settings/SettingsHudHudCenter.tsx"),/setHudHudLanguage/);
 assert.match(file("app/api/discover/ask/route.ts"),/Modern Standard Arabic/);
});
test("Arabic pause commands interrupt locally and informational questions stay intact",()=>{
 for(const s of ["توقف","يا هدهد انتظر","لحظة"])assert.equal(hudHudQuietInterrupt(s),true);
 assert.equal(hudHudQuietInterrupt("متى توقف المطر؟"),false);
});
