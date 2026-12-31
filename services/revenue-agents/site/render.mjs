// Deterministic HTML renderer for the Muslim Shop storefront.
import {AMAZON_ASSOCIATE_TAG} from "../affiliate-links.mjs";
import {IMAGE_CREDITS,PAGE_IMAGES,collectionImage,guideImages,ogImage,picture} from "./images.mjs";
import {SITE_ORIGIN} from "./config.mjs";
import {CATEGORIES,GIFT_BANDS,GIFT_COLLECTIONS,GIFT_RECIPIENTS,OCCASIONS,PICKS,SHOP_OCCASIONS,TYPES,categoryById,categoryPath,giftAmazonUrl,giftFinder,giftPath,pickAmazonUrl,pickPath,relatedPicks} from "./catalog.mjs";
import {PROMO_CLIPS,clipByHref,clipSources} from "./clips.mjs";

export {SITE_ORIGIN};
export const SITE_NAME="Muslim Shop";

const esc=value=>String(value)
 .replaceAll("&","&amp;")
 .replaceAll("<","&lt;")
 .replaceAll(">","&gt;")
 .replaceAll('"',"&quot;");

const LOGO=`<svg class="logo-mark" viewBox="0 0 64 64" width="40" height="40" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#0b1220"/><rect x="18" y="18" width="28" height="28" fill="none" stroke="#c4a46a" stroke-width="2"/><rect x="18" y="18" width="28" height="28" fill="none" stroke="#c4a46a" stroke-width="2" transform="rotate(45 32 32)"/><circle cx="32" cy="32" r="4.5" fill="#1f6b52"/></svg>`;

const PATTERN=`<svg class="pattern" viewBox="0 0 120 120" aria-hidden="true"><rect x="28" y="28" width="64" height="64" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="28" y="28" width="64" height="64" fill="none" stroke="currentColor" stroke-width="1.2" transform="rotate(45 60 60)"/><circle cx="60" cy="60" r="12" fill="none" stroke="currentColor" stroke-width="1"/></svg>`;

const INTRO=`<div class="intro" data-intro hidden>
<button type="button" class="intro-skip" data-intro-skip>Skip intro</button>
<div class="intro-mark">
<svg class="intro-star" viewBox="0 0 120 120" aria-hidden="true"><rect x="28" y="28" width="64" height="64" fill="none" stroke="#c4a46a" stroke-width="1.8"/><rect x="28" y="28" width="64" height="64" fill="none" stroke="#c4a46a" stroke-width="1.8" transform="rotate(45 60 60)"/></svg>
<p class="intro-word">Muslim Shop</p>
</div>
</div>`;

