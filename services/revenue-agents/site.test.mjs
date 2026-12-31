import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readdirSync,readFileSync,rmSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {buildSite} from "./site/build.mjs";
import {IMAGE_CREDITS} from "./site/images.mjs";
import {SITE_ORIGIN} from "./site/config.mjs";
import {AMAZON_ASSOCIATE_TAG,AMAZON_AFFILIATE_DISCLOSURE} from "./affiliate-links.mjs";
import {runPilot} from "./pilot.mjs";
import {GIFT_BANDS,GIFT_RECIPIENTS,SAMPLE_QUERIES,SHOP_OCCASIONS,giftFinder,searchPicks} from "./site/catalog.mjs";
import {FAVORITES_KEY,LIST_KEY,addId,readIds,removeId,toggleId,writeIds} from "./site/saved.mjs";
import {ANALYTICS,trackEvent} from "./site/analytics.mjs";

const htmlFiles=dir=>{
 const out=[];
 const walk=current=>{
  for(const name of readdirSync(current)){
   const path=join(current,name);
   if(statSync(path).isDirectory())walk(path);
   else if(name.endsWith(".html"))out.push(path);
  }
 };
 walk(dir);
 return out.sort();
};
const digest=dir=>{
 const hash=createHash("sha256");
 const walk=current=>{
  for(const name of readdirSync(current).sort()){
   const path=join(current,name);
   if(statSync(path).isDirectory())walk(path);
   else{hash.update(path.slice(dir.length));hash.update(readFileSync(path));}
  }
 };
 walk(dir);
 return hash.digest("hex");
};

