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
   assert.doesNotMatch(html,/As an Amazon Associate I earn from qualifying purchases\./);
   assert.doesNotMatch(html,/<script[\s>]/i);
   assert.doesNotMatch(html,/https?:\/\/[^"' ]+\.js/i);
   const links=[...html.matchAll(/href="(https:\/\/www\.amazon\.com\/[^"]+)"/g)].map(m=>m[1].replaceAll("&amp;","&"));
   for(const href of links){
    const url=new URL(href);
    assert.equal(url.searchParams.get("tag"),AMAZON_ASSOCIATE_TAG);
   }
  }
  const sitemap=readFileSync(join(a,"sitemap.xml"),"utf8");
  assert.equal(SITE_ORIGIN,"https://muslim-shop.apps.grok.bot");
  assert.match(sitemap,new RegExp(SITE_ORIGIN.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
  assert.doesNotMatch(sitemap,/buying-guide\.invalid/);
  assert.match(readFileSync(join(a,"index.html"),"utf8"),new RegExp(`rel="canonical" href="${SITE_ORIGIN}/"`));
  assert.match(sitemap,/\/guides\/prayer-essentials\.html/);
  assert.match(sitemap,/\/about\.html/);
  assert.match(readFileSync(join(a,"privacy.html"),"utf8"),/disabled/);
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
  const guide=readFileSync(join(dir,"guides/prayer-essentials.html"),"utf8");
  assert.match(guide,/<img class="cover"[^>]*fetchpriority="high"/);
  assert.match(guide,/class="point-image"[^>]*loading="lazy"/);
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
