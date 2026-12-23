export type HudHudShopProduct={
 title:string;merchant:string;productUrl:string;imageUrl:string|null;price:string|null;
 availability:"In stock"|"Out of stock"|"Preorder"|null;checkedAt:string;comparison:string|null;
 videoUrl?:string|null;
};

// Keep educational, Qur'an reading and pure image requests in their usual flows.
// Sending a category and a small number of known modifiers also keeps personal
// details and raw speech out of retailer searches, URLs and shared caches.
const categories=[
 // Specific physical accessories must precede Quran so a stand is never
 // substituted for the scripture itself (or vice versa).
 ["Quran stand",/\b(?:qur['’]?an (?:stands?|holders?)|rehals?|rahles?)\b/],
 ["prayer beads",/\b(?:prayer beads?|tasbihs?|tasbeehs?|tesbihs?|misbahas?)\b/],
 ["prayer clothing",/\bprayer (?:clothing|clothes|dress(?:es)?|gowns?|outfits?|garments?)\b/],
 ["Islamic learning",/\b(?:(?:islamic|muslim) (?:learning(?: toys?)?|toys?|games?|puzzles?|activity books?)|arabic (?:alphabet |learning )?(?:toys?|games?|puzzles?|flash ?cards?))\b/],
 ["Islamic gift",/\b(?:islamic|muslim|eid|ramadan) gift(?:s| sets?| boxes)?\b/],
 ["prayer mat",/\b(?:(?:prayer|salah|salat) (?:mats?|rugs?)|sajjadahs?|janamaz)\b/],
 ["Islamic book",/\b(?:islamic books?|hadith books?|tafsir|seerah)\b/],
 ["Quran",/\b(?:qur['’]?ans?|mushafs?)\b/],
 ["hijab",/\bhijabs?\b/],["niqab",/\bniqabs?\b/],["abaya",/\babayas?\b/],
 ["thobe",/\b(?:thobes?|thawbs?|jubbahs?)\b/],["kufi",/\b(?:kufis?|prayer caps?)\b/],
 ["Jerusalem",/\b(?:jerusalem|al[ -]aqsa|al[ -]quds)\b/],
 ["Palestine",/\b(?:palestine|palestinian|tatreez|keffiyehs?)\b/],
 ["modest fashion",/\bmodest (?:fashion|clothing|dresses?|wear)\b/],
 ["Islamic decor",/\b(?:islamic (?:home )?(?:wall art|decor|art)|islamic calligraphy)\b/]
] as const;
const clean=(s:string)=>s.toLowerCase().replace(/[-_]+/g," ").replace(/\b(?:children(?:['’]s)?|child['’]s|kids?)\b/g,"kids").replace(/\s+/g," ").trim();
const modifiers=/\b(?:black|white|red|blue|navy|green|pink|brown|purple|grey|gray|beige|silk|jersey|chiffon|cotton|modal|satin|linen|english|arabic|embroidered|padded|leather|hardcover|paperback|necklace|bracelet|scarf|poster|keffiyeh|tatreez|pendant|kids|wooden|interactive|ramadan|eid)\b/g;
export function productCategory(q:string){return categories.find(([,pattern])=>pattern.test(clean(q)))?.[0]}
// Keep a verified USD ceiling in the canonical subject across voice, Home,
// cache and server. Only bounded numeric amounts and fixed vocabulary leave
// the device; retailer searches never receive raw speech.
export function shoppingBudget(q:string){
 const match=q.match(/\b(under|below|less than|up to|at most|maximum(?: of)?|max(?:imum)? budget(?: of)?)\s+(?:usd\s*|\$\s*)?(\d{1,7}(?:\.\d{1,2})?)(?:\s*(?:us dollars?|dollars?|usd|bucks))?\s*[.!?]*$/i);
 if(!match||match.index===undefined)return null;
 const maximum=Number(match[2]);
 if(!Number.isFinite(maximum)||maximum<=0)return null;
 const inclusive=!/^(?:under|below|less than)$/i.test(match[1]);
 return {subject:q.slice(0,match.index).trim(),maximum,inclusive};
}
export function priceMatchesShoppingBudget(price:string|null,subject:string){
 const budget=shoppingBudget(subject);
 if(!budget)return true;
 // Unknown, non-USD and conflicting variant prices cannot satisfy a USD ceiling.
 if(!price||!/^USD \d{1,7}(?:\.\d{1,3})?$/.test(price))return false;
 const amount=Number(price.slice(4));
 return budget.inclusive?amount<=budget.maximum:amount<budget.maximum;
}
function naturalProductRequest(q:string,category:string,imagesToBuy=false,allowBareBudget=false){
 // A direct request for a physical item can open Shop without the word
 // "buy". A mention inside a story or an educational question cannot.
 const direct=q.replace(/^(?:(?:hey|hi)[,\s]+)?(?:hud\s?hud[,\s]+)?(?:please[,\s]+)?(?:(?:can|could|would) you\s+)?(?:please\s+)?/,"");
 const buying=imagesToBuy?direct.match(/^(?:i (?:want|would like) to )?(?:buy|purchase|shop(?:ping)? for)\s+(.+)$/)?.[1]:undefined;
 let request=buying||direct.match(/^(?:show|find|get)\s+(?:me\s+)?(.+?)[.!?]*$/)?.[1]||(!imagesToBuy&&allowBareBudget?direct:undefined);
 if(!request)return false;
 if(imagesToBuy){
  // A photo of a shop interior or a sign saying "buy" is still a photo
  // request. Require a direct purchase or a purchase suffix, then validate
  // the remaining words as a product rather than a described scene.
  const suffix=/\b(?:to buy|to purchase|for sale|on sale)\s*[.!?]*$/;
  if(!buying&&!suffix.test(request))return false;
  request=request.replace(suffix," ").replace(/\b(?:photos?|pictures?|images?|of|with)\b/g," ");
 }else if(["Quran","Jerusalem","Palestine"].includes(category)||
  (category==="Islamic book"&&!/\bbooks?\b/.test(request))||
  (category==="Islamic learning"&&!/\b(?:toys?|games?|puzzles?|activity books?|flash ?cards?)\b/.test(request)))return false;
 const pattern=categories.find(([id])=>id===category)?.[1];
 if(!pattern)return false;
 // Bound the natural request to the same public vocabulary used by the
 // merchant search. Unrecognized context stays with the usual assistant.
 const remainder=request.replace(pattern," ").replace(modifiers," ")
  .replace(/\b(?:a|an|the|some|real|actual|new|products?|options|please|in|for|online|now)\b/g," ")
  .replace(/[,.!?]/g," ").trim();
 return !remainder;
}
export function hudHudShoppingIntent(input:string){
 if(!input||input.length>300)return null;
 // Reject signed amounts before clean() normalizes word-separating hyphens.
 const rawBudget=input.replace(/\s+/g," ").match(/\b(?:under|below|less than|up to|at most|maximum(?: of)?|max(?:imum)? budget(?: of)?)\s+(.+)$/i);
 if(rawBudget&&/[-−+]/.test(rawBudget[1]))return null;
 const q=clean(input);
 if(/[@:/]|\b(?:my|private|address|account|secret|medical|contact|cancel|don['’]?t|never|do not|not|no|without|explain|read|recite|verse|surah|ayah|history|meaning|how to|why|haram|halal)\b/.test(q))return null;
 const purchase=/\b(?:shop(?:ping)? (?:for |online )?|buy|purchase|where (?:can|do) i (?:get|find)|for sale|compare prices?|prices? (?:of|for)|how much (?:does|is|are)|on sale|order online|show me (?:some )?(?:products|deals|prices))\b/.test(q);
 // "Pictures of hijabs to buy" is a product request. "Pictures of hijabs"
 // still uses image search. Purchase wording never overrides the guards above.
 const budget=shoppingBudget(q);
 const request=budget?.subject||q;
 const category=productCategory(request);
 if(/\b(?:photos?|pictures?|images?)\b/.test(request)&&
  (!purchase||!category||!naturalProductRequest(request,category,true)))return null;
 if(!category||(!purchase&&!naturalProductRequest(request,category,false,!!budget)))return null;
 // Do not silently broaden a request that contains an unsupported price ceiling.
 if(/\b(?:under|below|less than|up to|at most|maximum|max(?:imum)? budget)\b/i.test(request))return null;
 const terms=[...new Set(request.match(modifiers)||[])].slice(0,3);
 const subject=[...terms,category].join(" ");
 return budget?subject+(budget.inclusive?" up to $":" under $")+budget.maximum:subject;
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
  (category==="Islamic decor"&&/\b(?:islamic|allah|bismillah|ayatul kursi|masjid)\b/.test(t)&&/\b(?:decor|print|art|frame|wall|canvas)\b/.test(t))||
  // These named physical learning ranges are verified on the publisher's
  // catalogue. Generic toys, electronics and downloadable worksheets fail.
  (category==="Islamic learning"&&/\b(?:sultan game|sahaba cards|box of manners|(?:ramadan|hajj|umrah) activity books?|(?:arabic|quran) (?:alphabet |learning )?(?:flash ?cards?|puzzles?|learning pad))\b/.test(t))||
  (category==="Islamic gift"&&/\b(?:gift sets?|gift boxes?)\b/.test(t)&&/\b(?:islamic|muslim|quran|prayer|eid|ramadan|palestine|tatreez)\b/.test(t));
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
