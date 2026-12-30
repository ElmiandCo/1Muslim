// Honest curated shopping picks. Each pick is a search intent, not a verified Amazon listing.
import {amazonSearchUrl} from "../affiliate-links.mjs";
import {imageById,variant} from "./images.mjs";

export const CATEGORIES=Object.freeze([
 Object.freeze({id:"prayer-mats",title:"Prayer Mats",blurb:"Mats and rugs for daily salah.",imageId:"prayer-rugs"}),
 Object.freeze({id:"quran-books",title:"Qur’ans & Islamic Books",blurb:"Qur’an editions, seerah and study books.",imageId:"quran-cover"}),
 Object.freeze({id:"hijabs",title:"Hijabs",blurb:"Everyday scarves and hijab basics.",imageId:"hijab-white"}),
 Object.freeze({id:"abayas",title:"Abayas",blurb:"Long, modest outer garments.",imageId:"abaya-gold"}),
 Object.freeze({id:"thobes",title:"Thobes",blurb:"Men’s thobes for prayer and daily wear.",imageId:"thobe"}),
 Object.freeze({id:"home-decor",title:"Islamic Home Decor",blurb:"Lanterns, stands and calm home pieces.",imageId:"ramadan-lantern"}),
 Object.freeze({id:"jewelry",title:"Islamic Jewelry",blurb:"Simple gold-tone pieces for everyday wear.",imageId:"jewelry-gold"}),
 Object.freeze({id:"gifts",title:"Muslim Gifts",blurb:"Thoughtful gifts for family and friends.",imageId:"gift"}),
 Object.freeze({id:"ramadan",title:"Ramadan Essentials",blurb:"Lanterns, dates and iftar table pieces.",imageId:"ramadan-lantern"}),
 Object.freeze({id:"eid",title:"Eid Collections",blurb:"Gift boxes and pieces for Eid visits.",imageId:"gift"}),
 Object.freeze({id:"kids-family",title:"Kids & Family",blurb:"Books and gentle pieces for children.",imageId:"baby-clothes"}),
 Object.freeze({id:"everyday",title:"Everyday Muslim Essentials",blurb:"Beads, caps and daily-use items.",imageId:"tasbih-close"}),
 Object.freeze({id:"modest-fashion",title:"Modest Fashion",blurb:"Scarves, layers and modest everyday dress.",imageId:"modest-scarves"})
]);

export const TYPES=Object.freeze(["mats","books","scarves","garments","decor","jewelry","gifts","tableware","kids","essentials"]);
export const OCCASIONS=Object.freeze(["daily","prayer","ramadan","eid","wedding","gift","travel","baby","hajj"]);

export const SHOP_OCCASIONS=Object.freeze([
 Object.freeze({id:"ramadan",title:"Ramadan",blurb:"Lanterns, dates and prayer pieces for the month.",imageId:"ramadan-lantern",occasion:"ramadan"}),
 Object.freeze({id:"eid",title:"Eid",blurb:"Gift boxes, thobes and table pieces for Eid visits.",imageId:"gift",occasion:"eid"}),
 Object.freeze({id:"wedding",title:"Wedding",blurb:"Jewelry and gift searches for a Muslim wedding.",imageId:"jewelry-gold",occasion:"wedding"}),
 Object.freeze({id:"baby",title:"New baby",blurb:"Soft clothes and gentle pieces for a new child.",imageId:"baby-clothes",occasion:"baby"}),
 Object.freeze({id:"hajj",title:"Hajj / Umrah",blurb:"Travel mats, beads and practical pieces for the journey.",imageId:"rolled-rug",occasion:"hajj"})
]);

export const GIFT_RECIPIENTS=Object.freeze([
 Object.freeze({id:"mom",label:"Mom",pickIds:Object.freeze(["gifts-for-muslim-moms","jersey-hijab","luxury-prayer-mat","gold-necklace","prayer-gift-set"])}),
 Object.freeze({id:"dad",label:"Dad",pickIds:Object.freeze(["gifts-for-muslim-dads","mens-thobes","kufi-cap","prayer-beads","oud-attar"])}),
 Object.freeze({id:"partner",label:"Partner",pickIds:Object.freeze(["muslim-wedding-gifts","gold-necklace","delicate-chain","oud-attar","prayer-gift-set"])}),
 Object.freeze({id:"child",label:"Child",pickIds:Object.freeze(["kids-islamic-books","kids-prayer-mat","arabic-flash-cards","newborn-clothes"])}),
 Object.freeze({id:"new-muslim",label:"New Muslim",pickIds:Object.freeze(["gifts-for-new-muslims","english-quran","travel-prayer-mat","luxury-prayer-mat","kids-islamic-books"])})
]);