test("site build is deterministic, disclosed, tagged and free of external scripts",()=>{
 const a=mkdtempSync(join(tmpdir(),"revenue-site-a-"));
 const b=mkdtempSync(join(tmpdir(),"revenue-site-b-"));
 try{
  const first=buildSite(a);
  const second=buildSite(b);
  assert.deepEqual(first.pages,second.pages);
  assert.equal(digest(a),digest(b));
  const pages=htmlFiles(a);
  assert.ok(pages.length>=20);
  for(const file of pages){
   const html=readFileSync(file,"utf8");
   assert.equal(AMAZON_AFFILIATE_DISCLOSURE,"As an Amazon Associate, we earn from qualifying purchases.");
   assert.match(html,new RegExp(AMAZON_AFFILIATE_DISCLOSURE.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
   assert.match(html,/<meta name="p:domain_verify" content="f5b61fdffa8d589df7ca78b391da9563"\/>/);
   assert.doesNotMatch(html,/As an Amazon Associate I earn from qualifying purchases\./);
   const scripts=[...html.matchAll(/<script\b[^>]*>/gi)].map(match=>match[0]);
   assert.ok(scripts.length>=1,file+" missing local script");
   for(const tag of scripts){
    assert.match(tag,/src="\/app\.js"/);
    assert.match(tag,/type="module"/);
    assert.doesNotMatch(tag,/https?:/i);
   }
   assert.doesNotMatch(html,/https?:\/\/[^"' ]+\.js/i);
   assert.doesNotMatch(html,/googletagmanager|google-analytics|facebook\.net|hotjar|segment\.com|plausible\.io/i);
   const links=[...html.matchAll(/<a\b[^>]*href="(https:\/\/www\.amazon\.com\/[^"]+)"[^>]*>/g)];
   for(const match of links){
    const href=match[1].replaceAll("&amp;","&");
    const url=new URL(href);
    assert.equal(url.searchParams.get("tag"),AMAZON_ASSOCIATE_TAG);
    assert.match(match[0],/rel="sponsored nofollow noopener"/);
    assert.match(match[0],/target="_blank"/);
   }
   const visible=html.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/href="[^"]*"/g," ").replace(/Gifts Under \$25/g," ");
   assert.doesNotMatch(visible,/\$\d/);
   assert.doesNotMatch(visible,/\b\d+(?:\.\d+)?\s*stars?\b/i);
   assert.doesNotMatch(visible,/\b(?:bestselling|bestseller|trending)\b/i);
  }
  const sitemap=readFileSync(join(a,"sitemap.xml"),"utf8");
  assert.equal(SITE_ORIGIN,"https://muzapp.app");
  assert.match(sitemap,new RegExp(SITE_ORIGIN.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
  assert.doesNotMatch(sitemap,/buying-guide\.invalid/);
  assert.match(readFileSync(join(a,"index.html"),"utf8"),new RegExp(`rel="canonical" href="${SITE_ORIGIN}/"`));
  assert.match(sitemap,/\/guides\/prayer-essentials\.html/);
  assert.match(sitemap,/\/about\.html/);
  const privacy=readFileSync(join(a,"privacy.html"),"utf8");
  assert.match(privacy,/localStorage/);
  assert.match(privacy,/disabled/);
  assert.match(privacy,/not be sales|would not be sales/i);
  assert.match(readFileSync(join(a,"robots.txt"),"utf8"),/Allow: \//);
  assert.equal(ANALYTICS.enabled,false);
  assert.equal(trackEvent("page_view",{path:"/"}),false);
 }finally{
  rmSync(a,{recursive:true,force:true});
  rmSync(b,{recursive:true,force:true});
 }
});

const localImagePath=value=>{
 if(value.startsWith("/images/"))return value;
 if(value.startsWith(SITE_ORIGIN+"/images/"))return value.slice(SITE_ORIGIN.length);
 return null;
};
const creditFiles=()=>{
 const files=new Map();
 for(const image of IMAGE_CREDITS){
  assert.ok(image.sourceUrl&&image.photographer&&image.license,image.id);
  for(const variant of image.variants)files.set(variant.file,image);
 }
 return files;
};

test("every page has a local Open Graph image and every image is credited",()=>{
 const dir=mkdtempSync(join(tmpdir(),"revenue-site-images-"));
 try{
  buildSite(dir);
  const credits=creditFiles();
  const pages=htmlFiles(dir);
  assert.ok(pages.length>=20);
  const about=readFileSync(join(dir,"about.html"),"utf8");
  assert.match(about,/id="image-credits"/);
  for(const image of IMAGE_CREDITS){
   assert.match(about,new RegExp(image.photographer.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
   assert.match(about,new RegExp(image.sourceUrl.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
   assert.match(about,new RegExp(image.license.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
  }
  for(const file of pages){
   const html=readFileSync(file,"utf8");
   const og=html.match(/<meta property="og:image" content="([^"]+)">/);
   assert.ok(og,file+" missing og:image");
   const ogPath=localImagePath(og[1]);
   assert.ok(ogPath,file+" og:image is not local");
   const ogFile=ogPath.slice("/images/".length);
   assert.ok(credits.has(ogFile),ogFile+" missing credits");
   assert.equal(statSync(join(dir,ogPath.slice(1))).isFile(),true);
   const images=[...html.matchAll(/<img\b[^>]*>/g)].map(match=>match[0]);
   const needsImage=file.endsWith("index.html")||file.includes("/guides/")||file.includes("/collections/");
   if(needsImage)assert.ok(images.length>=1,file+" has no image");
   for(const tag of images){
    assert.match(tag,/\salt="[^"]+"/);
    assert.match(tag,/\swidth="\d+"/);
    assert.match(tag,/\sheight="\d+"/);
    const src=tag.match(/\ssrc="([^"]+)"/);
    assert.ok(src,tag);
    const srcPath=localImagePath(src[1]);
    assert.ok(srcPath,src[1]);
    assert.doesNotMatch(src[1],/^https?:/i);
    const srcset=tag.match(/\ssrcset="([^"]+)"/);
    assert.ok(srcset,tag);
    for(const candidate of srcset[1].split(",")){
     const url=candidate.trim().split(/\s+/)[0];
     const path=localImagePath(url);
     assert.ok(path,url);
     const name=path.slice("/images/".length);
     assert.ok(credits.has(name),name+" missing credits");
     assert.equal(statSync(join(dir,path.slice(1))).isFile(),true);
    }
   }
   assert.doesNotMatch(html,/<img\b[^>]*(?:src|srcset)="[^"]*https?:/i);
   assert.doesNotMatch(html,/images\.unsplash\.com|images\.pexels\.com|m\.media-amazon\.com|images-amazon\.com/i);
  }
  const home=readFileSync(join(dir,"index.html"),"utf8");
  assert.match(home,/<img class="hero-image"[^>]*fetchpriority="high"/);
  assert.match(home,/loading="lazy"/);
  assert.match(home,/type="image\/avif"/);
  assert.match(home,/srcset="[^"]*640w[^"]*1080w[^"]*1600w/);
  assert.match(home,/data-intro/);
  assert.match(home,/Skip intro/);
  assert.match(home,/Shop by occasion/);
  assert.match(home,/data-gift-finder/);
  assert.match(home,/Gift finder/);
  assert.match(home,/prefers-reduced-motion|Muslim Shop/);
  const css=readFileSync(join(dir,"styles.css"),"utf8");
  assert.match(css,/prefers-reduced-motion/);
  assert.match(css,/#0b1220/);
  assert.match(css,/#c4a46a/);
  const detail=readFileSync(join(dir,"picks/luxury-prayer-mat.html"),"utf8");
  assert.match(detail,/data-gallery/);
  assert.match(detail,/data-gallery-thumb/);
  const favorites=readFileSync(join(dir,"favorites.html"),"utf8");
  assert.match(favorites,/empty-state/);
  const list=readFileSync(join(dir,"list.html"),"utf8");
  assert.match(list,/not a checkout/);
  const guide=readFileSync(join(dir,"guides/prayer-essentials.html"),"utf8");
  assert.match(guide,/<img class="cover"[^>]*fetchpriority="high"/);
  assert.match(guide,/class="point-image"[^>]*loading="lazy"/);
 }finally{
  rmSync(dir,{recursive:true,force:true});
 }
});

test("sample searches and saved-list logic work without prices or accounts",()=>{
 for(const query of SAMPLE_QUERIES){
  const results=searchPicks({q:query});
  assert.ok(results.length>=1,query);
  assert.ok(results.every(item=>item.merchant==="Amazon"&&!Object.hasOwn(item,"price")));
 }
 assert.equal(searchPicks({q:"Black abayas",category:"abayas"}).some(item=>item.id==="black-abayas"),true);
 assert.equal(searchPicks({q:"Black abayas",category:"thobes"}).length,0);
 assert.equal(SHOP_OCCASIONS.map(item=>item.id).join(","),"ramadan,eid,wedding,baby,hajj");
 assert.ok(searchPicks({occasion:"hajj"}).length>=1);
 assert.ok(searchPicks({occasion:"baby"}).some(item=>item.id==="newborn-clothes"));
 for(const recipient of GIFT_RECIPIENTS){
  for(const band of GIFT_BANDS){
   const found=giftFinder({recipient:recipient.id,band:band.id});
   assert.ok(found.length>=1,recipient.id+" "+band.id);
   assert.ok(found.every(item=>item.merchant==="Amazon"&&!Object.hasOwn(item,"price")));
  }
 }
 const storage={
  data:new Map(),
  getItem(key){return this.data.has(key)?this.data.get(key):null},
  setItem(key,value){this.data.set(key,String(value))}
 };
 writeIds(storage,FAVORITES_KEY,toggleId(readIds(storage,FAVORITES_KEY),"luxury-prayer-mat"));
 assert.deepEqual(readIds(storage,FAVORITES_KEY),["luxury-prayer-mat"]);
 writeIds(storage,FAVORITES_KEY,toggleId(readIds(storage,FAVORITES_KEY),"luxury-prayer-mat"));
 assert.deepEqual(readIds(storage,FAVORITES_KEY),[]);
 writeIds(storage,LIST_KEY,addId(readIds(storage,LIST_KEY),"mens-thobes"));
 writeIds(storage,LIST_KEY,addId(readIds(storage,LIST_KEY),"mens-thobes"));
 assert.deepEqual(readIds(storage,LIST_KEY),["mens-thobes"]);
 writeIds(storage,LIST_KEY,removeId(readIds(storage,LIST_KEY),"mens-thobes"));
 assert.deepEqual(readIds(storage,LIST_KEY),[]);
});

test("v3 storefront keeps the intro, occasion shop and gift finder honest",()=>{
 const dir=mkdtempSync(join(tmpdir(),"revenue-site-v3-"));
 try{
  buildSite(dir);
  const home=readFileSync(join(dir,"index.html"),"utf8");
  assert.match(home,/data-intro hidden/);
  assert.match(home,/id="content"/);
  assert.match(home,/Everything You Love/);
  assert.match(home,/Hajj \/ Umrah/);
  assert.match(home,/New baby/);
  assert.doesNotMatch(home,/modest-dress|oil-bottles/);
  const app=readFileSync(join(dir,"app.js"),"utf8");
  assert.match(app,/sessionStorage/);
  assert.match(app,/muslim-shop-intro/);
  assert.match(app,/prefers-reduced-motion/);
  const abayas=readFileSync(join(dir,"categories/abayas.html"),"utf8");
  assert.match(abayas,/abaya-gold/);
  const oud=readFileSync(join(dir,"picks/oud-attar.html"),"utf8");
  assert.match(oud,/attar-bottle/);
  assert.equal(giftFinder({recipient:"mom",band:"everyday"}).length>=1,true);
 }finally{
  rmSync(dir,{recursive:true,force:true});
 }
});

test("promo clips stay local, captioned and placed on the matching pages",()=>{
 const dir=mkdtempSync(join(tmpdir(),"revenue-site-clips-"));
 try{
  buildSite(dir);
  const home=readFileSync(join(dir,"index.html"),"utf8");
  assert.match(home,/data-hero-carousel/);
  assert.match(home,/data-hero-pause/);
  assert.match(home,/data-hero-dot="4"/);
  assert.match(home,/<img class="hero-image"[^>]*fetchpriority="high"/);
  assert.match(home,/Three Ramadan 2027 gift ideas/);
  assert.match(home,/href="\/categories\/gifts.html"/);
  assert.equal((home.match(/data-promo-video/g)||[]).length,5);
  assert.match(home,/muted loop playsinline preload="metadata"/);
  assert.doesNotMatch(home,/<video\b[^>]*\ssrc=/);
  const gifts=readFileSync(join(dir,"categories/gifts.html"),"utf8");
  const mats=readFileSync(join(dir,"categories/prayer-mats.html"),"utf8");
  const abayas=readFileSync(join(dir,"categories/abayas.html"),"utf8");
  const newcomers=readFileSync(join(dir,"gifts/new-muslims.html"),"utf8");
  const wedding=readFileSync(join(dir,"gifts/wedding.html"),"utf8");
  for(const html of [gifts,mats,abayas,newcomers,wedding]){
   assert.match(html,/Watch the guide/);
   assert.match(html,/data-watch-guide/);
   assert.match(html,/data-promo-video/);
  }
  const app=readFileSync(join(dir,"app.js"),"utf8");
  assert.match(app,/saveData/);
  assert.match(app,/prefers-reduced-motion/);
  const css=readFileSync(join(dir,"styles.css"),"utf8");
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.match(css,/\.promo-video\{display:none!important\}/);
  for(const id of ["ramadan-gifts","new-muslim","prayer-mat","eid-abaya","wedding-gifts"]){
   for(const file of [`${id}-720x1280.webm`,`${id}-720x1280.mp4`,`${id}-720x900.webm`,`${id}-720x900.mp4`,`${id}-poster.webp`]){
    const path=join(dir,"media",file);
    assert.equal(statSync(path).isFile(),true,file);
    assert.ok(statSync(path).size<1_600_000,file+" is too large");
   }
  }
 }finally{
  rmSync(dir,{recursive:true,force:true});
 }
});

test("every generated page includes the Pinterest domain verification tag",()=>{
 const dir=mkdtempSync(join(tmpdir(),"revenue-site-pinterest-"));
 try{
  buildSite(dir);
  const pages=htmlFiles(dir);
  assert.ok(pages.length>=20);
  for(const file of pages){
   const html=readFileSync(file,"utf8");
   const head=html.match(/<head>[\s\S]*?<\/head>/);
   assert.ok(head,file+" missing head");
   assert.match(head[0],/<meta name="p:domain_verify" content="f5b61fdffa8d589df7ca78b391da9563"\/>/);
  }
  assert.match(readFileSync(join(dir,"index.html"),"utf8"),/<meta name="p:domain_verify" content="f5b61fdffa8d589df7ca78b391da9563"\/>/);
 }finally{
  rmSync(dir,{recursive:true,force:true});
 }
});

test("traffic plans reference built guide paths",()=>{
 const dir=mkdtempSync(join(tmpdir(),"revenue-site-traffic-"));
 try{
  const built=buildSite(dir);
  for(const plan of runPilot().traffic){
   assert.ok(built.pages.includes(plan.sitePath),plan.sitePath);
   assert.equal(readFileSync(join(dir,plan.sitePath.slice(1)),"utf8").includes(AMAZON_AFFILIATE_DISCLOSURE),true);
  }
 }finally{
  rmSync(dir,{recursive:true,force:true});
 }
});
