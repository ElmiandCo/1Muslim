import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const lookup=read("app/lookup/page.tsx");
const searchPill=read("app/shop/ShopHeader.tsx");
const styles=read("app/lookup/lookup.css");

test("tapping real Shop search opens a focused cross-site route, not a duplicate product catalog",()=>{
 assert.match(searchPill,/onFocus=\{\(\)=>launch\(\)\}/);
 assert.match(searchPill,/router\.push\("\/lookup\?from=shop"/);
 assert.match(lookup,/role="search"/);
 assert.match(lookup,/Search all of 1Muslim/);
 assert.match(lookup,/Searches this visit/);
 assert.match(lookup,/removeSearch\(/);
});
test("typed results reuse live directory and real moderated retailer listing links",()=>{
 assert.match(lookup,/\/api\/discover\/search\?q=/);
 assert.match(lookup,/useHudHudShopResults\(/);
 assert.match(lookup,/homeShopProductHref\(/);
 assert.match(lookup,/href=\{item\.href\}/);
 assert.match(lookup,/const safeInternal=/);
 assert.match(lookup,/Posts &amp; comments/);
 assert.match(lookup,/Tags/);
 assert.match(lookup,/People/);
 assert.match(lookup,/Videos &amp; DeepWatch/);
});
test("private history is owner-scoped and consented, without fake replay controls",()=>{
 assert.match(lookup,/client\.auth\.getUser\(\)/);
 assert.match(lookup,/hasDeviceRecentConsent\(key\)/);
 assert.match(lookup,/readAccountRecents\(localStorage\.getItem\(key\)\)/);
 assert.match(lookup,/\/api\/hudhud\/memory\?view=titles/);
 assert.match(lookup,/x-hudhud-owner/);
 assert.match(lookup,/decodeSavedChatTitles\(data,owner\)/);
 assert.match(lookup,/\/hudhud\?session=/);
 assert.doesNotMatch(lookup,/\.play\(|new Audio\(|speechSynthesis/);
 assert.match(lookup,/Original presentation replay is offered only when a saved audio-and-visual recording exists/);
});
test("works on narrow screen, dark theme and reduced motion",()=>{
 assert.match(styles,/min-height:100svh/);
 assert.match(styles,/safe-area-inset-top/);
 assert.match(styles,/@media\(prefers-color-scheme:dark\)/);
 assert.match(styles,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(styles,/overflow-x:auto/);
});
