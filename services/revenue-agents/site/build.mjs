// Build static HTML into site/dist. Output is unpublished and gitignored.
import {mkdirSync,rmSync,writeFileSync,cpSync} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import {loadSiteContent} from "./content.mjs";
import {renderAbout,renderCollection,renderGuide,renderHome,renderPrivacy,renderSitemap} from "./render.mjs";

const here=dirname(fileURLToPath(import.meta.url));
export const DIST=join(here,"dist");
export const PUBLIC=join(here,"public");

export function buildSite(outDir=DIST){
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
 for(const guide of content.guides)writeTo(guide.path.slice(1),renderGuide(guide,content));
 for(const item of content.collections)writeTo(item.path.slice(1),renderCollection(item,content));
 const paths=["/","/about.html","/privacy.html",...content.guides.map(g=>g.path),...content.collections.map(c=>c.path)];
 writeTo("sitemap.xml",renderSitemap(paths));
 writeTo("robots.txt","User-agent: *\nDisallow: /\n");
 cpSync(join(here,"styles.css"),join(target,"styles.css"));
 cpSync(join(here,"images"),join(target,"images"),{recursive:true});
 writeFileSync(join(target,"build-manifest.json"),JSON.stringify({pages:paths,unpublished:true},null,2)+"\n");
 if(target===DIST){
  rmSync(PUBLIC,{recursive:true,force:true});
  cpSync(DIST,PUBLIC,{recursive:true});
 }
 return {outDir:target,pages:paths,content};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const result=buildSite();
 console.log(JSON.stringify({built:result.pages.length,outDir:result.outDir,unpublished:true},null,2));
}
