import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const home=read("app/search/SearchHudHudCardStack.tsx");
const layered=read("app/components/HudHudLayeredPresentation.tsx");
const css=read("app/search/search-fixed-home-media.css");
test("both guest and member Home default to a permanently anchored card",()=>{
 assert.match(home,/forceCommandCenter=false,allowCardDrag=false/);
 assert.match(home,/useHudHudCardPositions\(dragStorageKey,allowCardDrag\)/);
 assert.match(home,/style=\{allowCardDrag\?drag.style\("media"\):undefined\}/);
 assert.match(home,/style=\{allowCardDrag\?drag.style\("text"\):undefined\}/);
 assert.match(home,/height:allowCardDrag\?drag.belowSpace:0/);
 assert.match(home,/data-magnetic-home=\{editorial&&allowCardDrag/);
});
test("gesture listeners cannot capture any swipes on fixed Home image",()=>{
 assert.match(home,/onTouchStart=\{allowCardDrag\?event/);
 assert.match(home,/onTouchEnd=\{allowCardDrag\?event/);
 assert.match(layered,/staticHomeMedia=Boolean\(cardDrag&&!allowCardDrag\)/);
 assert.match(layered,/onTouchStart=\{staticHomeMedia\?undefined:touchBegin\}/);
 assert.match(layered,/onTouchEnd=\{staticHomeMedia\?undefined:touchFinish\}/);
 assert.match(layered,/onKeyDown=\{staticHomeMedia\?undefined:keyNav\}/);
 assert.match(layered,/style=\{staticHomeMedia\?undefined:drag.style\("media"\)\}/);
 assert.match(css,/touch-action:pan-y!important/);
});
test("image and 3-map grid cover full bounded slot without motion controls",()=>{
 assert.match(home,/import "\.\/search-fixed-home-media.css"/);
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
 assert.match(css,/object-fit:cover!important/);
 assert.match(css,/transform:none!important/);
 assert.match(css,/grid-template-rows:minmax\(160px,1fr\) 62px 137px/);
 assert.match(layered,/!staticHomeMedia&&mediaKind==="photo"&&mediaPhotos.length>1/);
 assert.match(css,/\.hldDragGrip/);
});
test("only Home photo locks; verse controls, sources and video survive",()=>{
 assert.match(css,/data-card-drag-enabled="false"/);
 assert.match(css,/data-static-home-media="true"/);
 assert.match(css,/data-media="verse"/);
 assert.match(layered,/HudHudVerseCard/);
 assert.match(layered,/hldMediaInfo/);
 assert.match(layered,/hldVideo/);
 assert.doesNotMatch(css,/\.hudDualLayeredStage/);
});
