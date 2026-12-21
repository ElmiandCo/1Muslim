import test from "node:test";
import assert from "node:assert/strict";
import {shopProductDetails,shopProductNarration,shopProductOpinion,shopMerchantHome} from "../app/lib/hudhud-shop-presentation.ts";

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