export const GIFT_BANDS=Object.freeze([
 Object.freeze({id:"everyday",label:"Everyday",pickIds:Object.freeze(["jersey-hijab","prayer-beads","kufi-cap","kids-islamic-books","travel-prayer-mat","arabic-flash-cards","newborn-clothes","delicate-chain","gifts-for-muslim-moms"])}),
 Object.freeze({id:"occasion",label:"Occasion",pickIds:Object.freeze(["gifts-for-muslim-moms","gifts-for-muslim-dads","gifts-for-new-muslims","mens-thobes","english-quran","muslim-wedding-gifts","kids-prayer-mat","newborn-clothes","prayer-gift-set"])}),
 Object.freeze({id:"keepsake",label:"Keepsake",pickIds:Object.freeze(["luxury-prayer-mat","gold-necklace","delicate-chain","prayer-gift-set","oud-attar","kids-prayer-mat","english-quran"])})
]);

const pick=(id,title,description,category,type,occasions,keywords,imageIds,query)=>Object.freeze({
 id,title,description,category,type,
 occasions:Object.freeze(occasions),
 keywords:Object.freeze(keywords),
 imageIds:Object.freeze(imageIds),
 merchant:"Amazon",
 query
});

export const PICKS=Object.freeze([
 pick("luxury-prayer-mat","Luxury prayer mat","A search for a thicker, more finished prayer mat for home use. Check size, backing and how the surface feels before you buy.","prayer-mats","mats",["prayer","daily","gift"],["luxury prayer mat","premium salah rug"],["prayer-rugs","folded-carpets"],"luxury Muslim prayer mat"),
 pick("travel-prayer-mat","Travel prayer mat","A search for a compact mat that folds or rolls for trips. Check packed size and whether the backing stays flat.","prayer-mats","mats",["prayer","travel","hajj"],["travel prayer mat","portable salah rug"],["rolled-rug","prayer-rugs"],"travel prayer mat foldable Muslim"),
 pick("padded-prayer-mat","Padded prayer mat","A search for extra cushion under the knees and forehead. Compare thickness and whether the pad slides on your floor.","prayer-mats","mats",["prayer","daily"],["padded prayer mat","cushioned salah"],["folded-carpets","rolled-rug"],"padded Muslim prayer mat"),
 pick("kids-prayer-mat","Kids prayer mat","A search for a smaller prayer mat sized for a child. Check dimensions and that the design stays simple.","prayer-mats","mats",["prayer","gift"],["kids prayer mat","child salah rug"],["prayer-rugs","folded-carpets"],"kids Muslim prayer mat"),
 pick("english-quran","English Qur’an translation","A search for an English Qur’an translation. Check the translator, publisher and whether Arabic text is included.","quran-books","books",["daily","gift","ramadan"],["english quran","quran translation"],["quran-cover","quran-open"],"English Quran translation paperback"),
 pick("arabic-quran","Arabic Qur’an","A search for an Arabic Qur’an edition. Check script size, binding and publisher before ordering.","quran-books","books",["daily","ramadan","gift"],["arabic quran","mushaf"],["quran-open","quran-cover"],"Arabic Quran mushaf hardcover"),
 pick("seerah-book","Seerah biography","A search for a seerah biography. Check the author, edition and intended reading level.","quran-books","books",["daily","gift"],["seerah","prophet biography"],["books-stack","rehal"],"The Sealed Nectar seerah biography"),
 pick("quran-stand-pick","Qur’an stand","A search for a wooden rehal or book stand. Check stability, book size and folded dimensions.","quran-books","decor",["prayer","daily","ramadan"],["quran stand","rehal"],["rehal","quran-cover"],"wooden Quran stand rehal"),
 pick("jersey-hijab","Jersey hijab","A search for an opaque jersey hijab. Check fabric weight, stretch and washing instructions.","hijabs","scarves",["daily"],["jersey hijab","everyday hijab"],["hijab-white","modest-scarves"],"Muslim opaque jersey hijab scarf"),
 pick("chiffon-hijab","Chiffon hijab","A search for a lighter chiffon hijab. Check opacity in daylight and whether an underscarf is needed.","hijabs","scarves",["daily","eid"],["chiffon hijab"],["hijab-white","modest-scarves"],"chiffon hijab scarf opaque"),
 pick("hijab-pins","Hijab pins","A search for hijab pins or magnets. Check that the closure is gentle on fabric.","hijabs","essentials",["daily"],["hijab pins","hijab magnets"],["hijab-white","modest-scarves"],"hijab pins magnets"),
 pick("black-abayas","Black abayas","A search for black abayas. Compare garment measurements, lining, sleeve length and opacity.","abayas","garments",["daily","eid"],["black abayas","black abaya"],["abaya-black","abaya-gold"],"black abaya Muslim long sleeve"),
 pick("everyday-abaya","Everyday abaya","A search for a simple abaya for daily wear. Check ease of movement and care instructions.","abayas","garments",["daily"],["everyday abaya"],["abaya-texture","abaya-black"],"Muslim modest abaya long sleeve loose fit"),
 pick("open-abaya","Open abaya","A search for an open-front abaya worn over other clothes. Check length and how the front closes.","abayas","garments",["daily","eid"],["open abaya"],["abaya-gold","abaya-texture"],"open front abaya Muslim"),
 pick("mens-thobes","Men’s thobes","A search for men’s thobes. Check length, chest measurements, fabric and care instructions.","thobes","garments",["daily","prayer","eid"],["men's thobes","mens thobe"],["thobe","thobe-prayer"],"men Muslim thobe long garment"),
 pick("white-thobe","White thobe","A search for a white thobe for prayer or formal wear. Check opacity and whether it needs ironing.","thobes","garments",["prayer","eid"],["white thobe"],["thobe-prayer","thobe"],"white men Muslim thobe"),
 pick("eid-thobe","Eid thobe","A search for a thobe suited to Eid visits. Check fit notes and fabric weight.","thobes","garments",["eid","gift"],["eid thobe"],["thobe","gift"],"Eid thobe men Muslim"),
 pick("islamic-wall-piece","Islamic home wall piece","A search for Islamic home wall decor. Check the wording, dimensions and mounting needs. Do not assume any lettering is accurate until you inspect the listing photos.","home-decor","decor",["daily","gift"],["islamic home decor","wall decor"],["dome-tiles","rehal"],"Islamic home wall decor"),
 pick("decorative-lantern","Decorative lantern","A search for a decorative lantern for a shelf or table. Check size, material and whether a candle or LED is included.","home-decor","decor",["daily","ramadan","eid"],["lantern decor"],["ramadan-lantern","ramadan-iftar"],"decorative metal lantern home"),
 pick("gold-necklace","Gold necklace","A search for a simple gold-tone necklace. Check metal notes, length and clasp. This photo is lifestyle imagery, not a specific listing.","jewelry","jewelry",["daily","gift","wedding"],["gold necklace","islamic jewelry"],["jewelry-gold","jewelry-chain"],"simple gold necklace women"),
 pick("delicate-chain","Delicate chain necklace","A search for a fine chain necklace for everyday wear. Check length and whether the listing states the metal.","jewelry","jewelry",["daily","gift"],["chain necklace","islamic jewelry"],["jewelry-chain","jewelry-gold"],"delicate gold chain necklace"),
 pick("muslim-wedding-gifts","Muslim wedding gifts","A search for Muslim wedding gifts. Read each listing’s contents and choose pieces the couple can actually use.","gifts","gifts",["wedding","gift"],["muslim wedding gifts","islamic wedding gifts"],["gift","jewelry-gold"],"Muslim wedding gifts"),
 pick("gifts-for-muslim-moms","Gifts for Muslim moms","A search for gifts for Muslim moms, such as a prayer mat, scarf or home piece. Match the gift to what she already uses.","gifts","gifts",["gift"],["gifts for muslim moms","gift for mom"],["gift","hijab-white"],"Muslim gifts for mom"),
 pick("gifts-for-muslim-dads","Gifts for Muslim dads","A search for gifts for Muslim dads, such as a thobe, kufi or prayer beads. Check sizing when clothing is involved.","gifts","gifts",["gift"],["gifts for muslim dads","gift for dad"],["kufi","thobe"],"Muslim gifts for dad"),
 pick("gifts-for-new-muslims","Gifts for new Muslims","A search for gifts for new Muslims, such as a beginner Qur’an translation, prayer mat or simple book. Prefer clear, practical items.","gifts","gifts",["gift"],["gifts for new muslims","new muslim gift"],["quran-cover","prayer-rugs"],"gifts for new Muslims Quran prayer mat"),
 pick("prayer-gift-set","Prayer gift set","A search for a prayer gift set. Read the contents list and check that each included item suits the recipient.","gifts","gifts",["gift","ramadan","eid"],["prayer gift set"],["gift","tasbih"],"Muslim Islamic prayer mat Quran gift set"),
 pick("ramadan-decorations","Ramadan decorations","A search for Ramadan decorations such as lanterns and table pieces. Check size and whether lights are included.","ramadan","decor",["ramadan"],["ramadan decorations","ramadan decor"],["ramadan-lantern","ramadan-iftar"],"Ramadan decorations lantern"),
 pick("ramadan-lantern-pick","Ramadan lantern","A search for a Ramadan lantern. Check dimensions and whether it is decorative or lit.","ramadan","decor",["ramadan","gift"],["ramadan lantern"],["ramadan-lantern","ramadan-iftar"],"Ramadan lantern decoration"),
 pick("dates-serving-dish","Dates serving dish","A search for a dish for serving dates at iftar. Check material, size and whether it is dishwasher safe.","ramadan","tableware",["ramadan","eid"],["dates dish","iftar serving"],["ramadan-iftar","ramadan-lantern"],"dates serving dish bowl"),
 pick("eid-gift-boxes","Eid gift boxes","A search for Eid gift boxes or bags. Check quantity, size and whether the printed design is the one you want.","eid","gifts",["eid","gift"],["eid gift boxes","eid gifts"],["gift","ramadan-iftar"],"Eid gift boxes"),
 pick("eid-table-decor","Eid table decor","A search for simple Eid table decor. Check dimensions and keep the setting practical for a family meal.","eid","decor",["eid"],["eid decorations","eid table"],["ramadan-iftar","gift"],"Eid table decorations"),
 pick("kids-islamic-books","Kids Islamic books","A search for children’s Islamic books. Check age range, illustrations and publisher.","kids-family","kids",["gift","daily"],["kids islamic books","children muslim books"],["kids-books","baby-clothes"],"Islamic books for children"),
 pick("arabic-flash-cards","Arabic alphabet flash cards","A search for physical Arabic alphabet flash cards. Check print clarity and the accuracy of the lettering on the listing photos.","kids-family","kids",["daily","gift"],["arabic flash cards","arabic alphabet"],["kids-books","books-stack"],"Arabic alphabet flash cards physical children learning"),
 pick("newborn-clothes","New baby clothes","A search for soft clothes for a newborn. Check fabric, size and washing instructions. This photo shows baby clothes, not a specific listing.","kids-family","kids",["baby","gift"],["new baby clothes","newborn gift"],["baby-clothes","gift"],"newborn baby clothes gift Muslim"),
 pick("hajj-travel-pieces","Hajj and Umrah travel pieces","A search for practical travel pieces such as a compact prayer mat and prayer beads. Check packed size and what the listing actually includes. The photograph shows a rolled rug, not an ihram garment.","everyday","essentials",["hajj","travel","prayer"],["hajj umrah travel","ihram prayer mat"],["rolled-rug","tasbih-close"],"Hajj Umrah travel prayer mat tasbih"),
 pick("family-prayer-corner","Family prayer corner pieces","A search for simple pieces that help set up a family prayer corner, such as mats and a book stand.","kids-family","essentials",["prayer","daily"],["family prayer corner"],["prayer-rugs","rehal"],"Muslim prayer corner mat stand"),
 pick("prayer-beads","Prayer beads","A search for tasbih prayer beads. Choose a bead count and material that suit your own preference.","everyday","essentials",["prayer","daily","gift","hajj"],["prayer beads","tasbih"],["tasbih-close","tasbih"],"Muslim tasbih prayer beads 33 99"),
 pick("kufi-cap","Kufi cap","A search for a kufi prayer cap. Measure head circumference and check material and fit.","everyday","essentials",["prayer","daily","eid"],["kufi","prayer cap"],["kufi","thobe"],"Muslim kufi prayer cap"),
 pick("oud-attar","Alcohol-free oud attar","A search for alcohol-free oud or attar. Verify ingredients and seller claims; no certification is implied.","everyday","essentials",["daily","gift","eid"],["oud","attar"],["attar-bottle","attar-dropper"],"alcohol free oud attar perfume oil"),
 pick("modest-dress-pick","Modest dress","A search for a modest dress. Compare length, sleeve coverage, lining and fabric.","modest-fashion","garments",["daily","eid"],["modest dress"],["hijab-white","abaya-texture"],"modest long sleeve dress women"),
 pick("modest-scarf","Modest scarf","A search for a modest scarf or wrap. Check size, opacity and fabric care.","modest-fashion","scarves",["daily"],["modest scarf","modest fashion"],["modest-scarves","hijab-white"],"modest fashion scarf wrap"),
 pick("long-modest-layer","Long modest layer","A search for a long cardigan or outer layer for modest dressing. Check length and opacity.","modest-fashion","garments",["daily"],["modest fashion","long cardigan"],["abaya-texture","modest-scarves"],"long modest cardigan women")
]);

