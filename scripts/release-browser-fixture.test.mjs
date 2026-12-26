import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {loopbackOrigin,releaseShopFixture,allowedLocalRead,fixturePngBase64} from "./release-browser-fixture.mjs";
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
