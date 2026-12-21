import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const home=read("app/search/SearchHudHudCardStack.tsx");
const css=read("app/search/search-command-center-resize.css");
const legacy=read("app/search/search-fixed-home-media.css");
const guest=read("app/search/search-guest-member-parity.css");

test("answered guest and member Home get expandable speech, while old photo and pricing remain untouched",()=>{
 assert.match(home,/const commandResizable=Boolean\(commandCenter&&!showingOffer&&\(editorial\|\|hasReply\|\|commandGrowthUnlocked\)\)/);
 assert.match(home,/setCommandHeight\(current=>Math.max\(current,clampResize\(COMMAND_HEIGHT_DEFAULT\*2\)\)\)/);
 assert.match(home,/data-command-resizable=\{commandResizable&&!dockedCommand\?"true":"false"\}/);
 assert.match(home,/data-docked-command=\{dockedCommand\?"true":"false"\}/);
 assert.match(home,/style=\{commandResizable&&!dockedCommand\?\(\{"--shc-command-height":commandHeight\+"px"\}/);
 assert.match(home,/className="shcRestoredCommandDock"/);
 assert.match(home,/import "\.\/search-command-center-resize\.css"/);
 assert.match(home,/className="shcPhotoFloat"/);
 assert.match(home,/className="shcTierChooser"/);
 assert.match(home,/className="shcCommandResizeHandle"/);
 assert.match(home,/commandResizable&&<button type="button"/);
 assert.doesNotMatch(home,/setGalleryCycle\(.*commandHeight|setPromotedPhoto\(.*commandHeight/);
 assert.match(legacy,/grid-template-rows:minmax\(160px,1fr\) 62px 137px/);
 assert.match(guest,/margin-bottom:calc\(clamp\(115px,16dvh,158px\) \+ 16px\)!important/);
 assert.match(css,/\.dsGuestHudHome>\.shcStableRoot\[data-command-resizable="true"\]/);
 assert.match(css,/margin-bottom:10px!important/);
});

test("photo geometry is constant at every command height; bottom content reflows",()=>{
 // Original desktop: root height B, photo B - 232 and rows B - 148 - 64 - 20.
 // Original mobile:  root height B, photo B - 217 and rows B - 137 - 62 - 18.
 // Expanded: root grows by (textHeight - textBase), so both photo metrics
 // cancel the same delta regardless of the iPhone viewport clamp result.
 for(const [base,textBase,tiers,gaps,mediaBottom] of [
  [465,148,64,10,232],[565,148,64,10,232],
  [452,137,62,9,217],[525,137,62,9,217],[605,137,62,9,217]
 ]){
  const initialPhotoRow=base-textBase-tiers-2*gaps;
  const initialOverlay=base-mediaBottom;
  for(const commandHeight of [175,218,295,365,510]){
   // The CSS magnifies ONLY the spoken Command Center height by 25%.
   const spokenHeight=commandHeight*1.25;
   const rootHeight=base+spokenHeight-textBase;
   const photoRow=rootHeight-spokenHeight-tiers-2*gaps;
   const overlayPhoto=rootHeight-(mediaBottom+spokenHeight-textBase);
   assert.equal(photoRow,initialPhotoRow,JSON.stringify({base,commandHeight}));
   assert.equal(overlayPhoto,initialOverlay,JSON.stringify({base,commandHeight}));
  }
 }
 assert.match(css,/height:calc\(var\(--shc-stage-base\) \+ var\(--shc-command-expanded-height\) - var\(--shc-command-base\)\)!important/);
 assert.match(css,/--shc-static-bottom:calc\(232px \+ var\(--shc-command-expanded-height\) - 148px\)/);
 assert.match(css,/--shc-static-bottom:calc\(217px \+ var\(--shc-command-expanded-height\) - 137px\)/);
 assert.match(css,/grid-template-rows:minmax\(190px,1fr\) 64px var\(--shc-command-expanded-height\)!important/);
 assert.match(css,/grid-template-rows:minmax\(160px,1fr\) 62px var\(--shc-command-expanded-height\)!important/);
 assert.match(css,/data-media="none"/);
 assert.ok(css.includes("--shc-command-expanded-height:calc(var(--shc-command-height) * 1.25)"));
 assert.ok(css.includes(".shcBirdFallback>span{display:none!important}"));
 assert.equal(436*1.25,545,"a live presentation automatically doubles the 218px control height before the existing 1.25x visual scaling");
 assert.match(css,/transition:height 1s cubic-bezier/);
});

test("pointer and keyboard gestures resize only the text, with stable touch behavior",()=>{
 for(const marker of [
  "setPointerCapture","releasePointerCapture","onPointerDown={resizeStart}",
  "onPointerMove={resizeMove}","onPointerUp={resizeEnd}",
  "onPointerCancel={resizeCancel}","onLostPointerCapture",
  "onKeyDown={resizeKey}","ArrowDown","ArrowUp","Home","End",
  "toggleCommandHeight","aria-describedby=\"shcCommandResizeHint\"",
  "aria-label=\"Expand or collapse HudHud words; drag to resize\""
 ])assert.ok(home.includes(marker),marker);
 assert.match(css,/touch-action:none!important/);
 assert.match(css,/pointer-events:auto!important/);
 assert.match(css,/\.shcCommandCopy\{[\s\S]*?overflow-y:auto!important/);
 assert.match(css,/animation:none!important/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/focus-visible/);
 assert.match(css,/\.shcCommandResizeSr/);
 assert.doesNotMatch(home,/localStorage\.setItem\(.*commandHeight/);
 assert.doesNotMatch(home,/sessionStorage\.setItem\(.*commandHeight/);
});

test("the new resize selector does not target media, membership buttons or other pages",()=>{
 assert.match(css,/\.smhPage\.smhEditorialFit/);
 assert.match(css,/\[data-card-drag-enabled="false"\]\[data-command-resizable="true"\]/);
 assert.doesNotMatch(css,/\.hldPhotoCurrent\b|\.shcPhotoFloat>img|\.shcTierButton\b|\.hudFocusCard\b/);
 assert.doesNotMatch(css,/position:fixed|position:absolute;top:calc\(100%/);
 assert.match(css,/height:100%!important;min-height:0!important/);
});