export const GIFT_COLLECTIONS=Object.freeze([
 Object.freeze({id:"moms",title:"Gifts for Muslim Moms",blurb:"Practical picks a mother can use for prayer, dress and home.",pickIds:Object.freeze(["gifts-for-muslim-moms","jersey-hijab","luxury-prayer-mat","gold-necklace"]),query:"Muslim gifts for mom"}),
 Object.freeze({id:"dads",title:"Gifts for Muslim Dads",blurb:"Thobes, caps, beads and other gifts that depend on fit and preference.",pickIds:Object.freeze(["gifts-for-muslim-dads","mens-thobes","kufi-cap","prayer-beads"]),query:"Muslim gifts for dad"}),
 Object.freeze({id:"under-25",title:"Gifts Under $25",blurb:"This collection opens an Amazon search with a price filter in the link. Muslim Shop does not display prices.",pickIds:Object.freeze(["hijab-pins","prayer-beads","arabic-flash-cards","kufi-cap"]),query:"Muslim gifts",maxPrice:25}),
 Object.freeze({id:"wedding",title:"Islamic Wedding Gifts",blurb:"Gift searches for a Muslim wedding, from home pieces to jewelry.",pickIds:Object.freeze(["muslim-wedding-gifts","gold-necklace","decorative-lantern","prayer-gift-set"]),query:"Muslim wedding gifts"}),
 Object.freeze({id:"new-muslims",title:"Gifts for New Muslims",blurb:"Clear starting pieces: a translation, a prayer mat and a simple book.",pickIds:Object.freeze(["gifts-for-new-muslims","english-quran","travel-prayer-mat","kids-islamic-books"]),query:"gifts for new Muslims"})
]);

