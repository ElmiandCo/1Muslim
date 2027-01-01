import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {loopbackOrigin,releaseShopFixture,allowedLocalRead,fixturePngBase64,releaseShopRequestedQuery,releaseShopRequestKind} from "./release-browser-fixture.mjs";
import {changeSavedList} from "../app/shop/saved-list.mjs";
test("release fixture origin and network reads fail closed",()=>{
 const origin=loopbackOrigin("http://127.0.0.1:3210");
 assert.equal(origin,"http://127.0.0.1:3210");
 for(const bad of ["https://127.0.0.1:3210","http://localhost:3210","http://127.0.0.1","http://127.0.0.1:3210/shop","http://127.0.0.1:3210/?x=1","http://user@127.0.0.1:3210","https://1muslim.live","http://127.0.0.1:3210#x"])assert.throws(()=>loopbackOrigin(bad));
 for(const path of ["/","/search","/_next/static/chunks/test.js"])assert.equal(allowedLocalRead(origin,origin+path,"GET"),true);
 for(const path of ["/api/checkout","/_next/image?url=https://vendor.example/a","/shop","/_next/data/private.json"])assert.equal(allowedLocalRead(origin,origin+path,"GET"),false);
 assert.equal(allowedLocalRead(origin,origin+"/search","POST"),false);
 assert.equal(allowedLocalRead(origin,"https://1muslim.live/search","GET"),false);
});
test("isolated fixture has distinct saved references and no vendor image downloads",()=>{
 const rows=releaseShopFixture(0).products;
 assert.equal(rows.length,3);
 assert.equal(new Set(rows.map(r=>r.productUrl)).size,3);
 for(const r of rows){
  assert.match(r.title,/^Fixture /);
  assert.equal(r.checkedAt,"1970-01-01T00:00:00.000Z");
  const saved=changeSavedList([],r,"liked",true);
  assert.equal(saved?.[0]?.liked,true);
  assert.equal(saved?.[0]?.imageUrl,r.imageUrl);
 }
 assert.equal(Buffer.from(fixturePngBase64,"base64").subarray(0,8).toString("hex"),"89504e470d0a1a0a");
 const shop=readFileSync(new URL("./hudhud-shop-showcase.smoke.mjs",import.meta.url),"utf8");
 assert.ok(shop.indexOf("if(isolated){images.set")<shop.indexOf("const response=await fetch"));
 for(const filename of ["hudhud-home-conversation.browser.mjs","hudhud-shop-showcase.smoke.mjs"]){
  const source=readFileSync(new URL("./"+filename,import.meta.url),"utf8");
  assert.match(source,/serviceWorkers:"block"/);
  assert.match(source,/routeWebSocket/);
  assert.match(source,/allowedLocalRead/);
 }
});

test("only the explicit budgeted query can receive the showcase fixture",()=>{
 assert.equal(releaseShopRequestedQuery,"shop for black hijab under $50");
 assert.equal(releaseShopRequestKind("GET",releaseShopRequestedQuery),"requested");
 for(const query of ["shop for prayer mat","shop for Quran","shop for hijab","shop for Quran stand","shop for prayer beads","shop for prayer clothing","shop for abaya","shop for Islamic learning","shop for Islamic decor","shop for Islamic book","shop for Islamic gift","shop for niqab"]){
  assert.equal(releaseShopRequestKind("GET",query),"background");
  assert.equal(releaseShopRequestKind("POST",query),"unexpected");
 }
 for(const query of [null,"","shop for black hijabs under $50","shop for black hijab under $500","shop for black hijab","shop for Quran private address","shop for unknown","SHOP FOR QURAN","shop for thobe"]){
  assert.equal(releaseShopRequestKind("GET",query),"unexpected");
 }
 for(const method of ["POST","PUT","HEAD","OPTIONS"])assert.equal(releaseShopRequestKind(method,releaseShopRequestedQuery),"unexpected");
 const shop=readFileSync(new URL("./hudhud-shop-showcase.smoke.mjs",import.meta.url),"utf8");
 assert.ok(shop.includes('if(kind==="requested"){shopRequests.push(query);return json(fixture)}'));
 assert.ok(shop.includes('if(kind==="background"){backgroundShopRequests.push(query);return json({products:[]})}'));
 assert.ok(shop.includes('assert.equal(shopRequests.length,0,"No budgeted product request before submission")'));
 assert.ok(shop.includes('assert.equal(shopRequests[0],releaseShopRequestedQuery)'));
 assert.ok(shop.includes('assert.deepEqual(unexpected,[]'));
});
