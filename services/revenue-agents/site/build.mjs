// Build the Muslim Shop static site into site/dist and copy it to site/public.
import {mkdirSync,rmSync,writeFileSync,cpSync} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import {loadSiteContent} from "./content.mjs";
import {CATEGORIES,GIFT_COLLECTIONS,PICKS,assertCatalog,categoryPath,giftPath,pickPath,publicCatalog} from "./catalog.mjs";
import {renderAbout,renderCategories,renderCategory,renderCollection,renderFavorites,renderGift,renderGuide,renderGuidesIndex,renderHome,renderList,renderPick,renderPrivacy,renderSearch,renderSitemap} from "./render.mjs";
import {SITE_ORIGIN} from "./config.mjs";

const here=dirname(fileURLToPath(import.meta.url));
export const DIST=join(here,"dist");
export const PUBLIC=join(here,"public");

export function buildSite(outDir=DIST){
 assertCatalog();
 const content=loadSiteContent();
 rmSync(outDir,{recursive:true,force:true});
 mkdirSync(outDir,{recursive:true});
 const target=outDir;
 const writeTo=(rel,contents)=>{
  const path=join(target,rel);
  mkdirSync(dirname(path),{recursive:true});
  writeFileSync(path,contents);
 };
 writeTo("index.html",renderHome(content));
 writeTo("about.html",renderAbout(content));
 writeTo("privacy.html",renderPrivacy(content));
 writeTo("categories.html",renderCategories(content));
 writeTo("search.html",renderSearch(content));
 writeTo("favorites.html",renderFavorites(content));
 writeTo("list.html",renderList(content));
 writeTo("guides.html",renderGuidesIndex(content));
 for(const guide of content.guides)writeTo(guide.path.slice(1),renderGuide(guide,content));
 for(const item of content.collections)writeTo(item.path.slice(1),renderCollection(item,content));
 for(const category of CATEGORIES)writeTo(categoryPath(category.id).slice(1),renderCategory(category,content));
 for(const item of PICKS)writeTo(pickPath(item.id).slice(1),renderPick(item,content));
 for(const gift of GIFT_COLLECTIONS)writeTo(giftPath(gift.id).slice(1),renderGift(gift,content));
 const paths=[
  "/",
  "/about.html",
  "/privacy.html",
  "/categories.html",
  "/search.html",
  "/favorites.html",
  "/list.html",
  "/guides.html",
  ...content.guides.map(guide=>guide.path),
  ...content.collections.map(item=>item.path),
  ...CATEGORIES.map(category=>categoryPath(category.id)),
  ...PICKS.map(item=>pickPath(item.id)),
  ...GIFT_COLLECTIONS.map(gift=>giftPath(gift.id))
 ];
 writeTo("sitemap.xml",renderSitemap(paths));
 writeTo("robots.txt",`User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
 writeTo("catalog.json",JSON.stringify(publicCatalog())+"\n");
 for(const file of ["styles.css","app.js","saved.mjs","analytics.mjs","favicon.svg","icon.svg"])cpSync(join(here,file),join(target,file));
 cpSync(join(here,"images"),join(target,"images"),{recursive:true});
 cpSync(join(here,"media"),join(target,"media"),{recursive:true});
 writeFileSync(join(target,"build-manifest.json"),JSON.stringify({pages:paths,origin:SITE_ORIGIN},null,2)+"\n");
 if(target===DIST){
  rmSync(PUBLIC,{recursive:true,force:true});
  cpSync(DIST,PUBLIC,{recursive:true});
 }
 return {outDir:target,pages:paths,content};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const result=buildSite();
 console.log(JSON.stringify({built:result.pages.length,outDir:result.outDir},null,2));
}