function layout({title,description,path,body,disclosure,imageId}){
 const url=SITE_ORIGIN+(path==="/"?"/":path);
 const og=ogImage(imageId||PAGE_IMAGES.fallback);
 const ogUrl=SITE_ORIGIN+og.path;
 return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="p:domain_verify" content="f5b61fdffa8d589df7ca78b391da9563"/>
<title>${esc(title)} · ${SITE_NAME}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(ogUrl)}">
<meta property="og:image:width" content="${og.width}">
<meta property="og:image:height" content="${og.height}">
<meta property="og:image:alt" content="${esc(og.alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogUrl)}">
<meta name="twitter:image:alt" content="${esc(og.alt)}">
<link rel="canonical" href="${esc(url)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/styles.css">
<script type="module" src="/app.js"></script>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
${INTRO}
<header class="site-header">
<div class="bar">
<a class="brand" href="/">${LOGO}<span>Muslim Shop</span></a>
<form class="nav-search" action="/search.html" method="get" role="search">
<label class="sr-only" for="nav-q">Search</label>
<input id="nav-q" name="q" type="search" placeholder="Search" autocomplete="off">
</form>
<nav class="desk-nav" aria-label="Primary">
<a href="/search.html">Search</a>
<a href="/categories.html">Categories</a>
<a href="/favorites.html">Favorites <span data-fav-count>0</span></a>
<a href="/list.html">Shopping List <span data-list-count>0</span></a>
</nav>
</div>
</header>
<main id="content">
<p class="disclosure wrap" role="note">${esc(disclosure)}</p>
${body}
</main>
<nav class="mobile-nav" aria-label="Mobile">
<a href="/" data-nav="/">Home</a>
<a href="/search.html" data-nav="/search.html">Search</a>
<a href="/categories.html" data-nav="/categories.html">Categories</a>
<a href="/favorites.html" data-nav="/favorites.html">Favorites</a>
<a href="/list.html" data-nav="/list.html">List</a>
</nav>
<footer>
<div class="wrap">
<p>${esc(disclosure)}</p>
<p class="note">Muslim Shop shows curated shopping searches, not verified Amazon listings. Photos are licensed images chosen to show the kind of item. No prices, ratings or reviews are published here. Amazon links use tag ${esc(AMAZON_ASSOCIATE_TAG)}.</p>
<p><a href="/about.html">About and disclosure</a> · <a href="/privacy.html">Privacy</a> · <a href="/guides.html">Buying notes</a> · <a href="/about.html#image-credits">Image credits</a></p>
</div>
</footer>
</body>
</html>
`;
}

function amazonSafe(href){
 if(!href||!href.includes("tag="+AMAZON_ASSOCIATE_TAG))throw new Error("Amazon URL missing approved tag");
 return href;
}

function shopLink(href,label="Shop on Amazon"){
 return `<a class="shop" href="${esc(amazonSafe(href))}" rel="sponsored nofollow noopener" target="_blank">${esc(label)}</a>`;
}

function pickCard(item){
 const category=categoryById(item.category);
 const search=[item.title,item.description,item.category,item.type,...item.occasions,...item.keywords].join(" ");
 return `<article class="pick-card" data-pick="${esc(item.id)}" data-category="${esc(item.category)}" data-type="${esc(item.type)}" data-occasions="${esc(item.occasions.join(" "))}" data-search="${esc(search)}">
<a class="pick-media" href="${esc(pickPath(item.id))}">${picture(item.imageIds[0],{className:"pick-image",sizes:"(min-width: 900px) 22rem, 100vw"})}</a>
<div class="pick-body">
<p class="merchant">${esc(item.merchant)} · ${esc(category.title)}</p>
<h3><a href="${esc(pickPath(item.id))}">${esc(item.title)}</a></h3>
<p>${esc(item.description)}</p>
<div class="pick-actions">
<button type="button" class="heart" data-favorite="${esc(item.id)}" aria-pressed="false" aria-label="Save ${esc(item.title)} to favorites">♡</button>
${shopLink(pickAmazonUrl(item))}
</div>
<p class="disclosure tight">${esc("As an Amazon Associate, we earn from qualifying purchases.")}</p>
</div>
</article>`;
}

function categoryRail(){
 return `<div class="rail" data-carousel aria-label="Categories">${CATEGORIES.map(category=>`<a class="rail-card" href="${esc(categoryPath(category.id))}">${picture(category.imageId,{className:"rail-image",sizes:"78vw"})}<span>${esc(category.title)}</span></a>`).join("")}</div>`;
}

function optionList(values,label){
 return `<option value="">${esc(label)}</option>`+values.map(value=>`<option value="${esc(value)}">${esc(value)}</option>`).join("");
}

function promoVideo(clip,{eager=false}={}){
 const sources=clipSources(clip);
 const poster=picture(clip.posterImage,{eager,className:eager?"hero-image":"watch-poster",sizes:eager?"(min-width: 900px) 28rem, 100vw":"(min-width: 760px) 22rem, 100vw"});
 return `<div class="promo-frame">
