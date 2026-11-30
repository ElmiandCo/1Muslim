import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const intro=read("app/preview/shutdown/HudHudShutdownScene.tsx");
const player=read("app/lib/hudhud-ai-voice-player.ts");
const signedIn=read("app/search/SearchMemberHome.tsx");
const hudHud=read("app/hudhud/page.tsx");
const endpoint=read("app/api/hudhud/speech/route.ts");

test("guest/login introduction uses precisely the same HudHud AI voice service as signed-in",()=>{
 assert.match(intro,/createHudHudAiVoicePlayer\(\{allowNativeFallback:false\}\)/);
 assert.match(intro,/voicePlayer\(\)\.play\(voiceLine/);
 assert.match(intro,/voicePlayer\(\)\.prime\(\)/);
 assert.match(signedIn,/createHudHudAiVoicePlayer/);
 assert.match(hudHud,/createHudHudAiVoicePlayer/);
 assert.match(player,/fetch\("\/api\/hudhud\/speech"/);
 assert.match(endpoint,/voice:"marin"/);
 assert.doesNotMatch(intro,/new SpeechSynthesisUtterance|speechSynthesis\.speak/);
});

test("when cloud TTS fails, entrance refuses device voice and prompts Tap to hear",()=>{
 assert.match(player,/export type HudHudAiVoicePlayerOptions=\{allowNativeFallback\?:boolean\}/);
 assert.match(player,/allowNativeFallback=options\.allowNativeFallback!==false/);
 assert.match(player,/if\(!allowNativeFallback\|\|typeof window==="undefined"/);
 assert.match(intro,/setVoiceStatus\(played\?"ready":"needs-tap"\)/);
 assert.match(intro,/Tap to hear/);
 assert.match(intro,/Stop audio/);
 assert.match(intro,/setHudHudVoiceEnabled\(true\)/);
 assert.match(player,/const postVoice=\(text:string,signal:AbortSignal,stream:boolean\)=>fetch/);
});

test("existing signed-in voice retains its default native fallback when cloud TTS is down",()=>{
 assert.match(player,/options:HudHudAiVoicePlayerOptions=\{\}/);
 assert.match(player,/return epoch===turn\?await playMp3\(text,turn,onStart,events\):false/);
 assert.match(player,/function nativeSpeak\(/);
 assert.match(signedIn,/createHudHudAiVoicePlayer\(\)/);
});
