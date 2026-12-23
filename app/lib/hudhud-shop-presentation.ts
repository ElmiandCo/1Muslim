import type {HudHudShopProduct} from "./hudhud-shopping-intent";

export type HudHudShopVoice = (text:string, options:{gesture:boolean;signal:AbortSignal;onStart?:()=>void}) =>
 Promise<"played"|"blocked"|"interrupted">;

/** An opinion about the verified listing, never invented reviews or product specs. */
export function shopProductOpinion(product:HudHudShopProduct):string{
 if(product.availability==="Out of stock")return "I’d explore the similar options while this one is out of stock.";
 if(product.availability==="Preorder")return "I’d check the expected dispatch date before choosing this preorder.";
 if(/\b(?:prayer (?:mat|rug)|sajjadah)\b/i.test(product.title))return "I’d check the dimensions and padding before choosing this for daily prayer.";
 if(/\b(?:book|qur.?an|mushaf|hadith|tafsir|seerah)\b/i.test(product.title))return "I’d check the edition, language and publisher to make sure this is the one you want.";
 if(/\bblack\b/i.test(product.title)&&/\b(?:hijab|abaya|thobe|niqab|kufi|dress|jilbab|scarf|tunic)\b/i.test(product.title))return "My take: black is an easy color to pair with different outfits. Check the size and fabric details before choosing.";
 if(/\bchiffon\b/i.test(product.title))return "I’d shortlist this chiffon style for a dressed-up look, then check the dimensions and care details.";
 if(/\b(?:jersey|modal)\b/i.test(product.title))return "I’d shortlist this style for an everyday look. Check the fabric details and dimensions at the store.";
 return "I’d compare the details and return options with the similar items before deciding.";
}

export function shopProductNarration(product:HudHudShopProduct):string{
 const price=product.price?", listed at "+product.price:"";
 const stock=product.availability==="In stock"?" The store lists it as in stock.":"";
 return product.title+" from "+product.merchant+price+"."+stock+" "+shopProductOpinion(product);
}

/** Small details are extracted only from the merchant's verified title. */
export function shopProductDetails(product:HudHudShopProduct):string[]{
 const materials=product.title.match(/\b(?:jersey|chiffon|modal|cotton|linen|silk|satin|leather|hardcover|paperback|embroidered|padded)\b/gi)||[];
 return [...new Set(materials.map(word=>word[0].toUpperCase()+word.slice(1).toLowerCase()))].slice(0,2);
}

export function shopMerchantHome(product:HudHudShopProduct):string{
 try{const url=new URL(product.productUrl);return url.protocol==="https:"?url.origin:product.productUrl}
 catch{return product.productUrl}
}
