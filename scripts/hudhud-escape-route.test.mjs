import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {hudHudSafeExitHref,HUDHUD_EXIT_HOME} from "../app/lib/hudhud-safe-exit.ts";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("the fullscreen HudHud X always goes to a clean usable Search Home, not another intro",()=>{
 assert.equal(HUDHUD_EXIT_HOME,"/search?intro=0");
 for(const origin of ["/search","/","/hudhud","/hudhud?session=first","/auth","https://evil.example/","//evil.example/","/\\evil",""]){
  assert.equal(hudHudSafeExitHref(origin),HUDHUD_EXIT_HOME,origin);
 }
 assert.equal(hudHudSafeExitHref("/search?intro=1"),HUDHUD_EXIT_HOME);
 assert.equal(hudHudSafeExitHref("/search?q=cats"),"/search?q=cats&intro=0");
 assert.equal(hudHudSafeExitHref("/search#results"),"/search?intro=0#results");
 assert.equal(hudHudSafeExitHref("/deepwatch"),"/deepwatch");
 assert.equal(hudHudSafeExitHref("/profile?section=posts"),"/profile?section=posts");
});
test("iOS back gesture, X button and explicit search link cannot loop into the intro",()=>{
 const page=read("app/hudhud/page.tsx");
 const home=read("app/search/page.tsx");
 assert.match(page,/const safeReturn=hudHudSafeExitHref/);
 assert.match(page,/window\.location\.replace\(next\)/);
 assert.match(page,/rememberHudHudExit\(Date\.now\(\),tabOwnerRef\.current\)/);
 assert.match(page,/sessionStorage\.setItem\("1muslim:hudhud:exit-bypass","1"\)/);
 assert.match(page,/href=\{HUDHUD_EXIT_HOME\}/);
 assert.match(page,/className="hudAlwaysExit" href=\{HUDHUD_EXIT_HOME\}/);
 assert.match(page,/Leave HudHud and return to Search Home without another introduction/);
 assert.match(read("app/hudhud/hudhud.css"),/\.hudPage \.hudAlwaysExit\{/);
 assert.match(page,/aria-label="Exit HudHud to Search Home without reopening introduction"/);
 // Search Home no longer needs a stored bypass token after HudHud exit.
 assert.match(home,/useState<"open"\|"done">\("done"\)/);
 assert.match(home,/params\.get\("intro"\)==="1"/);
 assert.doesNotMatch(home,/returnedFromHudHud|entryIntro==="checking"/);
});
test("HudHud does not disable keyboard entry when remaining turns reaches zero",()=>{
 const page=read("app/hudhud/page.tsx");
 assert.match(page,/placeholder=\{exhausted\?"Type a navigation command or exit":"Ask HudHud"\}/);
 assert.match(page,/aria-busy=\{busy\}\/\>/);
 assert.doesNotMatch(page,/disabled=\{busy\|\|exhausted\}\/\>/);
 assert.match(page,/if\(exhausted\)\{setError\("HudHud requests are unavailable for now/);
 assert.match(page,/\{draft\.trim\(\)\?<button className="hudMic hudSend"/);
 assert.match(page,/const action=parseHudHudLocalAction\(message\)/);
 assert.ok(page.indexOf("const action=parseHudHudLocalAction(message)")<page.indexOf("if(exhausted){setError"));
 assert.match(page,/Exit to Search ↗/);
 assert.match(page,/hudRequestNotice/);
 assert.doesNotMatch(page,/<aside className="hudUpgrade"/);
});