${poster}
<video class="promo-video" muted loop playsinline preload="metadata" poster="${esc(sources.poster)}" data-promo-video data-mobile-webm="${esc(sources.mobileWebm)}" data-mobile-mp4="${esc(sources.mobileMp4)}" data-desktop-webm="${esc(sources.desktopWebm)}" data-desktop-mp4="${esc(sources.desktopMp4)}" aria-label="${esc(clip.title)}"></video>
</div>`;
}

function heroCarousel(){
 const slides=PROMO_CLIPS.map((clip,index)=>`<figure class="hero-slide${index?"":" is-active"}" data-hero-slide ${index?"hidden":""}>
${promoVideo(clip,{eager:index===0})}
<figcaption><a href="${esc(clip.href)}">${esc(clip.title)}</a></figcaption>
</figure>`).join("");
 const dots=PROMO_CLIPS.map((clip,index)=>`<button type="button" class="hero-dot${index?"":" is-active"}" data-hero-dot="${index}" aria-label="Show ${esc(clip.title)}" aria-pressed="${index?"false":"true"}"></button>`).join("");
 return `<div class="hero-media" data-hero-carousel>
${slides}
<div class="hero-controls">
<button type="button" class="hero-pause" data-hero-pause aria-pressed="false">Pause</button>
<div class="hero-dots" aria-label="Promo clips">${dots}</div>
</div>
</div>`;
}

function watchGuide(href){
 const clip=clipByHref(href);
 if(!clip)return "";
 return `<section class="watch-guide" data-watch-guide>
<h2>Watch the guide</h2>
<p class="note">${esc(clip.title)}. The clip uses licensed photographs from this site. It is an ad for Muslim Shop.</p>
${promoVideo(clip)}
<p><a href="${esc(clip.href)}">${esc(clip.title)}</a></p>
</section>`;
}

function giftFinderSection(){
 const recipients=GIFT_RECIPIENTS.map(item=>`<option value="${esc(item.id)}">${esc(item.label)}</option>`).join("");
 const bands=GIFT_BANDS.map(item=>`<option value="${esc(item.id)}">${esc(item.label)}</option>`).join("");
 const initial=giftFinder({recipient:"mom",band:"everyday"});
 return `<section class="wrap reveal" data-gift-finder aria-labelledby="finder-title">
<div class="section-head"><h2 id="finder-title">Gift finder</h2></div>
<p class="note">Choose a recipient and a band. Bands describe the kind of gift, not a price. Muslim Shop does not display prices.</p>
<form class="finder" data-gift-form>
<label>Recipient <select name="recipient">${recipients}</select></label>
<label>Band <select name="band">${bands}</select></label>
</form>
<p data-gift-status>${initial.length} shopping ${initial.length===1?"pick":"picks"}</p>
<div class="masonry" data-gift-results>${initial.map(pickCard).join("\n")}</div>
</section>`;
}

export function renderHome(content){
 const featured=PICKS.filter(item=>["luxury-prayer-mat","arabic-quran","black-abayas","mens-thobes","ramadan-lantern-pick","oud-attar","gold-necklace","prayer-beads"].includes(item.id));
 const gifts=GIFT_COLLECTIONS.map(gift=>`<a class="gift-card" href="${esc(giftPath(gift.id))}"><strong>${esc(gift.title)}</strong><span>${esc(gift.blurb)}</span></a>`).join("");
 const occasions=SHOP_OCCASIONS.map(item=>`<a class="occasion-card" href="/search.html?occasion=${esc(item.occasion)}">${picture(item.imageId,{className:"occasion-image",sizes:"(min-width: 720px) 16rem, 70vw"})}<span><strong>${esc(item.title)}</strong><em>${esc(item.blurb)}</em></span></a>`).join("");
 const guides=content.guides.map(guide=>`<a class="text-link" href="${esc(guide.path)}">${esc(guide.title)}</a>`).join("");
 return layout({
  title:"Everything You Love. Inspired by Faith.",
  description:"Discover curated shopping picks, everyday essentials and thoughtful gifts for the Muslim lifestyle.",
  path:"/",
  disclosure:content.disclosure,
  imageId:PAGE_IMAGES.homeHero,
  body:`<section class="hero">
