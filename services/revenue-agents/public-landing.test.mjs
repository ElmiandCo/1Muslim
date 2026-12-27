import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {AMAZON_COLLECTIONS, AMAZON_ASSOCIATE_TAG, amazonCollectionUrl} from "../../app/lib/one-shop-amazon.ts";
import {storefrontCampaignRows} from "./storefront-campaigns.mjs";

const page=readFileSync(new URL("../../app/features/shop/page.tsx",import.meta.url),"utf8");
const css=readFileSync(new URL("../../app/features/shop/shop.module.css",import.meta.url),"utf8");
const sitemap=readFileSync(new URL("../../app/sitemap.ts",import.meta.url),"utf8");

test("public guest discovery path is a features page without member auth",()=>{
 assert.match(page,/export default function PublicShopGuides/);
 assert.match(page,/alternates:\{canonical:"\/features\/shop"\}/);
 assert.match(sitemap,/path: "\/features\/shop"/);
 assert.doesNotMatch(page,/supabase|requireUser|auth\.getUser|process\.env/);
});

test("all collection links use exactly the existing approved tag and safe category URL builder",()=>{
 assert.equal(AMAZON_COLLECTIONS.length,13);
 assert.equal(new Set(AMAZON_COLLECTIONS.map(item=>item.id)).size,13);
 const rows=storefrontCampaignRows(AMAZON_COLLECTIONS);
 assert.deepEqual(rows.slice(0,3).map(row=>row.item.id),["prayer-mats","quran","hijabs"]);
 for(const {item} of rows){
  const url=new URL(amazonCollectionUrl(item.id));
  assert.equal(url.origin,"https://www.amazon.com");
  assert.equal(url.pathname,"/s");
  assert.equal(url.searchParams.get("k"),item.query);
  assert.equal(url.searchParams.get("tag"),AMAZON_ASSOCIATE_TAG);
  assert.deepEqual([...url.searchParams.keys()].sort(),["k","tag"]);
 }
});

test("visible disclaimers and adjacent paid-link badges, no program content ingestion",()=>{
 assert.match(page,/AMAZON_AFFILIATE_DISCLOSURE/);
 assert.match(page,/These are category suggestions, not individually reviewed products/);
 assert.match(page,/Paid link/);
 assert.match(page,/rel="sponsored noopener noreferrer"/);
 assert.match(page,/target="_blank"/);
 assert.match(page,/no.*verify sellers|do not verify sellers/);
 assert.doesNotMatch(page,/fetch\(|axios|XMLHttpRequest|useEffect|useState|dangerouslySetInnerHTML/);
});

test("responsive, accessible static shopping guide with no search or merchant API calls",()=>{
 assert.match(page,/aria-labelledby="starting-point"/);
 assert.match(page,/aria-labelledby="catalog-title"/);
 assert.match(page,/aria-label=\{/);
 assert.match(css,/@media\(max-width:520px\)/);
 assert.match(css,/:focus-visible/);
 assert.match(css, /prefers-reduced-motion/);
 assert.doesNotMatch(page,/api\/hudhud\/shop|amazonProductAffiliateUrl/);
});
