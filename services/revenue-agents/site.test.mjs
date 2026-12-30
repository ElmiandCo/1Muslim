import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readdirSync,readFileSync,rmSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {buildSite} from "./site/build.mjs";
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
  assert.match(sitemap,/\/guides\/prayer-essentials\.html/);
  assert.match(sitemap,/\/about\.html/);
  assert.match(readFileSync(join(a,"privacy.html"),"utf8"),/disabled/);
 }finally{
  rmSync(a,{recursive:true,force:true});
  rmSync(b,{recursive:true,force:true});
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