<div class="hero-pattern" aria-hidden="true">${PATTERN}${PATTERN}</div>
<div class="wrap hero-grid">
<div class="hero-copy">
<p class="eyebrow">Muslim Shop</p>
<h1>Everything You Love. Inspired by Faith.</h1>
<p class="lede">Close-up picks for prayer, dress, home and gifts. Each photograph shows the kind of item. Open a pick, then shop the search on Amazon.</p>
<div class="hero-actions">
<a class="button" href="/search.html">Explore Products</a>
<a class="button ghost" href="/categories.html">Shop Collections</a>
</div>
</div>
${heroCarousel()}
</div>
</section>
<section class="carousel-band reveal" aria-labelledby="categories-title"><div class="wrap section-head"><h2 id="categories-title">Categories</h2><a href="/categories.html">See all</a></div>${categoryRail()}</section>
<section class="wrap reveal" aria-labelledby="occasion-title"><div class="section-head"><h2 id="occasion-title">Shop by occasion</h2></div><div class="occasion-grid">${occasions}</div></section>
${giftFinderSection()}
<section class="wrap reveal" aria-labelledby="discover-title"><div class="section-head"><h2 id="discover-title">Discover</h2><a href="/search.html">Search picks</a></div><div class="masonry">${featured.map(pickCard).join("\n")}</div></section>
<section class="wrap reveal" aria-labelledby="gifts-title"><div class="section-head"><h2 id="gifts-title">Gift collections</h2></div><div class="gift-grid">${gifts}</div></section>
<section class="wrap notes reveal" aria-labelledby="notes-title"><h2 id="notes-title">Buying notes</h2><p>Longer original checks stay available if you want them before you shop.</p><p class="link-row">${guides}</p></section>`
 });
}

export function renderCategories(content){
 const cards=CATEGORIES.map(category=>`<a class="category-tile" href="${esc(categoryPath(category.id))}">${picture(category.imageId,{className:"tile-image",sizes:"(min-width: 720px) 20rem, 80vw"})}<span><strong>${esc(category.title)}</strong><em>${esc(category.blurb)}</em></span></a>`).join("");
 return layout({
  title:"Categories",
  description:"Shop Muslim lifestyle categories, from prayer mats and Qur’ans to modest fashion and gifts.",
  path:"/categories.html",
  disclosure:content.disclosure,
  imageId:"prayer-rugs",
  body:`<section class="wrap page-head"><h1>Categories</h1><p>Open a collection, then choose a shopping pick.</p></section><section class="wrap category-grid">${cards}</section>`
 });
}

export function renderCategory(category,content){
 const picks=PICKS.filter(item=>item.category===category.id);
 return layout({
  title:category.title,
  description:category.blurb,
  path:categoryPath(category.id),
  disclosure:content.disclosure,
  imageId:category.imageId,
  body:`<article class="category-page" data-collection-page="${esc(category.id)}"><div class="category-hero">${picture(category.imageId,{eager:true,className:"cover",sizes:"100vw"})}</div><div class="wrap"><p class="eyebrow">Category</p><h1>${esc(category.title)}</h1><p>${esc(category.blurb)}</p><p class="note">These are curated shopping searches. Open a pick for details, or shop the search on Amazon.</p>${watchGuide(categoryPath(category.id))}<div class="masonry">${picks.map(pickCard).join("\n")}</div><p class="disclosure">${esc(content.disclosure)}</p></div></article>`
 });
}

export function renderPick(item,content){
 const category=categoryById(item.category);
 const slides=item.imageIds.map((id,index)=>`<figure data-slide ${index? "hidden":""}>${picture(id,{eager:index===0,className:"gallery-image",sizes:"(min-width: 900px) 40rem, 100vw"})}</figure>`).join("");
 const thumbs=item.imageIds.map((id,index)=>`<button type="button" class="thumb" data-gallery-thumb="${index}" aria-label="Show image ${index+1}">${picture(id,{className:"thumb-image",sizes:"5rem"})}</button>`).join("");
 const related=relatedPicks(item).map(pickCard).join("\n");
 return layout({
  title:item.title,
  description:item.description,
  path:pickPath(item.id),
  disclosure:content.disclosure,
  imageId:item.imageIds[0],
  body:`<article class="wrap detail" data-pick-page="${esc(item.id)}" data-category="${esc(item.category)}">
