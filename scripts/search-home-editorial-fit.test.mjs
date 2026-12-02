import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("signed-in Home gets compact proportional search, hero and no empty screen filler",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const css=read("app/search/search-home-editorial-fit.css");
 assert.match(home,/smhPage dsPage dsHomeMode smhEditorialFit/);
 assert.match(home,/import "\.\/search-home-editorial-fit\.css"/);
 assert.match(css,/\.smhPage\.smhEditorialFit \.smhResponseSpace\{/);
 assert.match(css,/min-height:0!important/);
 assert.match(css,/\.smhPage\.smhEditorialFit \.shcStableRoot\{/);
 assert.match(css,/data-presenting="true"/);
 assert.match(css,/\.hldTextScroll p\{/);
 assert.match(css,/\.hldMedia\{/);
 assert.match(css,/backdrop-filter:blur/);
 assert.match(css,/@media\(max-width:650px\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});

test("source-backed Top Results reuses existing provider request, never fabricates iPhone ads",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const results=read("app/search/SearchHomeTopResults.tsx");
 const handoff=read("app/lib/member-search-handoff.ts");
 assert.match(home,/getPrefetchedMemberResults\(query\)\|\|prefetchMemberResults\(query\)/);
 assert.match(home,/<SearchHomeTopResults query=\{request\.query\} data=\{homeWebResults\}/);
 assert.match(results,/data\.results\.filter/);
 assert.match(results,/safeSource\(item\.url\)/);
 assert.match(results,/rel="noopener noreferrer"/);
 assert.match(results,/thumbnailUrl/);
 assert.match(results,/item\.title/);
 assert.doesNotMatch(results,/iPhone 16 Pro|48MP|A18 Pro|sample results|mock search/i);
 assert.match(handoff,/MAX_AGE=90_000/);
 assert.match(handoff,/\/api\/web-search\?q=/);
});

test("original voice story stays available and real membership links use original tiers",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(card,/if\(editorial\|\|!hasReply\|\|!line/);
 assert.match(card,/presentationVisible=hasReply&&!showingMembership/);
 assert.match(card,/editorial&&hasReply&&<nav className="shcEditorialOffers"/);
 assert.match(card,/href=\{"\/membership\?plan="\+tier\.id\}/);
 assert.match(home,/onPause=\{toggleHomeStory\}/);
 assert.match(home,/playbackPaused=\{storyPaused\}/);
 assert.match(home,/SearchFeatureRails layout="editorial"/);
 assert.match(home,/Read full answer &amp; verified sources/);
});

test("specific topic images remain separate from the app shortcut navigation",()=>{
 const rail=read("app/search/SearchFeatureRails.tsx");
 const css=read("app/search/search-home-editorial-fit.css");
 assert.match(rail,/layout\?:"default"\|"editorial"/);
 assert.match(rail,/layout==="editorial"&&lastQuery\?searchedPhotos:buildHomeGalleryPhotos/);
 assert.match(rail,/editorial&&showShortcuts&&<nav className="dsEditorialDestinations"/);
 assert.match(rail,/photoQuickHudHudQuery\(photo\)/);
 assert.match(css,/\.dsEditorialDestinations\{/);
 assert.match(css,/scroll-snap-type:x proximity/);
});
