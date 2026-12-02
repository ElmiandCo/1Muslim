import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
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

test("HudHud reuses the same validated Explore photos rather than waiting on a second search",()=>{
 const rail=read("app/search/SearchFeatureRails.tsx");
 const hook=read("app/search/useHudHudTopicImages.ts");
 const bridge=read("app/search/hudhud-home-sourced-photos.ts");
 assert.match(rail,/publishHomeSourcedPhotos\(lastQuery,sourced\)/);
 assert.match(rail,/publishHomeSourcedPhotos\(lastQuery,photos\)/);
 assert.match(bridge,/useSyncExternalStore\(subscribe/);
 assert.match(bridge,/const photosByQuestion=new Map/);
 assert.match(bridge,/safeGalleryUrl\(item\.imageUrl\)/);
 assert.match(bridge,/safeGalleryUrl\(item\.pageUrl\)/);
 assert.match(hook,/useHomeSourcedPhotos\(question\)/);
 assert.match(hook,/hudHudPhotoIsRelevant\(photo\.title,question,answer\)/);
 assert.match(hook,/hudHudApprovedPlaceVisual\(src,question,answer,photo\.pageUrl\)/);
 assert.match(hook,/subjects=hasVerifiedImages\|\|curated\.length\?\[\]:shared\.length\?\[\]:decision\.topics/);
 assert.match(hook,/const combined=\[\.\.\.curated,\.\.\.shared,\.\.\.searched\]/);
});

test("a real engine-oil search result qualifies for the same narrated topic, unlike a moose",()=>{
 const {relevance}=hudHudMediaTestModules();
 const question="What does engine oil do?";
 const passage="Engine oil lubricates the moving parts and helps cool the engine.";
 assert.equal(relevance.hudHudPhotoIsRelevant("Pouring motor oil into the car engine",question,passage),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Wild moose walking in a grassy meadow",question,passage),false);
});