export const SAMPLE_QUERIES=Object.freeze([
 "Luxury prayer mat",
 "Men's thobes",
 "Muslim wedding gifts",
 "Black abayas",
 "Ramadan decorations"
]);

const CATEGORY_IDS=new Set(CATEGORIES.map(item=>item.id));
const PICK_IDS=new Set(PICKS.map(item=>item.id));

export function normalizeQuery(value){
 return String(value||"")
  .toLowerCase()
  .replace(/['’]/g,"")
  .replace(/[^a-z0-9]+/g," ")
  .trim();
}

export function categoryById(id){
 return CATEGORIES.find(item=>item.id===id)||null;
}

export function pickById(id){
 return PICKS.find(item=>item.id===id)||null;
}

export function giftById(id){
 return GIFT_COLLECTIONS.find(item=>item.id===id)||null;
}

export function pickPath(id){
 return PICK_IDS.has(id)?"/picks/"+id+".html":null;
}

export function categoryPath(id){
 return CATEGORY_IDS.has(id)?"/categories/"+id+".html":null;
}

export function giftPath(id){
 return giftById(id)?"/gifts/"+id+".html":null;
}

export function pickAmazonUrl(item){
 if(!item)return null;
 return amazonSearchUrl(item.query);
}

export function giftAmazonUrl(item){
 if(!item)return null;
 return amazonSearchUrl(item.query,item.maxPrice?{maxPrice:item.maxPrice}:{});
}

export function relatedPicks(item,limit=4){
 if(!item)return [];
 return PICKS.filter(other=>other.id!==item.id&&(other.category===item.category||other.occasions.some(occasion=>item.occasions.includes(occasion)))).slice(0,limit);
}

export function giftFinder({recipient="",band=""}={}){
 const person=GIFT_RECIPIENTS.find(item=>item.id===recipient)||GIFT_RECIPIENTS[0];
 const range=GIFT_BANDS.find(item=>item.id===band)||GIFT_BANDS[0];
 const allowed=new Set(range.pickIds);
 return person.pickIds.filter(id=>allowed.has(id)).map(id=>pickById(id)).filter(Boolean);
}

export function searchPicks({q="",category="",type="",occasion=""}={}){
 const terms=normalizeQuery(q).split(/\s+/).filter(Boolean);
 return PICKS.filter(item=>{
  if(category&&item.category!==category)return false;
  if(type&&item.type!==type)return false;
  if(occasion&&!item.occasions.includes(occasion))return false;
  if(!terms.length)return true;
  const hay=normalizeQuery([item.title,item.description,item.category,item.type,...item.occasions,...item.keywords].join(" "));
  return terms.every(term=>hay.includes(term));
 });
}

export function assertCatalog(){
 if(CATEGORIES.length!==13)throw new Error("Expected 13 categories");
 for(const category of CATEGORIES)imageById(category.imageId);
 for(const item of PICKS){
  if(!CATEGORY_IDS.has(item.category))throw new Error("Unknown category on "+item.id);
  if(!TYPES.includes(item.type))throw new Error("Unknown type on "+item.id);
  for(const occasion of item.occasions)if(!OCCASIONS.includes(occasion))throw new Error("Unknown occasion on "+item.id);
  for(const imageId of item.imageIds)imageById(imageId);
  if(!pickAmazonUrl(item)?.includes("tag=1muslimshop-20"))throw new Error("Missing tag on "+item.id);
 }
 for(const gift of GIFT_COLLECTIONS){
  for(const id of gift.pickIds)if(!PICK_IDS.has(id))throw new Error("Unknown gift pick "+id);
  if(!giftAmazonUrl(gift)?.includes("tag=1muslimshop-20"))throw new Error("Missing tag on gift "+gift.id);
 }
 for(const person of GIFT_RECIPIENTS)for(const id of person.pickIds)if(!PICK_IDS.has(id))throw new Error("Unknown gift-finder pick "+id);
 for(const range of GIFT_BANDS)for(const id of range.pickIds)if(!PICK_IDS.has(id))throw new Error("Unknown gift-band pick "+id);
 for(const occasion of SHOP_OCCASIONS)imageById(occasion.imageId);
 for(const query of SAMPLE_QUERIES){
  if(searchPicks({q:query}).length<1)throw new Error("Sample query returned no picks: "+query);
 }
 return true;
}

export function publicCatalog(){
 assertCatalog();
 return {
  categories:CATEGORIES,
  types:TYPES,
  occasions:OCCASIONS,
  picks:PICKS.map(item=>({
   id:item.id,
   title:item.title,
   description:item.description,
   category:item.category,
   type:item.type,
   occasions:item.occasions,
   keywords:item.keywords,
   imageIds:item.imageIds,
   images:item.imageIds.map(id=>{
    const image=imageById(id);
    const chosen=variant(image,1080);
    return {id,alt:image.alt,file:chosen.file,width:chosen.width,height:chosen.height,srcset:image.variants.map(part=>`/images/${part.file} ${part.width}w`).join(", ")};
   }),
   merchant:item.merchant,
   path:pickPath(item.id),
   amazonUrl:pickAmazonUrl(item)
  })),
  gifts:GIFT_COLLECTIONS.map(item=>({
   id:item.id,
   title:item.title,
   path:giftPath(item.id),
   amazonUrl:giftAmazonUrl(item)
  })),
  giftFinder:{
   recipients:GIFT_RECIPIENTS,
   bands:GIFT_BANDS
  }
 };
}