<div class="gallery" data-gallery>${slides}<div class="thumbs">${thumbs}</div><div class="gallery-nav"><button type="button" data-gallery-prev>Previous image</button><button type="button" data-gallery-next>Next image</button></div></div>
<div class="detail-copy">
<p class="eyebrow"><a href="${esc(categoryPath(category.id))}">${esc(category.title)}</a></p>
<h1>${esc(item.title)}</h1>
<p class="merchant">Merchant: ${esc(item.merchant)}</p>
<p>${esc(item.description)}</p>
<ul class="facts"><li>Type: ${esc(item.type)}</li><li>Occasion: ${esc(item.occasions.join(", "))}</li><li>This page does not show a price, rating or review.</li></ul>
<div class="pick-actions">
<button type="button" class="heart" data-favorite="${esc(item.id)}" aria-pressed="false" aria-label="Save ${esc(item.title)} to favorites">♡</button>
<button type="button" class="button ghost" data-list="${esc(item.id)}">Add to shopping list</button>
${shopLink(pickAmazonUrl(item))}
</div>
<p class="disclosure">${esc(content.disclosure)}</p>
<p class="note">The photographs are licensed images for this shopping search. They are not Amazon product photos.</p>
</div>
</article>
<section class="wrap reveal"><h2>Related picks</h2><div class="masonry">${related}</div></section>`
 });
}

export function renderSearch(content){
 const categoryOptions=`<option value="">All categories</option>`+CATEGORIES.map(category=>`<option value="${esc(category.id)}">${esc(category.title)}</option>`).join("");
 return layout({
  title:"Search",
  description:"Search curated Muslim Shop picks by phrase, category, type or occasion.",
  path:"/search.html",
  disclosure:content.disclosure,
  imageId:"quran-cover",
  body:`<section class="wrap page-head"><h1>Search</h1><p>Try “Luxury prayer mat”, “Men’s thobes”, “Muslim wedding gifts”, “Black abayas” or “Ramadan decorations”.</p>
