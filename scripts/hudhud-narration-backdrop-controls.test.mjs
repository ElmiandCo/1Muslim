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
 assert.match(tracks,/<HudHudNarrationBackdrop photos=\{backdropPhotos\?\?\[\]\}/);
});
test("the backdrop holds one decoded asset, credits it and cleans up visibility",()=>{
 const reel=read("app/search/HudHudNarrationBackdrop.tsx");
 const css=read("app/search/hudhud-presentation-tracks.css");
 assert.doesNotMatch(reel,/CYCLE_MS|setTimeout\(advance/);
 assert.match(reel,/photo\.sceneIndex===sceneIndex/);
 assert.match(reel,/!seen\.has\(photo\.src\)/);
 assert.match(reel,/frame\?\.sceneIndex===sceneIndex\?/);
 assert.match(reel,/candidates\.find\(candidate=>candidate\.src===frame\.src/);
 assert.match(reel,/if\(visibleSrc\)return/);
 assert.match(reel,/if\(!photo\)return null/);
 assert.match(reel,/needsVisibleCredit\(photo\)/);
 assert.match(reel,/<UnsplashPhotoCredit photo=\{photo\}/);
 assert.match(reel,/document\.addEventListener\("visibilitychange",start\)/);
 assert.match(reel,/document\.removeEventListener\("visibilitychange",start\)/);
 assert.match(reel,/data-still=\{true\}/);
 assert.match(css,/\.hhNarrationBackdrop img\[data-still=true\]\{opacity:1;animation:none\}/);
 assert.match(css,/\.hhNarrationTrack\[data-following=false\] \.hhNarrationBackdrop img\[data-still=true\]\{opacity:\.10\}/);
 assert.match(css,/object-fit:cover;object-position:center;opacity:1;transition:opacity \.38s ease/);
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

test("the decorative layer waits for decode and rejects stale or failed candidates",()=>{
 const reel=read("app/search/HudHudNarrationBackdrop.tsx");
 assert.match(reel,/img\.decode\(\)\.then\(\(\)=>done\(img\.naturalWidth>0&&img\.naturalHeight>0\)/);
 assert.match(reel,/run!==generation\|\|pending!==img/);
 assert.match(reel,/loadTimer=window\.setTimeout\(\(\)=>done\(false\),5000\)/);
 assert.match(reel,/while\(next<sources\.length&&failed\.has\(sources\[next\]\)\)next\+\+/);
 assert.match(reel,/if\(!ok\)\{img\.removeAttribute\("src"\);advance\(\);return\}/);
 assert.match(reel,/previous\?\.sceneIndex===sceneIndex&&previous\.src===photo\.src\?null:previous/);
 assert.doesNotMatch(reel,/img\.onload=\(\)=>done\(img\.naturalWidth>0\)/);
});
test("the actual backdrop effect has bounded fallbacks, no rotation timer and no stale decode",async()=>{
 const reel=read("app/search/HudHudNarrationBackdrop.tsx");
 const start=reel.indexOf(" useLayoutEffect(()=>{");
 const end=reel.indexOf(" },[scopeKey,sceneIndex,visibleSrc,renderFailures]);",start);
 assert.ok(start>=0&&end>start);
 const body=reel.slice(start,end+" },[scopeKey,sceneIndex,visibleSrc,renderFailures]);".length)
  .replace(" as [number,string[]]","").replace("pending:HTMLImageElement|null=null","pending=null").replace("(ok:boolean)","(ok)");
 const images=[],frames=[],timers=new Map(),listeners=new Map(),leadByScene={current:new Map()};
 let timerId=0,frame=null,cleanup;
 const window={setTimeout(fn){timers.set(++timerId,fn);return timerId}};
 const document={hidden:false,addEventListener(k,fn){listeners.set(k,fn)},removeEventListener(k,fn){if(listeners.get(k)===fn)listeners.delete(k)}};
 class MockImage{
  constructor(){images.push(this);this.naturalWidth=100;this.naturalHeight=100;}
  decode(){return new Promise(resolve=>{this.finish=resolve})}
  removeAttribute(){this.removed=true;}
 }
 const run=new Function("useLayoutEffect","currentScope","scopeKey","sceneIndex","visibleSrc","renderFailures","leadByScene","setFrame","window","document","Image","clearTimeout",body);
 const begin=(scene,sources,visibleSrc="",renderFailures=null)=>run(fn=>{cleanup=fn()},{current:""},JSON.stringify([scene,sources]),scene,visibleSrc,renderFailures,leadByScene,value=>{
  frame=typeof value==="function"?value(frame):value;if(frame)frames.push(frame);
 },window,document,MockImage,id=>timers.delete(id));
 begin(1,["a","b","c"]);
 images[0].onerror();assert.equal(images[1].src,"b");
 images[1].onload();assert.equal(frames.length,0);
 images[1].finish();await Promise.resolve();
 assert.deepEqual(frames,[{sceneIndex:1,src:"b"}]);
 assert.equal(timers.size,0,"no timed rotation after successful decode");
 cleanup();begin(1,["a","b","c","d"],"b");
 assert.equal(images.length,2,"same approved visible asset is held on candidate additions");
 begin(2,["d","e"]);images[2].onload();
 cleanup();begin(3,["f"]);
 images[2].finish();await Promise.resolve();
 assert.equal(frames.length,1,"cancelled scene's decode cannot publish");
 document.hidden=true;listeners.get("visibilitychange")();
 assert.equal(timers.size,0);
 document.hidden=false;listeners.get("visibilitychange")();
 assert.equal(images.at(-1).src,"f");
 images.at(-1).onerror();assert.equal(timers.size,0,"all candidates failed without retry loop");
 cleanup();
 const before=images.length;
 begin(4,["g","h"],"",{scope:JSON.stringify([4,["g","h"]]),urls:["g"]});
 assert.equal(images.length,before+1);assert.equal(images.at(-1).src,"h","render-failed asset is skipped");
 cleanup();
 begin(1,["c","a","b"]);assert.equal(images.at(-1).src,"b","return keeps the same approved decoded lead after reorder");cleanup();
 begin(1,["c","a"]);assert.equal(images.at(-1).src,"c","a removed lead cannot be reused");cleanup();
});


test("temporary review returns only during actual narration and does not replay or replace the photo",()=>{
 const track=read("app/search/HudHudPresentationTracks.tsx"),stack=read("app/search/SearchHudHudCardStack.tsx");
 const start=track.indexOf("const REVIEW_QUIET_MS="),end=track.indexOf("export function HudHudNarrationTrack",start);
 const model=new Function(track.slice(start,end).replace("reviewedAt:number,now:number,busy:boolean","reviewedAt,now,busy")+"return narrationReviewDelay")();
 assert.equal(model(1000,1000,false),5000);assert.equal(model(1000,5999,false),1);assert.equal(model(1000,6000,false),0);
 assert.equal(model(1000,9000,true),1000);assert.equal(model(2000,1000,false),5000);
 assert.match(track,/if\(following\|\|!narrating\|\|reviewedAt===null\)return/);
 assert.match(track,/heldPointers\.current\.size>0\|\|Boolean\(window\.getSelection\(\)\?\.toString\(\)\)/);
 assert.match(track,/if\(!live\|\|document\.hidden\)return/);
 assert.match(track,/setReviewedAt\(null\);latestFollow\.current\(true\)/);
 assert.match(stack,/onFollowingChange=\{updateFollow\} narrating=\{playing\}/);
 assert.doesNotMatch(track,/onClick=\{\(\)=>\{if\(!window\.getSelection\(\)\?\.toString\(\)\)playSection/);
 assert.match(track,/onClick=\{event=>\{event\.stopPropagation\(\);playSection\(section\.sceneIndex\)\}\}/);
});
