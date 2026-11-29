import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseHudHudCommand,hudhudSafePath,hudhudScreenLabel} from "../app/lib/hudhud-agent-actions.ts";

test("voice and typed commands return to /hudhud",()=>{
  for(const words of ["return to HudHud","bring me back to HudHud","go back to HudHud","open HudHud","take me to HudHud"]){
    assert.deepEqual(parseHudHudCommand(words),{kind:"navigate",path:"/hudhud",label:"HudHud"},words);
  }
});
test("curated HudHud Qur'an gallery has one allowlisted route",()=>{
  for(const words of ["open HudHud gallery","open daily artwork","go to Quran concept gallery"]){
    assert.deepEqual(parseHudHudCommand(words),{kind:"navigate",path:"/hudhud/gallery",label:"HudHud Gallery"},words);
  }
  assert.equal(hudhudSafePath("/hudhud/gallery"),true);
  assert.equal(hudhudSafePath("https://example.org"),false);
  assert.equal(hudhudScreenLabel("/hudhud/gallery"),"HudHud Gallery");
});
test("arbitrary URLs and sensitive field filling are not voice commands",()=>{
  assert.equal(parseHudHudCommand("open https://random.example.com").kind,"unknown");
  assert.equal(parseHudHudCommand("fill password with a secret").kind,"unknown");
  assert.equal(parseHudHudCommand("delete all accounts").kind,"unknown");
});
test("full access accepts typed navigation without activating microphone; chat owns mic",()=>{
  const src=readFileSync(new URL("../app/components/HudHudFullAccessAgent.tsx",import.meta.url),"utf8");
  assert.match(src,/aria-label="Type a HudHud navigation command"/);
  assert.match(src,/void act\(text\)/);
  assert.match(src,/if\(!enabled\)return;/);
  assert.match(src,/handling\.current=\(text\)=>\{if\(activated\.current\)void act\(text\)\}/);
  assert.match(src,/if\(pathname==="\/hudhud"\)/);
  assert.match(src,/if\(!enabled\|\|pathname==="\/hudhud"\)return null/);
  assert.match(src,/router\.push\("\/hudhud\?from="\+encodeURIComponent\(origin\)\)/);
  assert.doesNotMatch(src,/localStorage\.setItem\([^\n]*typedCommand/);
});