<form class="filters" action="/search.html" method="get" data-search-form>
<label>Search <input name="q" type="search" placeholder="Luxury prayer mat"></label>
<label>Category <select name="category">${categoryOptions}</select></label>
<label>Type <select name="type">${optionList(TYPES,"All types")}</select></label>
<label>Occasion <select name="occasion">${optionList(OCCASIONS,"All occasions")}</select></label>
<button class="button" type="submit">Search</button>
</form>
<p data-search-status>${PICKS.length} shopping picks</p>
<div class="masonry" data-search-root>${PICKS.map(pickCard).join("\n")}</div>
</section>`
 });
}

export function renderFavorites(content){
 return layout({
  title:"Favorites",
  description:"Favorites saved only in this browser.",
  path:"/favorites.html",
  disclosure:content.disclosure,
  imageId:"gift",
  body:`<section class="wrap page-head"><h1>Favorites</h1><p>Saved only on this device, in this browser. No account is required.</p><div data-saved-root="favorites"><div class="empty-state"><p>No favorites saved yet.</p><p>Tap the heart on a pick to keep it here.</p><a class="button" href="/search.html">Browse picks</a></div></div></section>`
 });
}

export function renderList(content){
 return layout({
  title:"Shopping List",
  description:"A shopping list stored only in this browser. This is not a checkout.",
  path:"/list.html",
  disclosure:content.disclosure,
  imageId:"gift",
  body:`<section class="wrap page-head"><h1>Shopping List</h1><p>This is a shopping list, not a checkout. Muslim Shop does not take payment or place orders.</p><div data-saved-root="list"><div class="empty-state"><p>Your shopping list is empty. This list is not a checkout.</p><p>Add a pick when you want to remember it for later.</p><a class="button" href="/search.html">Browse picks</a></div></div></section>`
 });
}

export function renderGift(gift,content){
 const picks=gift.pickIds.map(id=>PICKS.find(item=>item.id===id)).filter(Boolean);
 return layout({
  title:gift.title,
  description:gift.blurb,
  path:giftPath(gift.id),
  disclosure:content.disclosure,
  imageId:picks[0]?.imageIds[0]||"gift",
  body:`<article class="wrap" data-collection-page="${esc(gift.id)}"><p class="eyebrow">Gift collection</p><h1>${esc(gift.title)}</h1><p>${esc(gift.blurb)}</p><p>${shopLink(giftAmazonUrl(gift),"Shop this gift search on Amazon")}</p><p class="disclosure">${esc(content.disclosure)}</p>${watchGuide(giftPath(gift.id))}<div class="masonry">${picks.map(pickCard).join("\n")}</div></article>`
 });
}

export function renderGuidesIndex(content){
 const guides=content.guides.map(guide=>{
  const images=guideImages(guide.id,guide.checks.length);
  return `<article class="note-card">${picture(images.cover,{className:"card-image",sizes:"(min-width: 720px) 20rem, 100vw"})}<div><h2><a href="${esc(guide.path)}">${esc(guide.title)}</a></h2><p>${esc(guide.summary)}</p></div></article>`;
 }).join("\n");
 return layout({
  title:"Buying notes",
  description:"Original buying notes for prayer essentials, modest clothing, Qur’an reading and related categories.",
  path:"/guides.html",
  disclosure:content.disclosure,
  imageId:"quran-cover",
  body:`<section class="wrap page-head"><h1>Buying notes</h1><p>These longer notes remain available beside the shopping collections.</p></section><section class="wrap note-list">${guides}</section>`
 });
}

export function renderGuide(guide,content){
 const images=guideImages(guide.id,guide.checks.length);
 const related=guide.related.map(item=>`<li><a href="${esc(item.path)}">${esc(item.title)}</a> — ${esc(item.tip)} ${shopLink(amazonSafe(item.url),"Explore "+item.title)}</li>`).join("\n");
 const checks=guide.checks.map((check,index)=>`<li class="point">${picture(images.checks[index],{className:"point-image",sizes:"(min-width: 720px) 40rem, 100vw"})}<p>${esc(check)}</p></li>`).join("\n");
 const scout=guide.scoutNotes?`<section><h2>Editorial checks from the original guide</h2>${images.scout?picture(images.scout,{className:"point-image",sizes:"(min-width: 720px) 40rem, 100vw"}):""}<pre class="note" style="white-space:pre-wrap;font:inherit">${esc(guide.scoutNotes)}</pre></section>`:"";
 return layout({
  title:guide.title,
  description:guide.summary.slice(0,160),
  path:guide.path,
  disclosure:content.disclosure,
  imageId:images.cover,
  body:`<article class="wrap page">${picture(images.cover,{eager:true,className:"cover",sizes:"100vw"})}<p class="eyebrow">${esc(guide.category)}</p><h1>${esc(guide.title)}</h1><p>${esc(guide.summary)}</p>
<section><h2>What to check</h2><ol class="points">${checks}</ol></section>
${scout}
<section><h2>Related category searches</h2>${picture(images.related,{className:"point-image",sizes:"(min-width: 720px) 40rem, 100vw"})}<p class="note">These are category suggestions, not individually reviewed products.</p><ul class="clean">${related}</ul><p class="disclosure">${esc(content.disclosure)}</p></section>
<p class="note">Required checks before any product-specific link: ${esc(guide.draft.requiredChecks.join(" "))}</p>
</article>`
 });
}

export function renderCollection(item,content){
 const imageId=collectionImage(item.id);
 const campaign=item.campaign?`<section class="panel"><h2>${esc(item.campaign.title)}</h2><p>${esc(item.campaign.body)}</p></section>`:"";
 return layout({
  title:item.title,
  description:item.tip,
  path:item.path,
  disclosure:content.disclosure,
  imageId,
  body:`<article class="wrap page" data-collection-page="${esc(item.id)}">${picture(imageId,{eager:true,className:"cover",sizes:"100vw"})}<p class="eyebrow">${esc(item.group)}</p><h1>${esc(item.title)}</h1><p>${esc(item.tip)}</p>
