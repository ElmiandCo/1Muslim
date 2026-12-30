import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {AMAZON_COLLECTIONS,AMAZON_ASSOCIATE_TAG,AMAZON_AFFILIATE_DISCLOSURE,amazonCollectionUrl,amazonProductAffiliateUrl} from "./affiliate-links.mjs";

const appModule=fileURLToPath(new URL("../../app/lib/one-shop-amazon.ts",import.meta.url));
const hasApp=existsSync(appModule);

test("standalone affiliate helpers match app/lib/one-shop-amazon.ts when the app is present",{skip:!hasApp},async()=>{
 const app=await import("../../app/lib/one-shop-amazon.ts");
 assert.equal(AMAZON_ASSOCIATE_TAG,app.AMAZON_ASSOCIATE_TAG);
 assert.equal(AMAZON_AFFILIATE_DISCLOSURE,app.AMAZON_AFFILIATE_DISCLOSURE);
 assert.deepEqual(AMAZON_COLLECTIONS.map(item=>({id:item.id,group:item.group,title:item.title,query:item.query,tip:item.tip})),app.AMAZON_COLLECTIONS.map(item=>({id:item.id,group:item.group,title:item.title,query:item.query,tip:item.tip})));
 for(const item of AMAZON_COLLECTIONS)assert.equal(amazonCollectionUrl(item.id),app.amazonCollectionUrl(item.id));
 const samples=[
  ["https://www.amazon.com/dp/B00TEST123","Amazon"],
  ["https://amazon.com/gp/product/B00TEST123","amazon.com"],
  ["https://www.amazon.com/s?k=hijab","Amazon"],
  ["https://www.amazon.co.uk/dp/B00TEST123","Amazon"]
 ];
 for(const [url,merchant] of samples)assert.equal(amazonProductAffiliateUrl(url,merchant),app.amazonProductAffiliateUrl(url,merchant));
});
