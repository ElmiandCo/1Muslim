import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudShoppingIntent,hudHudShopFromWeb,hudHudShopRankedProducts} from "../app/lib/hudhud-shopping-intent.ts";
const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("explicit shopping turns do not hijack Marvel image, prayer, animal or privacy searches",()=>{
 const samples=[
  ["images of Iron Man",null],
  ["HudHud, images of Iron Man",null],
  ["Show me a blue jay",null],
  ["Show me an iPhone 17 Pro",null],
  ["find me a mosque",null],
  ["Buy some noise cancelling headphones","noise cancelling headphones"],
  ["Shop for an iPhone 17 Pro","iPhone 17 Pro"],
  ["find me an iPhone 17 Pro","iPhone 17 Pro"],
  ["Compare prices for wireless headphones","wireless headphones"],
  ["purchase a laptop","laptop"],
  ["Show me deals for Sony headphones","Sony headphones"],
  ["buy time",null],
  ["buy something",null],
  ["buy headphones for my patient at 123456789",null]
 ];
 for(const [question,expected] of samples)
  assert.equal(hudHudShoppingIntent(question),expected,question);
});
test("Buy Now opens ONLY a verified HTTPS retailer product page; never guesses checkout",()=>{
 const listings=[
  {title:"Sony Wireless Headphones $129.99 - Best Buy",
   url:"https://www.bestbuy.com/site/sony-wireless-headphones/12345.p",
   description:"Wireless headphones",thumbnailUrl:"https://images.bestbuy.com/photo.jpg"},
  {title:"Sony Wireless Headphones at Walmart",
   url:"https://www.walmart.com/ip/wireless-headphones/9999",
   description:"See product at store"}
 ];
 const found=hudHudShopRankedProducts(listings,"wireless headphones");
 assert.equal(found.length,2);
 assert.equal(found[0].merchant,"Best Buy");
 assert.equal(found[0].price,"$129.99");
 assert.equal(found[1].price,null);
 assert.equal(found[0].imageUrl,"https://images.bestbuy.com/photo.jpg");
 assert.equal("checkoutUrl" in found[0],false);
 for(const url of [
  "http://bestbuy.com/site/sony/12345.p",
  "https://bestbuy.com.evil.org/site/sony/12345.p",
  "https://bestbuy.com/search?q=wireless-headphones",
  "javascript:alert(1)",
  "https://amazon.com/gp/bestsellers/1234",
  "https://example.com/dp/item"
 ]){
  assert.equal(hudHudShopFromWeb({title:"Sony Wireless Headphones",url,description:"$50"},"wireless headphones"),null,url);
 }
});
test("a model-specific request cannot show another generation or unrelated headphones",()=>{
 const listing=(title,url)=>({title,url,description:"Available in store"});
 assert.equal(hudHudShopFromWeb(listing("Apple iPhone 16 Pro 256GB",
  "https://www.apple.com/shop/buy-iphone/iphone-16-pro"),"iPhone 17 Pro"),null);
 assert.equal(hudHudShopFromWeb(listing("Bose Wireless Bluetooth Speaker",
  "https://www.bose.com/p/wireless-speaker"),"wireless headphones"),null);
 assert.ok(hudHudShopFromWeb(listing("Apple iPhone 17 Pro 256GB",
  "https://www.apple.com/shop/buy-iphone/iphone-17-pro"),"iPhone 17 Pro"));
});
test("shop hero and Buy/Compare/More Stores replace the existing tier row only for shopping",()=>{
 const home=source("app/search/SearchHudHudCardStack.tsx");
 const hook=source("app/search/useHudHudShopResults.ts");
 const api=source("app/api/hudhud/shop/route.ts");
 assert.match(home,/shopMode\?<nav className="shcTierChooser shcShopActions"/);
 assert.match(home,/!shopMode&&!requestedVerseKey&&!directionMode&&<div className="shcStoryOverlay"/);
 assert.match(home,/MEMBERSHIPS\.map\(/);
 assert.match(home,/shopMode\?<HudHudShopHero/);
 assert.match(home,/Buy Now ↗/);
 assert.match(hook,/const inflight=new Map/);
 assert.match(api,/searchWholeWeb\(subject\+" buy price online","web"\)/);
 assert.match(api,/claimSearchQuota\(req,"web"\)/);
 assert.match(api,/moderateHudHudPublicImages\(candidates\)/);
 assert.match(api,/imageUrl:p\.imageUrl&&safe\.has\(p\.imageUrl\)\?p\.imageUrl:null/);
 assert.doesNotMatch(api,/checkoutUrl|confirmPayment|api\/stripe/);
});
