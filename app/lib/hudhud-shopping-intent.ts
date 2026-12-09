export type HudHudShopProduct={
 title:string;merchant:string;productUrl:string;imageUrl:string|null;price:string|null;
 availability:"In stock"|"Out of stock"|"Preorder"|null;checkedAt:string;comparison:string|null;
};

// Keep educational, Qur'an reading and image requests in their usual flows.
// Sending a category and a small number of known modifiers also keeps personal
// details and raw speech out of retailer searches, URLs and shared caches.
const categories=[
 ["prayer mat",/\b(?:prayer (?:mats?|rugs?)|sajjadahs?)\b/],
 ["Islamic book",/\b(?:islamic books?|hadith books?|tafsir|seerah)\b/],
 ["Quran",/\b(?:qur['’]?ans?|mushafs?)\b/],
 ["hijab",/\bhijabs?\b/],["niqab",/\bniqabs?\b/],["abaya",/\babayas?\b/],
 ["thobe",/\b(?:thobes?|thawbs?|jubbahs?)\b/],["kufi",/\b(?:kufis?|prayer caps?)\b/],
 ["Jerusalem",/\b(?:jerusalem|al[ -]aqsa|al[ -]quds)\b/],
 ["Palestine",/\b(?:palestine|palestinian|tatreez|keffiyehs?)\b/],
 ["modest fashion",/\bmodest (?:fashion|clothing|dresses?|wear)\b/],
 ["Islamic decor",/\b(?:islamic (?:home )?(?:wall art|decor|art)|islamic calligraphy)\b/]
] as const;
const clean=(s:string)=>s.toLowerCase().replace(/[-_]+/g," ").replace(/\s+/g," ").trim();
const modifiers=/\b(?:black|white|red|blue|navy|green|pink|brown|purple|grey|gray|beige|silk|jersey|chiffon|cotton|modal|satin|linen|english|arabic|embroidered|padded|leather|hardcover|paperback|necklace|bracelet|scarf|poster|keffiyeh|tatreez|pendant)\b/g;
export function productCategory(q:string){return categories.find(([,pattern])=>pattern.test(clean(q)))?.[0]}
export function hudHudShoppingIntent(input:string){
 if(!input||input.length>300)return null;
 const q=clean(input);
 if(/[@:/]|\b(?:my|private|address|account|secret|medical|contact|cancel|don['’]?t|never|do not|not|no|without|explain|read|recite|verse|surah|ayah|photos?|pictures?|images?|history|meaning|how to|why|haram|halal)\b/.test(q))return null;
 if(!/\b(?:shop(?:ping)? (?:for |online )?|buy|purchase|where (?:can|do) i (?:get|find)|for sale|compare prices?|prices? (?:of|for)|how much (?:does|is|are)|on sale|order online|show me (?:some )?(?:products|deals|prices))\b/.test(q))return null;
 const category=productCategory(q);
 if(!category)return null;
 const terms=[...new Set(q.match(modifiers)||[])].slice(0,3);
 return [...terms,category].join(" ");
}
const equivalentWords=(s:string)=>clean(s).replace(/\bgrey\b/g,"gray").replace(/\bqur['’]an\b/g,"quran");
export function relevantListing(title:string,subject:string){
 const category=productCategory(subject);
 if(!category||!title||title.length>200)return false;
 const t=equivalentWords(title);
 if(/\b(?:samples?|gift cards?|mystery box|accessories|hangers?|pins?|magnets?|storage|underscarf|undercap|instant download|digital download|ebook)\b/.test(t))return false;
 const exact=categories.find(([id])=>id===category)?.[1];
 const matches=exact?.test(t)||
  (category==="modest fashion"&&/\b(?:abaya|dress|tunic|jilbab)\b/.test(t))||
  (category==="Islamic book"&&/\b(?:islam|muslim|sahih|hadith|seerah|tafsir|prophet)\b/.test(t))||
  (category==="Islamic decor"&&/\b(?:islamic|allah|bismillah|ayatul kursi|masjid)\b/.test(t)&&/\b(?:decor|print|art|frame|wall|canvas)\b/.test(t));
 if(!matches)return false;
 if(category==="Quran"&&/\b(?:stands?|holder|cover only|bag|bookmark|pillow|speaker|lamp|case|box only)\b/.test(t))return false;
 if(category==="hijab"&&/\b(?:cap|inner|undercaps?|under hijab|bundle|pack of|organizer)\b/.test(t))return false;
 return (equivalentWords(subject).match(modifiers)||[]).every(m=>(" "+t.replace(/[^a-z0-9]+/g," ")+" ").includes(" "+m+" "));
}
// Compare the same edition or model, or like-for-like variants of a single
// named clothing line at a single store. Similar is the broader category.
export function comparisonKey(title:string,subject:string,merchant:string,gtin?:unknown){
 if(typeof gtin==="string"&&/^(?:\d{8}|\d{12,14})$/.test(gtin))return "gtin-"+gtin;
 if(!["hijab","abaya","thobe","kufi","niqab","prayer mat"].includes(productCategory(subject)||""))return null;
 const line=equivalentWords(title).replace(/\b(?:black|white|red|blue|navy|green|pink|brown|purple|gray|beige|jet)\b/g," ").replace(/[^a-z0-9]+/g," ").trim();
 return line.split(" ").length>=2?merchant+"|"+line:null;
}
