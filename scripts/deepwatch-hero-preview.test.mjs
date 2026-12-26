import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import { watchHeroPreview } from "../app/deepwatch/hero-preview.ts";

function fixture(options = {}) {
  const listeners = new Map();
  const timers = new Map();
  const calls = [];
  let nextId = 1;
  function emitter(key, values = {}) {
    return {
      ...values,
      addEventListener(event, handler) { listeners.set(key + ":" + event, handler); },
      removeEventListener(event, handler) {
        if (listeners.get(key + ":" + event) === handler) listeners.delete(key + ":" + event);
      },
    };
  }
  const env = {
    document: emitter("document", { visibilityState: options.visibilityState ?? "visible" }),
    motion: emitter("motion", { matches: options.reducedMotion ?? false }),
    connection: emitter("connection", { saveData: options.saveData ?? false, effectiveType: options.effectiveType ?? "4g" }),
    setTimeout(callback, ms) { const id = nextId++; timers.set(id, { callback, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
  };
  return {
    env, calls, timers, listeners,
    notify(key) { listeners.get(key)?.(); },
    advance() { for (const [id, entry] of [...timers]) { timers.delete(id); entry.callback(); } },
    watch(enabled = true) { return watchHeroPreview(env, enabled, visible => calls.push(visible)); },
  };
}

test("hero preview loads only after a deferred, visible, opted-in interval", () => {
  const f = fixture();
  const dispose = f.watch();
  assert.deepEqual(f.calls, [false]);
  assert.equal(f.timers.size, 1);
  assert.equal([...f.timers.values()][0].ms, 4500);
  f.advance();
  assert.deepEqual(f.calls, [false, true]);
  dispose();
  assert.equal(f.listeners.size, 0);
});

test("background tabs cancel pending embeds, and navigation back defers again", () => {
  const f = fixture();
  const dispose = f.watch();
  f.env.document.visibilityState = "hidden";
  f.notify("document:visibilitychange");
  assert.deepEqual(f.calls, [false, false]);
  assert.equal(f.timers.size, 0);
  f.env.document.visibilityState = "visible";
  f.notify("document:visibilitychange");
  assert.equal(f.timers.size, 1);
  dispose();
  f.advance();
  assert.ok(f.calls.every(visible => visible === false));
});

test("reduced motion, data saving and slow connections all keep the embed unloaded", () => {
  for (const options of [{ reducedMotion: true }, { saveData: true }, { effectiveType: "2g" }, { effectiveType: "slow-2g" }]) {
    const f = fixture(options);
    const dispose = f.watch();
    f.advance();
    assert.deepEqual(f.calls, [false], JSON.stringify(options));
    assert.equal(f.timers.size, 0, JSON.stringify(options));
    dispose();
  }
});

test("toggling save-data or reduced motion unloads a visible embed immediately", () => {
  const f = fixture();
  const dispose = f.watch();
  f.advance();
  assert.equal(f.calls.at(-1), true);
  f.env.connection.saveData = true;
  f.notify("connection:change");
  assert.equal(f.calls.at(-1), false);
  assert.equal(f.timers.size, 0);
  f.env.connection.saveData = false;
  f.env.motion.matches = true;
  f.notify("motion:change");
  assert.equal(f.timers.size, 0);
  f.env.motion.matches = false;
  f.notify("motion:change");
  assert.equal(f.timers.size, 1);
  dispose();
  assert.equal(f.timers.size, 0);
  assert.equal(f.listeners.size, 0);
});

const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("DeepWatch homepage assembles an interactive real-media cinema over five seconds",()=>{
 const page=source("app/deepwatch/page.tsx");
 const cinema=source("app/deepwatch/DeepWatchCinematicHome.tsx");
 const css=source("app/deepwatch/deepwatch-cinematic.css");
 assert.match(page,/window\.setTimeout\(\(\)=>\{setIntroActive\(false\);[\s\S]*?\},5000\)/);
 assert.match(page,/prefers-reduced-motion: reduce/);
 assert.match(page,/connection\?\.saveData/);
 assert.match(page,/sessionStorage\.getItem\(key\)==="seen"/);
 assert.match(page,/<DeepWatchCinematicHome/);
 assert.match(page,/featured=\{homeSpotlight\}/);
 assert.match(page,/recent=\{homeRecent\}/);
 assert.match(cinema,/onClick=\{\(\)=>onPlay\(featured\)\}/);
 assert.match(cinema,/onClick=\{\(\)=>onPlay\(video\)\}/);
 assert.match(cinema,/onClick=\{\(\)=>onSave\(featured\.videoId\)\}/);
 assert.match(cinema,/onClick=\{\(\)=>onBrowse\(category\.route\)\}/);
 assert.match(css,/@keyframes dwAssembleCinema/);
 assert.match(css,/\.dwOpening \.dwHomeCategoryCard/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
test("DeepWatch preserves working YouTube player, timed comments and save controls",()=>{
 const page=source("app/deepwatch/page.tsx");
 const css=source("app/deepwatch/deepwatch-cinematic.css");
 assert.match(page,/className=\{"deepwatchScreen dwRedesigned dwHomeInspiredPlayer"/);
 assert.match(page,/youtube-nocookie\.com\/embed/);
 assert.match(page,/enablejsapi=1&autoplay=1&playsinline=1&controls=0/);
 assert.match(page,/<CinemaControls playing=\{playing\}/);
 assert.match(page,/<DeepWatchTimedComments videoId=\{selected\.videoId\} seconds=\{seconds\}/);
 assert.match(page,/<DeepWatchReviews videoId=\{selected\.videoId\} compose\/>/);
 assert.match(page,/className="dwPlayerSearch"/);
 assert.match(page,/className="dwPlatformSearch dwEntranceSearch"/);
 assert.match(page,/setDeepWatchThemeMode\(deepWatchNight\?"day":"night"\)/);
 assert.match(page,/onClick=\{\(\)=>toggleSaved\(selected\.videoId\)\}/);
 assert.match(css,/\.dwHomeInspiredPlayer \.dwDiscussionTabs/);
 assert.match(css,/\.dwHomeInspiredPlayer \.dwTheater:not\(\.dwTheaterExpanded\)/);
});

test("DeepWatch cinema auto-hides obstructive chrome but keeps video playing",()=>{
 const page=source("app/deepwatch/page.tsx");
 const css=source("app/deepwatch/deepwatch-cinematic.css");
 assert.match(page,/const \[playerChromeVisible,setPlayerChromeVisible\]=useState\(true\)/);
 assert.match(page,/const \[playerChromeActivity,setPlayerChromeActivity\]=useState\(0\)/);
 assert.match(page,/setPlayerChromeVisible\(false\)/);
 assert.match(page,/\},3800\)/);
 assert.match(page,/!playerChromeVisible&&playing\?" dwChromeHidden":""/);
 assert.match(page,/playing&&!playerChromeVisible&&<button type="button" className="dwTheaterWake"/);
 assert.match(page,/aria-label="Show player controls"/);
 assert.match(page,/onClick=\{revealPlayerChrome\}/);
 assert.match(page,/aria-label="Exit full view" title="Exit full view">✕<\/button>/);
 assert.doesNotMatch(page,/<span>Exit full view<\/span>/);
 assert.match(page,/youtube-nocookie\.com\/embed/);
 assert.match(page,/<DeepWatchTimedComments videoId=\{selected\.videoId\}/);
 assert.match(css,/\.dwHomeInspiredPlayer\.dwChromeHidden \.dwTheaterExit/);
 assert.match(css,/\.dwHomeInspiredPlayer\.dwChromeHidden \.dwDiscussionRegion/);
 assert.match(css,/\.dwHomeInspiredPlayer \.dwTheaterWake/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});

test("DeepWatch daylight and night are page-wide with a single accessible tap",()=>{
 const page=source("app/deepwatch/page.tsx");
 const palette=source("app/deepwatch/deepwatch-platform.css");
 const css=source("app/deepwatch/deepwatch-cinematic.css");
 const settings=source("app/deepwatch/DeepWatchAppearanceSettings.tsx");
 assert.match(page,/className="dwPlatformTool dwAppearanceToggle"/);
 assert.match(page,/onClick=\{\(\)=>setDeepWatchThemeMode\(deepWatchNight\?"day":"night"\)\}/);
 assert.match(page,/aria-pressed=\{deepWatchNight\}/);
 assert.match(page,/Switch DeepWatch to daylight appearance/);
 assert.match(page,/Switch DeepWatch to night appearance/);
 assert.doesNotMatch(page,/topSettingsOpen|setTopSettingsOpen|dwSearchFilterButton/);
 assert.match(palette,/--dw-bg:#fff/);
 assert.match(palette,/\.deepwatch\.dwPlatformNight\{--dw-bg:#000/);
 assert.match(css,/\.deepwatch\.dwPlatform\.dwCinematicRebuild\{[\s\S]*?background:#fff!important/);
 assert.match(css,/\.deepwatch\.dwPlatform\.dwCinematicRebuild\.dwPlatformNight\{[\s\S]*?background:#000!important/);
 for(const selector of [".dwHomeContinue",".dwHomeDiscover",".dwHomeQuickActions",".dwHomeTransport button",".dwHomeCategoryCard",".deepwatchSurahChapter",".dwHomeInspiredPlayer.dwRedesigned"]){
  assert.ok(css.includes(selector), "Missing appearance scope: "+selector);
 }
 assert.match(settings,/setDeepWatchThemeMode\(value\)/);
 assert.match(css,/\.dwAppearanceToggle:focus-visible/);
});