${campaign}
<p>This page links to an Amazon category search for “${esc(item.query)}”. It is not a verified product listing.</p>
<p>${shopLink(amazonSafe(item.url),"Search this category on Amazon")}</p>
<p class="disclosure">${esc(content.disclosure)}</p>
</article>`
 });
}

function creditsSection(){
 const items=IMAGE_CREDITS.map(image=>`<li><strong>${esc(image.photographer)}</strong> — ${esc(image.alt)}. <a href="${esc(image.licenseUrl)}" rel="noopener noreferrer">${esc(image.license)}</a>. Source: <a href="${esc(image.sourceUrl)}" rel="noopener noreferrer">${esc(image.sourceUrl)}</a>.</li>`).join("\n");
 return `<section id="image-credits" aria-labelledby="image-credits-title"><h2 id="image-credits-title">Image credits</h2>
<p>Photographs on this site are stored locally. Each one is used under the Pexels License, which allows free use, including commercial use, without asking the photographer for permission. Attribution is recorded here.</p>
<ul class="credits">${items}</ul></section>`;
}

export function renderAbout(content){
 return layout({
  title:"About and disclosure",
  description:"Amazon Associates disclosure and how Muslim Shop works.",
  path:"/about.html",
  disclosure:content.disclosure,
  imageId:PAGE_IMAGES.fallback,
  body:`<article class="wrap page"><h1>About and disclosure</h1>
<p>Muslim Shop is an independent shopping guide. It is separate from 1Muslim.Live and 1Shop.</p>
<p>${esc(content.disclosure)}</p>
<p>Paid links are marked by the Amazon Associates disclosure beside each shop button. Category links use the Amazon Associates tracking ID ${esc(AMAZON_ASSOCIATE_TAG)}.</p>
<p>The site does not publish invented products, prices, ratings, reviews or availability. A shopping pick is a curated search, not a personal recommendation of a specific listing.</p>
<p>The shopping list is not a checkout. Purchases happen on Amazon.</p>
${creditsSection()}
</article>`
 });
}

export function renderPrivacy(content){
 return layout({
  title:"Privacy",
  description:"Muslim Shop stores favorites and a shopping list only in the browser and does not use third-party trackers.",
  path:"/privacy.html",
  disclosure:content.disclosure,
  imageId:PAGE_IMAGES.fallback,
  body:`<article class="wrap page"><h1>Privacy</h1>
<p>This site does not use third-party tracking scripts, analytics cookies or advertising pixels.</p>
<p>Favorites and the shopping list are stored only in this browser’s localStorage. They are not sent to Muslim Shop, and there are no accounts.</p>
<p>The first-visit intro is remembered only for this browser session, in sessionStorage. It is not sent to Muslim Shop.</p>
<p>Clearing site data in the browser removes those saved items.</p>
<p>Analytics are prepared as first-party event hooks for page views, pick views, collection views and Amazon link clicks, including item, category, referrer domain and utm_source. Those hooks are disabled. This site is published as static files, which cannot keep a durable aggregate counter or an owner-only stats view. Clicks would not be sales even if counting were enabled. Actual sales and commissions come only from authorized affiliate reporting.</p>
<p>If you follow an Amazon link, Amazon’s own terms and privacy notice apply on Amazon.</p>
</article>`
 });
}

export function renderSitemap(paths){
 const urls=paths.map(path=>`  <url><loc>${SITE_ORIGIN}${path==="/"?"/":path}</loc></url>`).join("\n");
 return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}
