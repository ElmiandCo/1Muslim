import test from "node:test";
import assert from "node:assert/strict";
import {AMAZON_COLLECTIONS,AMAZON_ASSOCIATE_TAG,AMAZON_AFFILIATE_DISCLOSURE,amazonCollectionUrl,amazonProductAffiliateUrl,amazonSearchUrl} from "./affiliate-links.mjs";

test("standalone catalog keeps the approved tag, disclosure and 13 category links",()=>{
 assert.equal(AMAZON_ASSOCIATE_TAG,"1muslimshop-20");
 assert.equal(AMAZON_AFFILIATE_DISCLOSURE,"As an Amazon Associate, we earn from qualifying purchases.");
 assert.equal(AMAZON_COLLECTIONS.length,13);
 assert.equal(new Set(AMAZON_COLLECTIONS.map(item=>item.id)).size,13);
 for(const item of AMAZON_COLLECTIONS){
  const url=new URL(amazonCollectionUrl(item.id));
  assert.equal(url.origin,"https://www.amazon.com");
  assert.equal(url.pathname,"/s");
  assert.equal(url.searchParams.get("k"),item.query);
  assert.equal(url.searchParams.get("tag"),AMAZON_ASSOCIATE_TAG);
  assert.deepEqual([...url.searchParams.keys()].sort(),["k","tag"]);
 }
 assert.equal(amazonCollectionUrl("unknown"),null);
});

test("shopping search links keep the approved tag and optional Amazon price filter",()=>{
 const plain=new URL(amazonSearchUrl("Luxury prayer mat"));
 assert.equal(plain.searchParams.get("k"),"Luxury prayer mat");
 assert.equal(plain.searchParams.get("tag"),AMAZON_ASSOCIATE_TAG);
 assert.equal(plain.searchParams.get("rh"),null);
 const filtered=new URL(amazonSearchUrl("Muslim gifts",{maxPrice:25}));
 assert.equal(filtered.searchParams.get("tag"),AMAZON_ASSOCIATE_TAG);
 assert.equal(filtered.searchParams.get("rh"),"p_36:-2500");
 assert.equal(amazonSearchUrl(""),null);
 assert.equal(amazonSearchUrl("gifts",{maxPrice:0}),null);
});

test("direct product-link validator accepts only canonical US Amazon product URLs",()=>{
 assert.equal(amazonProductAffiliateUrl("https://www.amazon.com/dp/B00TEST123","Amazon"),"https://www.amazon.com/dp/B00TEST123?tag=1muslimshop-20");
 assert.equal(amazonProductAffiliateUrl("https://amazon.com/gp/product/b00test123/","amazon.com"),"https://www.amazon.com/dp/B00TEST123?tag=1muslimshop-20");
 assert.equal(amazonProductAffiliateUrl("https://www.amazon.com/Some-Title/dp/B00TEST123","Amazon.com"),"https://www.amazon.com/dp/B00TEST123?tag=1muslimshop-20");
 for(const [url,merchant] of [
  ["https://www.amazon.com/s?k=hijab","Amazon"],
  ["http://www.amazon.com/dp/B00TEST123","Amazon"],
  ["https://www.amazon.co.uk/dp/B00TEST123","Amazon"],
  ["https://evil.example/dp/B00TEST123","Amazon"],
  ["https://www.amazon.com/dp/B00TEST123","Target"],
  ["https://www.amazon.com/dp/short","Amazon"],
  ["not-a-url","Amazon"]
 ])assert.equal(amazonProductAffiliateUrl(url,merchant),null);
});
