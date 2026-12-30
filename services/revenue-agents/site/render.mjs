// Deterministic HTML renderer for the unpublished buying-guide site.
import {AMAZON_ASSOCIATE_TAG} from "../affiliate-links.mjs";

export const SITE_ORIGIN="https://buying-guide.invalid";
export const SITE_NAME="Independent Buying Guides";

const esc=value=>String(value)
 .replaceAll("&","&amp;")
 .replaceAll("<","&lt;")
 .replaceAll(">","&gt;")
 .replaceAll('"',"&quot;");

function layout({title,description,path,body,disclosure}){
 const url=SITE_ORIGIN+(path==="/"?"/":path);
 return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${SITE_NAME}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header>
<div class="wrap top">
<a class="brand" href="/">${SITE_NAME}</a>
<nav aria-label="Primary">
<a href="/">Home</a>
<a href="/about.html">About and disclosure</a>
<a href="/privacy.html">Privacy</a>
</nav>
</div>
</header>
<main id="content" class="wrap">
<p class="disclosure" role="note">${esc(disclosure)}</p>
${body}
</main>
<footer>
<div class="wrap">
<p>${esc(disclosure)}</p>
<p class="note">These pages suggest categories and original buying checks. They do not list verified products, prices, ratings or reviews. Amazon links are paid category-search links tagged ${esc(AMAZON_ASSOCIATE_TAG)}.</p>
<p><a href="/about.html">About and disclosure</a> · <a href="/privacy.html">Privacy</a></p>
</div>
</footer>
</body>
</html>
`;
}

function amazonLink(href,label,attribution){
 const attrs=attribution?` data-campaign-id="${esc(attribution.campaignId)}" data-channel="${esc(attribution.channel)}" data-surface="${esc(attribution.surface)}" data-event="${esc(attribution.event)}"`:"";
 return `<a class="cta" href="${esc(href)}" rel="sponsored noopener noreferrer" target="_blank"${attrs}>${esc(label)}</a><span class="paid">Paid link</span>`;
}

export function renderHome(content){
 const guides=content.guides.map(guide=>`<article class="card"><h2><a href="${esc(guide.path)}">${esc(guide.title)}</a></h2><p>${esc(guide.summary)}</p><p class="meta">${esc(guide.category)}</p></article>`).join("\n");
 const campaigns=content.campaigns.map(campaign=>`<article class="card"><h3>${esc(campaign.title)}</h3><p>${esc(campaign.body)}</p><p>${amazonLink(campaign.collection.url,campaign.cta,campaign.attribution)}</p><p class="note">${esc(content.disclosure)}</p></article>`).join("\n");
 const collections=content.collections.map(item=>`<article class="card"><h3><a href="${esc(item.path)}">${esc(item.title)}</a></h3><p>${esc(item.tip)}</p><p class="meta">${esc(item.group)}</p></article>`).join("\n");
 return layout({
  title:"Original buying guides",
  description:"Independent buying guides for prayer essentials, modest clothing, Qur’an reading and related categories.",
  path:"/",
  disclosure:content.disclosure,
  body:`<section class="hero"><h1>Clear buying guides, without invented listings</h1><p class="lede">Original checks for Muslim shoppers. Category links go to Amazon search results. No prices, ratings or reviews are copied here.</p></section>
<section aria-labelledby="guides-title"><h2 id="guides-title">Buying guides</h2><div class="grid">${guides}</div></section>
<section aria-labelledby="campaigns-title"><h2 id="campaigns-title">Featured category guides</h2><div class="grid">${campaigns}</div></section>
<section aria-labelledby="collections-title"><h2 id="collections-title">Collections</h2><div class="grid">${collections}</div></section>`
 });
}

export function renderGuide(guide,content){
 const related=guide.related.map(item=>`<li><a href="${esc(item.path)}">${esc(item.title)}</a> — ${esc(item.tip)} ${amazonLink(amazonSafe(item),"Explore "+item.title, item.attribution)}</li>`).join("\n");
 const checks=guide.checks.map(check=>`<li>${esc(check)}</li>`).join("");
 const scout=guide.scoutNotes?`<section><h2>Editorial checks from the original guide</h2><pre class="note" style="white-space:pre-wrap;font:inherit">${esc(guide.scoutNotes)}</pre></section>`:"";
 return layout({
  title:guide.title,
  description:guide.summary.slice(0,160),
  path:guide.path,
  disclosure:content.disclosure,
  body:`<article class="page"><p class="meta">${esc(guide.category)}</p><h1>${esc(guide.title)}</h1><p>${esc(guide.summary)}</p>
<section><h2>What to check</h2><ul class="clean">${checks}</ul></section>
${scout}
<section><h2>Related category searches</h2><p class="note">These are category suggestions, not individually reviewed products.</p><ul class="clean">${related}</ul><p class="note">${esc(content.disclosure)}</p></section>
<p class="note">Required checks before any product-specific link: ${esc(guide.draft.requiredChecks.join(" "))}</p>
</article>`
 });
}

function amazonSafe(item){
 if(!item?.url||!item.url.includes("tag="+AMAZON_ASSOCIATE_TAG))throw new Error("Collection URL missing approved tag");
 return item.url;
}

export function renderCollection(item,content){
 const campaign=item.campaign?`<section class="card"><h2>${esc(item.campaign.title)}</h2><p>${esc(item.campaign.body)}</p></section>`:"";
 return layout({
  title:item.title,
  description:item.tip,
  path:item.path,
  disclosure:content.disclosure,
  body:`<article class="page"><p class="meta">${esc(item.group)}</p><h1>${esc(item.title)}</h1><p>${esc(item.tip)}</p>
${campaign}
<p>This page links to an Amazon category search for “${esc(item.query)}”. It is not a verified product listing.</p>
<p>${amazonLink(amazonSafe(item),"Search this category on Amazon",item.attribution)}</p>
<p class="note">${esc(content.disclosure)}</p>
</article>`
 });
}

export function renderAbout(content){
 return layout({
  title:"About and disclosure",
  description:"Amazon Associates disclosure and how this independent buying-guide site works.",
  path:"/about.html",
  disclosure:content.disclosure,
  body:`<article class="page"><h1>About and disclosure</h1>
<p>This is an independent buying-guide site. It is separate from 1Muslim.Live and 1Shop.</p>
<p>${esc(content.disclosure)}</p>
<p>Nearby paid links are marked “Paid link”. Category links use the Amazon Associates tracking ID ${esc(AMAZON_ASSOCIATE_TAG)}.</p>
<p>The site does not publish invented products, prices, ratings, reviews or availability. A category search is not a personal recommendation of a specific listing.</p>
<p>The owner reviews content before any public posting. Nothing on this unpublished build is a live offer.</p>
</article>`
 });
}

export function renderPrivacy(content){
 return layout({
  title:"Privacy",
  description:"This unpublished buying-guide site uses no tracking scripts, cookies or data-collecting forms.",
  path:"/privacy.html",
  disclosure:content.disclosure,
  body:`<article class="page"><h1>Privacy</h1>
<p>This site does not use tracking scripts, analytics cookies or advertising pixels.</p>
<p>It does not collect account data. The newsletter box below is a disabled placeholder and is not wired to any service.</p>
<form class="newsletter" aria-disabled="true">
<label for="newsletter-email">Email for a future newsletter</label>
<input id="newsletter-email" name="email" type="email" disabled autocomplete="off">
<button type="button" disabled>Signup is not open</button>
</form>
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
