import test from "node:test";
import assert from "node:assert/strict";
import {buildStorefrontCampaigns,campaignAttribution,independentChannelAttribution,storefrontCampaignRows} from "./storefront-campaigns.mjs";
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
test("independent-channel attribution routes to the standalone hub and rejects unknown labels",()=>{
 assert.deepEqual(independentChannelAttribution("ramadan-prayer-space","pinterest"),{campaignId:"ramadan-prayer-space",channel:"pinterest",surface:"standalone-buying-guide",event:"affiliate-outbound-intent"});
 assert.deepEqual(independentChannelAttribution("ramadan-quran-reading","standalone-buying-guide"),{campaignId:"ramadan-quran-reading",channel:"standalone-buying-guide",surface:"standalone-buying-guide",event:"affiliate-outbound-intent"});
 for(const [id,channel] of [["unknown","pinterest"],["ramadan-prayer-space","shop"],["ramadan-prayer-space","paid-ads"],[null,"x"],["ramadan-prayer-space",{}]])assert.equal(independentChannelAttribution(id,channel),null);
});
const catalog=Object.freeze([
 ...["prayer-mats","quran","quran-stands","tasbih"].map(id=>Object.freeze({id,group:"Worship"})),
 ...["hijabs","abayas","thobes","kufis"].map(id=>Object.freeze({id,group:"Style"})),
 ...["seerah","arabic-learning"].map(id=>Object.freeze({id,group:"Learning"})),
 ...["decor","gifts","oud"].map(id=>Object.freeze({id,group:"Home"}))
]);
test("all 13 collections remain available, with three campaigns first and no mutation",()=>{
 const rows=storefrontCampaignRows(catalog);
 assert.deepEqual(rows.map(r=>r.item.id),["prayer-mats","quran","hijabs","quran-stands","tasbih","abayas","thobes","kufis","seerah","arabic-learning","decor","gifts","oud"]);
 assert.equal(new Set(rows.map(r=>r.item.id)).size,catalog.length);
 assert.equal(rows.filter(r=>r.campaign).length,3);
 assert.equal(catalog[2].id,"quran-stands");
 assert.ok(rows.every(r=>catalog.includes(r.item)));
});
test("department filters retain original members and do not inject unrelated campaigns",()=>{
 assert.deepEqual(storefrontCampaignRows(catalog,"Style").map(r=>r.item.id),["hijabs","abayas","thobes","kufis"]);
 assert.deepEqual(storefrontCampaignRows(catalog,"Worship").map(r=>r.item.id),["prayer-mats","quran","quran-stands","tasbih"]);
 assert.deepEqual(storefrontCampaignRows(catalog,"Learning").map(r=>r.item.id),["seerah","arabic-learning"]);
 assert.ok(storefrontCampaignRows(catalog,"Home").every(r=>r.campaign===null));
 assert.deepEqual(storefrontCampaignRows(catalog,"unknown"),[]);
});
test("empty or unavailable collections do not manufacture links or products",()=>{
 assert.deepEqual(storefrontCampaignRows([]),[]);
 assert.deepEqual(storefrontCampaignRows([{id:"oud",group:"Home"}],"Worship"),[]);
 assert.equal(storefrontCampaignRows([{id:"oud",group:"Home"}])[0].campaign,null);
});
