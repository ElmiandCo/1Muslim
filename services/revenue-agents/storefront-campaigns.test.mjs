import test from "node:test";
import assert from "node:assert/strict";
import {buildStorefrontCampaigns,campaignAttribution} from "./storefront-campaigns.mjs";
test("three present collections are ranked deterministically; no URLs or inventory claims",()=>{
 const r=buildStorefrontCampaigns(["hijabs","oud","quran","prayer-mats","hijabs"]);
 assert.deepEqual(r.map(c=>c.collectionId),["prayer-mats","quran","hijabs"]);
 assert.ok(r.every(c=>c.kind==="category-search"&&c.reviewRequired&&!c.published&&c.affiliateDisclosureRequired&&c.linkDisclosure==="Paid link"));
 assert.ok(r.every(c=>!Object.hasOwn(c,"url")&&!Object.hasOwn(c,"price")&&!Object.hasOwn(c,"availability")));
});
test("missing collections are omitted, not fabricated",()=>{
 assert.deepEqual(buildStorefrontCampaigns(["unknown"]),[]);
 assert.deepEqual(buildStorefrontCampaigns(["quran"]).map(c=>c.collectionId),["quran"]);
});
test("invalid input fails closed",()=>{
 assert.throws(()=>buildStorefrontCampaigns(null));
 assert.throws(()=>buildStorefrontCampaigns([{id:"quran"}]));
 assert.throws(()=>buildStorefrontCampaigns(Array(101).fill("quran")));
});
test("attribution label is fixed and contains no personal fields",()=>{
 assert.deepEqual(campaignAttribution("ramadan-prayer-space","shop"),{campaignId:"ramadan-prayer-space",surface:"shop",event:"affiliate-outbound-intent"});
 assert.deepEqual(campaignAttribution("ramadan-quran-reading","home-shop"),{campaignId:"ramadan-quran-reading",surface:"home-shop",event:"affiliate-outbound-intent"});
});
test("unknown, free-text and non-string labels never form an event",()=>{
 for(const [id,surface] of [["unknown","shop"],["ramadan-prayer-space","email"],[null,"shop"],["ramadan-prayer-space",{}]])assert.equal(campaignAttribution(id,surface),null);
});
