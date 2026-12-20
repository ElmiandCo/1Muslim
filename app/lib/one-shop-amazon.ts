// Amazon Associates: curated outbound discovery, not an imported catalog.
 // No credentials, raw user queries, scraped content, prices or stock claims.
 export const AMAZON_ASSOCIATE_TAG = "1muslimshop-20";
 export const AMAZON_AFFILIATE_DISCLOSURE = "As an Amazon Associate I earn from qualifying purchases.";
 export const AMAZON_COLLECTIONS = [
  {id:"prayer-mats",group:"Worship",title:"Prayer mats",query:"Muslim prayer mat salah rug",tip:"Choose a mat with suitable dimensions, a clean surface and a backing appropriate for your floor."},
  {id:"quran",group:"Worship",title:"Qur’an editions",query:"The Clear Quran Mustafa Khattab English translation paperback",tip:"Check the translator, publisher, language and whether Arabic text is included."},
  {id:"quran-stands",group:"Worship",title:"Qur’an stands",query:"wooden Quran stand rehal",tip:"Check the stand's stability, book size and folded dimensions."},
  {id:"tasbih",group:"Worship",title:"Prayer beads",query:"Muslim tasbih prayer beads 33 99",tip:"Choose a bead count and material that suit your own preferences."},
  {id:"hijabs",group:"Style",title:"Everyday hijabs",query:"Muslim opaque jersey hijab scarf",tip:"Check fabric weight, opacity, dimensions and washing instructions."},
  {id:"abayas",group:"Style",title:"Abayas",query:"Muslim modest abaya long sleeve loose fit",tip:"Compare garment measurements, lining and sleeve length."},
  {id:"thobes",group:"Style",title:"Thobes",query:"men Muslim thobe long garment",tip:"Check length, chest measurements, fabric and care instructions."},
  {id:"kufis",group:"Style",title:"Kufis",query:"Muslim kufi prayer cap",tip:"Measure head circumference and check material and fit."},
  {id:"seerah",group:"Learning",title:"Seerah books",query:"The Sealed Nectar Safiur Rahman al Mubarakpuri biography",tip:"Check the author, publisher, edition and intended reading level."},
  {id:"arabic-learning",group:"Learning",title:"Arabic learning",query:"Arabic alphabet flash cards physical children learning",tip:"Check age suitability, print clarity and the accuracy of the lettering."},
  {id:"decor",group:"Home",title:"Islamic home décor",query:"Islamic Arabic calligraphy wall decor",tip:"Check the artwork's wording, dimensions and mounting requirements."},
  {id:"gifts",group:"Home",title:"Thoughtful gifts",query:"Muslim Islamic prayer mat Quran gift set",tip:"Read the contents list and check that each included item suits the recipient."},
  {id:"oud",group:"Home",title:"Oud and attar",query:"alcohol free oud attar perfume oil",tip:"Verify ingredients and seller claims before purchasing; no certification is implied."}
 ] as const;
 export function amazonCollectionUrl(id:string):string|null {
  const item=AMAZON_COLLECTIONS.find(collection=>collection.id===id);
  if(!item)return null;
  const url=new URL("https://www.amazon.com/s");
  url.searchParams.set("k",item.query);
  url.searchParams.set("tag",AMAZON_ASSOCIATE_TAG);
  return url.toString();
 }

// Only direct US Amazon product links qualify for the product-specific CTA.
// A caller must already have a verified listing; this does not verify inventory.
export function amazonProductAffiliateUrl(productUrl:string,merchant:string):string|null {
 if(!/^amazon(?:\.com)?$/i.test(merchant.trim()))return null;
 try {
  const url=new URL(productUrl);
  if(url.protocol!=="https:"||!["amazon.com","www.amazon.com"].includes(url.hostname)||url.username||url.password||url.port)return null;
  const match=url.pathname.match(/^\/(?:[^/]+\/)?(?:dp|gp\/product)\/([A-Z0-9]{10})\/?$/i);
  if(!match)return null;
  const canonical=new URL("https://www.amazon.com/dp/"+match[1].toUpperCase());
  canonical.searchParams.set("tag",AMAZON_ASSOCIATE_TAG);
  return canonical.toString();
 }catch{return null}
}
