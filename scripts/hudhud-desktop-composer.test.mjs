import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudQuietInterrupt,hudHudVoiceSearchQuery} from "../app/lib/hudhud-voice-turn.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("standalone wake controls never become a search",()=>{
 for(const words of ["Hey","HudHud","Hey HudHud","wake up","HudHud wake up","are you listening?","stand by","standby mode","wait"]){
  assert.equal(hudHudQuietInterrupt(words),true,words);
  assert.equal(hudHudVoiceSearchQuery(words),"",words);
 }
 assert.equal(hudHudQuietInterrupt("Are you listening to the news?"),false);
 assert.equal(hudHudQuietInterrupt("wake up early for school"),false);
});
test("composer has one launcher label, a real send action, and a companion for profile or image",()=>{
 const member=read("app/search/SearchMemberHome.tsx"),card=read("app/search/HudHudCardComposer.tsx"),css=read("app/search/hudhud-card-composer.css");
 assert.ok(member.includes("!composerOpen&&!title&&!manualDraft"));
 assert.ok(member.includes('placeholder={composerOpen?"Writing in HudHud…":'));
 assert.ok(member.includes('className="smhCompanionComposer"'));
 assert.ok(card.includes("<span>Send</span>"));
 // The newer explicit local draft control does not enable a second recognizer.
 assert.ok(card.includes('className="hhInlineComposeMic"')&&card.includes('aria-pressed={dictating}'));
 assert.ok(card.includes('if(!listening)onMicrophone()')&&card.includes('!dictationIntent.current'));
 assert.doesNotMatch(card,/getUserMedia|SpeechRecognition|MediaRecorder/);
 assert.ok(card.indexOf('className="hhInlineComposeCount"')<card.indexOf('className="hhInlineComposeSend"'));
 assert.ok(card.includes('className="hhInlineComposeInterim"')&&card.includes('followSpeech.current'));
 assert.ok(css.includes('justify-content:space-between;padding:0 18px')&&css.includes('overflow-y:auto;overflow-wrap:anywhere'));
 assert.ok(css.includes("border-radius:999px"));
 assert.ok(css.includes("hover:hover")&&css.includes("pointer:fine"));
});
test("desktop swapped controls are assigned to logical panes",()=>{
 const css=read("app/search/hudhud-dual-media.css"),camera=read("app/search/hudhud-pane-camera.ts");
 assert.ok(css.includes(".hhPanes[data-media-pane=bottom]>.hhMicTools.hhTransport{grid-area:1/1/2/2!important}"));
 assert.ok(css.includes(".hhPanes[data-media-pane=bottom]>.hhPresentationTools.hhTransport{grid-area:1/3/2/4!important}"));
 assert.ok(css.includes(".hhPanes[data-media-pane=bottom]>.hhCaptionSky{grid-area:1/1/2/2!important}"));
 assert.ok(camera.includes("if(!desktop.matches&&pane"));
});
