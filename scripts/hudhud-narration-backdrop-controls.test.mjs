import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("the lower reel is scoped to the existing approved visual track",()=>{
 const director=read("app/components/HudHudLayeredPresentation.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const tracks=read("app/search/HudHudPresentationTracks.tsx");
 assert.match(director,/onNarrationPhotos\?\.\(narrationPhotos\)/);
 assert.match(director,/entry\.kind!=="photo"/);
 assert.match(director,/independentTrack\?independentEntries/);
 assert.match(stack,/narrationReel\?\.session===presentationSession/);
 assert.match(tracks,/<HudHudNarrationBackdrop photos=\{backdropPhotos\}/);
});
test("the backdrop has a four second fade cycle, source credits and visibility cleanup",()=>{
 const reel=read("app/search/HudHudNarrationBackdrop.tsx");
 const css=read("app/search/hudhud-presentation-tracks.css");
 assert.match(reel,/CYCLE_MS=4000/);
 assert.match(reel,/photo\.sceneIndex===sceneIndex/);
 assert.match(reel,/!seen\.has\(photo\.src\)/);
 assert.match(reel,/if\(!frame\|\|frame\.scope!==candidates\)return null/);
 assert.match(reel,/needsVisibleCredit\(photo\)/);
 assert.match(reel,/<UnsplashPhotoCredit photo=\{photo\}/);
 assert.match(reel,/document\.addEventListener\("visibilitychange",start\)/);
 assert.match(reel,/document\.removeEventListener\("visibilitychange",start\)/);
 assert.match(css,/25%,75%\{opacity:\.25\}/);
 assert.match(css,/\.hhNarrationText\{text-align:center\}/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("exit moves with the control cluster and explicit Play can restore sound",()=>{
 const control=read("app/search/HudHudMediaControls.tsx");
 const dual=read("app/search/HudHudDualMedia.tsx");
 const pane=read("app/search/HudHudPaneControls.tsx");
 const css=read("app/search/hudhud-presentation-tracks.css");
 assert.match(control,/\.\.\.corner\.handle/);
 assert.match(control,/aria-label="Exit presentation" onClick=\{onExit\}/);
 assert.match(control,/\(canPlay&&!playing\)/);
 assert.match(pane,/aria-label="Exit presentation"/);
 assert.match(dual,/props\.speakerOn===false\)playFrom\?\.\(index,false\)/);
 assert.match(css,/\.hhUnifiedCorner\[data-persistent=true\]\{opacity:1!important;pointer-events:auto!important\}/);
 assert.match(css,/\.hhMediaControls\{mix-blend-mode:normal\}/);
 assert.doesNotMatch(css,/mix-blend-mode:difference/);
 assert.match(css,/color:white!important;text-shadow:1px 0 #000,-1px 0 #000,0 1px #000,0 -1px #000/);
 assert.match(css,/filter:drop-shadow\(1px 0 0 #000\) drop-shadow\(-1px 0 0 #000\) drop-shadow\(0 1px 0 #000\) drop-shadow\(0 -1px 0 #000\)/);
 assert.match(css,/@container \(max-height:195px\)/);
 assert.match(css,/flex-direction:row;flex-wrap:wrap;transform:none;top:8px;bottom:auto/);
});
test("audio interruption uses the existing player, without overriding mute or browser permissions on app return",()=>{
 const player=read("app/lib/hudhud-ai-voice-player.ts");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(player,/ctx\.state!=="running"&&ctx\.state!=="closed"/);
 assert.match(guest,/if\(document\.hidden&&lastLine\.current\)stopOnHide\.current\(\)/);
});

test("the decorative reel waits for decode and rejects stale or failed candidates",()=>{
 const reel=read("app/search/HudHudNarrationBackdrop.tsx");
 assert.match(reel,/img\.decode\(\)\.then\(\(\)=>done\(img\.naturalWidth>0&&img\.naturalHeight>0\)/);
 assert.match(reel,/run!==generation\|\|pending!==img/);
 assert.match(reel,/loadTimer=window\.setTimeout\(\(\)=>done\(false\),5000\)/);
 assert.match(reel,/failures>=candidates\.length/);
 assert.match(reel,/if\(!ok\)\{img\.removeAttribute\("src"\);failures\+\+;advance\(\);return\}/);
 assert.match(reel,/previous\?\.key===frame\.key\?null:previous/);
 assert.doesNotMatch(reel,/img\.onload=\(\)=>done\(img\.naturalWidth>0\)/);
});
