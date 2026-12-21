import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("redesigned results keep the independent search-engine shell and categories",()=>{
 const page=read("app/search/page.tsx");
 const css=read("app/search/search-results.css");
 const panel=read("app/components/WebSearchPanel.tsx");
 assert.match(page,/const TABS: Tab\[\] = \["All","AI Overview","Web","Images","Videos","News"/);
 assert.match(page,/<WebSearchPanel query=\{submitted\} mode=\{tab as GlobalSearchMode\}/);
 assert.match(page,/onSubmit=\{e=>\{/);
 assert.match(page,/className="dsSearchForm"/);
 assert.match(page,/className="dsTabs"/);
 assert.match(panel,/\/api\/web-search\?q=/);
 assert.match(panel,/\/api\/web-search\/summary/);
 assert.match(css,/\.dsResultsMode \.dsSearchForm/);
 assert.match(css,/\.dsResultsMode \.dsTabs button\.active/);
 assert.match(css,/\.dsResultsNight/);
});
test("HudHud AI overview is sourced and dynamic, never the static lion mockup",()=>{
 const panel=read("app/components/WebSearchPanel.tsx");
 const css=read("app/components/WebSearchPanel.module.css");
 assert.match(panel,/className=\{styles\.overviewFeature\}/);
 assert.match(panel,/className=\{styles\.overviewHero\}/);
 assert.match(panel,/onError=\{\(\)=>useSourceImage\?setImageFailed\(true\):setVideoImageFailed\(true\)\}/);
 assert.match(panel,/className=\{styles\.takeaway\}/);
 assert.match(panel,/overviewPoints\[0\]\|\|summary\.summary/);
 assert.match(panel,/overviewSentences\(summary\?\.summary\|\|""\)/);
 // No numbered steps, carousel, duplicate paragraph, or hidden expanded text.
 // Sources must follow the key takeaway directly so the page closes the gap.
 assert.doesNotMatch(panel,/styles\.(?:factRail|fact|factActive|factNumber|activeFact|overviewTextExpanded)/);
 assert.doesNotMatch(panel,/activePoint|setActivePoint|overviewHasMore|visiblePoint/);
 assert.match(panel,/className=\{styles\.takeaway\}/);
 assert.match(panel,/className=\{styles\.citationSection\}/);
 assert.ok(panel.indexOf("className={styles.takeaway}")<panel.indexOf("className={styles.citationSection}"));
 assert.match(panel,/Linked web sources/);
 assert.match(panel,/overviewExpanded\?summary\.sources:summary\.sources\.slice\(0,2\)/);
 assert.match(panel,/summary\.sources\.length>2&&<button/);
 assert.match(panel,/summary\.quranContext\.lead/);
 assert.match(panel,/summary\.quranContext\.citations\.map/);
 assert.match(panel,/referrerPolicy="no-referrer"/);
 assert.match(css,/\.overviewFeature\{/);
 assert.match(css,/grid-template-columns:minmax\(0,1\.14fr\) minmax\(0,\.86fr\)/);
 assert.doesNotMatch(panel,/WHEN LIONS ATTACK|Lioness hunting|lion-[0-9]+\.jpg/);
});
test("Videos and organic web results retain their real links, ordering and metadata",()=>{
 const panel=read("app/components/WebSearchPanel.tsx");
 assert.match(panel,/relatedVideos=mode==="All"\?results\.filter/);
 assert.match(panel,/regularResults=mode==="All"&&relatedVideos\.length/);
 assert.match(panel,/relatedVideos\.map\(item=><a key=\{item\.url\} href=\{item\.url\}/);
 assert.match(panel,/regularResults\.map\(item=><article/);
 assert.match(panel,/href=\{item\.url\} target="_blank" rel="noopener noreferrer"/);
 assert.match(panel,/item\.publishedAt&&<small/);
 assert.match(panel,/className=\{styles\.resultGroupHeading\}/);
 assert.match(panel,/className=\{styles\.videoGroupRail\}/);
 assert.match(panel,/className=\{styles\.imageGrid\}/);
 assert.match(panel,/mode!=="AI Overview"/);
});
test("mobile result overview stacks real hero above takeaway without disrupting Home",()=>{
 const css=read("app/components/WebSearchPanel.module.css");
 const resultCss=read("app/search/search-results.css");
 assert.match(css,/@media\(max-width:700px\)/);
 assert.match(css,/\.overviewFeature\{grid-template-columns:minmax\(0,1fr\);gap:10px\}/);
 assert.match(css,/\.overviewHero\{aspect-ratio:16\/9;border-radius:15px\}/);
 assert.match(css,/:global\(\.dsResultsNight\) \.overview/);
 assert.match(resultCss,/\.dsPage\.dsResultsMode/);
 assert.doesNotMatch(resultCss,/\.dsHomeMode\s*\{/);
});
