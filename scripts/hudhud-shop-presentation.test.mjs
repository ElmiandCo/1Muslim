import test from "node:test";
import assert from "node:assert/strict";
import {shopProductDetails,shopProductNarration,shopProductOpinion,shopMerchantHome} from "../app/lib/hudhud-shop-presentation.ts";
import {homeShopProductHref,readHomeShopProductSelection,homeShopUsdPrice,homeShopDiscoveryLanes,homeShopInterestOrder,SHOP_HOME_CATEGORIES} from "../app/lib/hudhud-shop-home.ts";

const listing={title:"Black Premium Jersey Hijab",merchant:"Haute Hijab",
 productUrl:"https://www.hautehijab.com/products/premium-jersey-hijab-jet-black",
 price:"USD 25.00",availability:"In stock",imageUrl:null,comparison:null,
 checkedAt:"2026-12-09T12:00:00Z"};

test("product commentary uses the selected store's facts and keeps opinions qualified",()=>{
 const spoken=shopProductNarration(listing);
 assert.ok(spoken.includes(listing.title)&&spoken.includes(listing.merchant)&&spoken.includes(listing.price));
 assert.match(spoken,/store lists it as in stock/);
 assert.match(shopProductOpinion(listing),/My take:/);
 assert.doesNotMatch(spoken,/\b(?:reviews?|stars?|best|shipping|discount|certified)\b/i);
 assert.deepEqual(shopProductDetails(listing),["Jersey"]);
 assert.equal(shopMerchantHome(listing),"https://www.hautehijab.com");
});
test("unavailable, preorder and unknown listings do not invent purchase facts",()=>{
 const sold=shopProductNarration({...listing,availability:"Out of stock"});
 assert.match(sold,/out of stock/);assert.doesNotMatch(sold,/as in stock|buy now/i);
 const preorder=shopProductNarration({...listing,availability:"Preorder"});
 assert.match(preorder,/dispatch date/);assert.doesNotMatch(preorder,/as in stock/);
 const unknown={...listing,title:"Everyday Hijab",price:null,availability:null};
 assert.doesNotMatch(shopProductNarration(unknown),/USD|stock|listed at/);
 assert.deepEqual(shopProductDetails(unknown),[]);
});
test("black non-clothing products receive category-appropriate advice",()=>{
 const book=shopProductOpinion({...listing,title:"Black Hardcover Quran"});
 assert.match(book,/edition, language and publisher/);assert.doesNotMatch(book,/outfits|fabric/);
 const mat=shopProductOpinion({...listing,title:"Black Padded Prayer Mat"});
 assert.match(mat,/dimensions and padding/);assert.doesNotMatch(mat,/outfits/);
});

test("Home listing route round-trips only a supported category and exact product identity",()=>{
 const product="https://www.amazon.com/dp/B012345678?tag=source&variant=black";
 const href=homeShopProductHref("hijabs",product);
 assert.ok(href.startsWith("/shop?"));
 assert.deepEqual(readHomeShopProductSelection(new URL(href,"https://1muslim.live").searchParams),{category:"hijabs",productUrl:product});
 for(const value of ["","http://example.com/item","javascript:alert(1)","https://user:pass@example.com/item","https://example.com:444/item","https://example.com/"+"x".repeat(2048)]){
  assert.equal(homeShopProductHref("hijabs",value),null);
  assert.equal(readHomeShopProductSelection(new URLSearchParams({category:"hijabs",product:value})),null);
 }
 assert.equal(homeShopProductHref("unknown",product),null);
 assert.equal(readHomeShopProductSelection(new URLSearchParams({category:"hijabs"})),null);
});

test("Home 1Shop ranks recently checked listings and current USD prices without fabricating popularity",()=>{
 const now=Date.parse("2026-12-22T22:30:00Z");
 const row=(id,price,minutes)=>({...listing,productUrl:"https://www.amazon.com/dp/"+id,price,checkedAt:new Date(now-minutes*60_000).toISOString()});
 const a=row("A","USD 25.00",1),b=row("B","USD 9.00",10),c=row("C","USD 3.00",40),d=row("D","EUR 2.00",2),e=row("E",null,3),f=row("F","USD 15.00",4);
 const data=[a,b,c,d,e,f,a];
 assert.deepEqual(homeShopDiscoveryLanes(data,"newest",now),{newest:[a,d,e],hottest:[b,c,f]});
 assert.deepEqual(homeShopDiscoveryLanes(data,"price",now),{newest:[b,f,a],hottest:[c,d,e]});
 assert.equal(homeShopUsdPrice(c,now),null);assert.equal(homeShopUsdPrice(d,now),null);assert.equal(homeShopUsdPrice(e,now),null);
 assert.equal(homeShopUsdPrice(a,now),25);assert.equal(homeShopUsdPrice({...a,checkedAt:new Date(now+1).toISOString()},now),null);
 assert.deepEqual(homeShopDiscoveryLanes([],"newest",now),{newest:[],hottest:[]});
 assert.deepEqual(homeShopDiscoveryLanes([a],"price",now),{newest:[a],hottest:[]});
 assert.equal(data.length,7);
 for(const item of SHOP_HOME_CATEGORIES)assert.equal(readHomeShopProductSelection(new URL(homeShopProductHref(item.query,"https://www.amazon.com/dp/B012345678"),"https://1muslim.live").searchParams).category,item.query);
 const curated=homeShopInterestOrder(SHOP_HOME_CATEGORIES,["Style","bad","Style"]);
 assert.equal(curated[0].group,"Style");assert.equal(curated.length,SHOP_HOME_CATEGORIES.length);assert.equal(SHOP_HOME_CATEGORIES[0].group,"Worship");
});
