import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HUDHUD_BARGE_IN_RETRY_CAP_MS,hudHudBargeInMustStop,hudHudBargeInRetryDelay}
 from "../app/lib/hudhud-barge-in-retry.ts";
const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("retry after short recognition windows lasts throughout a consented spoken scene",()=>{
 assert.equal(hudHudBargeInRetryDelay(1,"end"),650);
 assert.equal(hudHudBargeInRetryDelay(1,"error"),1100);
 for(let i=1;i<=100;i++){
  const end=hudHudBargeInRetryDelay(i,"end");
  const error=hudHudBargeInRetryDelay(i,"error");
  assert.ok(end>=650&&end<=HUDHUD_BARGE_IN_RETRY_CAP_MS);
  assert.ok(error>=1100&&error<=HUDHUD_BARGE_IN_RETRY_CAP_MS);
  if(i>1)assert.ok(end>=hudHudBargeInRetryDelay(i-1,"end"));
 }
 assert.equal(hudHudBargeInRetryDelay(1000,"error"),HUDHUD_BARGE_IN_RETRY_CAP_MS);
 assert.equal(hudHudBargeInRetryDelay(Number.NaN,"end"),HUDHUD_BARGE_IN_RETRY_CAP_MS);
});

test("hard microphone, service and locale failures always stop retrying",()=>{
 for(const code of ["not-allowed","service-not-allowed","audio-capture","language-not-supported"])
  assert.equal(hudHudBargeInMustStop(code),true,code);
 for(const code of ["no-speech","network","aborted",""])
  assert.equal(hudHudBargeInMustStop(code),false,code);
});

test("barge-in only restarts after genuinely ended recognition and never sends stale phrases",()=>{
 const hook=source("app/lib/use-hudhud-barge-in.ts");
 assert.match(hook,/if\(!enabled\)\{setActive\(false\);return\}/);
 assert.match(hook,/if\(closed\|\|finished\|\|document\.hidden\)return/);
 assert.match(hook,/retry=setTimeout\(\(\)=>\{retry=null;start\(\)\},hudHudBargeInRetryDelay\(\+\+attempts,source\)\)/);
 assert.match(hook,/heard=""; \/\/ Never replay stale words/);
 assert.match(hook,/attempts=0; \/\/ Actual user speech/);
 assert.match(hook,/hudHudSoundsLikeOwnVoice/);
 assert.match(hook,/hudHudValidBargeIn/);
 assert.match(hook,/if\(hudHudBargeInMustStop\(event\.error\)\)\{closed=true;return\}/);
 assert.match(hook,/scheduleRetry\("end"\)/);
 assert.match(hook,/scheduleRetry\("error"\)/);
 assert.doesNotMatch(hook,/attempts\+\+<2|retry=setTimeout\(start,650\)/);
 assert.match(hook,/document\.addEventListener\("visibilitychange",hidden\)/);
 assert.match(hook,/cleanTimers\(\);[\s\S]*document\.removeEventListener\("visibilitychange",hidden\)/);
 assert.match(hook,/try\{rec\.abort\(\)\}catch/);
 assert.doesNotMatch(hook,/MediaRecorder|localStorage|sessionStorage|fetch\(/);
});

test("both real HudHud surfaces still gate interruption by granted permission and foreground controls",()=>{
 const home=source("app/search/SearchMemberHome.tsx");
 const full=source("app/hudhud/page.tsx");
 assert.match(home,/useHudHudBargeIn\(\{/);
 assert.match(home,/autoMicEnabled&&micPermission==="granted"&&!paused&&pageVisible&&speaking/);
 assert.match(full,/useHudHudBargeIn\(\{/);
 assert.match(full,/autoListening&&!micPaused&&micAccess==="granted"&&pageVisible&&speaking/);
 assert.match(home,/onToggleMic/);
 assert.match(full,/stopVoice\(true\)/);
 assert.match(full,/onUtterance:\(words\)=>/);
});
