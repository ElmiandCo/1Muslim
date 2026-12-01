import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {FRIDAY_CELEBRATION_CLICK_KEY,fridayLocalDate,shouldOfferFridayCelebration}
 from "../app/lib/hudhud-friday-celebration.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("the one-day offer is Friday only and remembered just for that Friday",()=>{
 const friday=new Date(2026,11,4,11,30);
 const thursday=new Date(2026,11,3,23,59);
 const saturday=new Date(2026,11,5,0,0);
 const nextFriday=new Date(2026,11,11,8,0);
 assert.equal(fridayLocalDate(friday),"2026-12-04");
 assert.equal(fridayLocalDate(thursday),null);
 assert.equal(fridayLocalDate(saturday),null);
 assert.equal(shouldOfferFridayCelebration(friday,null),true);
 assert.equal(shouldOfferFridayCelebration(friday,"2026-12-04"),false);
 assert.equal(shouldOfferFridayCelebration(nextFriday,"2026-12-04"),true);
 assert.equal(shouldOfferFridayCelebration(thursday,null),false);
 assert.equal(shouldOfferFridayCelebration(saturday,null),false);
 assert.match(FRIDAY_CELEBRATION_CLICK_KEY,/friday-celebration/);
});
test("Friday banner is optional, clearable and open to every Search Home visitor",()=>{
 const banner=read("app/search/FridayOwnershipCelebration.tsx");
 const guest=read("app/search/page.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const intro=read("app/preview/shutdown/HudHudShutdownScene.tsx");
 assert.match(guest,/<FridayOwnershipCelebration\/>/);
 assert.match(member,/<FridayOwnershipCelebration\/>/);
 assert.match(banner,/setClosed\(true\)/);
 assert.match(banner,/fridayLocalDate\(new Date\(\)\)/);
 assert.match(banner,/localStorage\.setItem\(FRIDAY_CELEBRATION_CLICK_KEY,today\)/);
 assert.match(banner,/\/search\?intro=1&celebration=1/);
 assert.match(intro,/celebration\?:boolean/);
 assert.match(intro,/CELEBRATION_INTRO/);
 assert.match(intro,/Stop right there\./);
 assert.match(intro,/Elmi Inc\. Consulting/);
 assert.match(intro,/NO PAYMENT|No payment|No purchase/);
});
