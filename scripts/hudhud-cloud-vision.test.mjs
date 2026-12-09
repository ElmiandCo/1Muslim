import "./hudhud-intelligence-6.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import sharp from "sharp";
import {approvedAsset,labelScore,verifyTopPhotos,visionBlocked} from "../lib/server/hudhud-photo-verification.ts";
import {parseOpenversePhotos,searchOpenversePhotos,searchUnsplashPhotos} from "../lib/server/one-muslim-image-providers.ts";
import {searchWikidataPhoto} from "../lib/server/one-muslim-commons-images.ts";
import {matchesContext} from "../app/lib/hudhud-visual-training.ts";
const photo=(n,title="Dog")=>({title,source:"Openverse",pageUrl:"https://www.flickr.com/photos/public/"+n,
 imageUrl:"https://live.staticflickr.com/123/"+n+".jpg",thumbnailUrl:"https://live.staticflickr.com/123/"+n+".jpg"});
test("only exact public HTTPS image hosts can be downloaded",()=>{
 for(const raw of ["http://images.unsplash.com/a","https://images.unsplash.com.attacker.org/a",
  "https://images.pexels.com:444/a","https://127.0.0.1/a","https://[::1]/a","https://169.254.169.254/a",
  "file:///tmp/image.jpg","https://a@live.staticflickr.com/1","https://upload.wikimedia.org/a?token=secret"])
  assert.equal(approvedAsset(raw),false,raw);
 assert.equal(approvedAsset(photo(1).imageUrl),true);
});
test("one shared pre-cache verification path and no shortcut around presentation decode",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const core=read("lib/server/one-muslim-image-search.ts");
 assert.match(core,/verifyTopPhotos\(ranked,normalized,moderateHudHudPublicImages\(ranked\)\)/);
 assert.match(core,/hit\.response\.results\.filter\(p=>!visionBlocked\(p\)\)/);
 assert.match(core,/thumbnailUrl:p\.imageUrl/);
 assert.ok(core.indexOf("searchUnsplashPhotos(normalized)")<core.indexOf("const relevantBrave="));
 const presentation=read("app/components/HudHudLayeredPresentation.tsx");
 assert.doesNotMatch(presentation,/onLoad=\{\(\)=>\{lastSettledPicture.current=photo/);
 assert.match(presentation,/await img.decode\(\);\s*if\(!live\)return/);
 for(const path of ["app/components/WebSearchPanel.tsx","app/hudhud/HudHudFocusStage.tsx"]){
  assert.match(read(path),/<DecodedPublicPhoto/);
  assert.doesNotMatch(read(path),/GOOGLE_CLOUD_VISION_API_KEY/);
 }
});

test("tag evidence respects species, devices and historical context without inferring a model",()=>{
 for(const [label,q,expected] of [["dog","dog",2],["dog","elephant",-1],["pelican","squirrel",-1],
  ["squirrel","pelican",-1],["giraffe","giraffe wildlife",2],["macintosh","new Apple products",-1],
  ["mobile phone","iPhone 18 Pro",2],["bicycle","running shoes",-1],["mammal","dog",0]]){
  assert.equal(labelScore(q,[label],[]),expected,q);
 }
 assert.equal(labelScore("dog",[],["cat"]),0);
 assert.equal(matchesContext("A sunset shot on iPhone 18 Pro","iPhone 18 Pro"),false);
 assert.equal(matchesContext("Vintage Apple Macintosh","latest Apple products"),false);
});
function stub(t,env,request){
 const old=globalThis.fetch;
 const saved=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));
 Object.assign(process.env,env);
 globalThis.fetch=request;
 t.after(()=>{
  globalThis.fetch=old;
  for(const [k,v] of Object.entries(saved))if(v===undefined)delete process.env[k];else process.env[k]=v;
 });
}
test("real local decoding, shared quotas and fallback work even with old cloud credentials present",async t=>{
 const frame=async color=>sharp({create:{width:64,height:64,channels:3,background:color}})
  .extend({bottom:10,background:"#eeeeee"}).png().toBuffer();
 const [blue,red,blank]=await Promise.all([frame("blue"),frame("red"),
  sharp({create:{width:64,height:64,channels:3,background:"white"}}).png().toBuffer()]);
 const urls=[],claims=[],assets=[];
 let mode="ready";
 // This fixture specifically exercises the offline path, including on keyed preview builds.
 stub(t,{HUDHUD_VERIFICATION:"off",GOOGLE_CLOUD_VISION_API_KEY:"unused",HUDHUD_CLOUD_VISION:"on",NEXT_PUBLIC_SUPABASE_URL:"https://db.invalid",
  SUPABASE_SERVICE_ROLE_KEY:"test-only"},async(url,init)=>{
  urls.push(url);
  if(url==="https://db.invalid/rest/v1/rpc/claim_search_api_quota"){
   claims.push(JSON.parse(init.body));
   return Response.json(mode!=="limited");
  }
  assets.push([url,init.redirect,init.credentials]);
  if(mode==="timeout")throw new DOMException("timeout","TimeoutError");
  return new Response(mode==="blank"?blank:url.endsWith("/1.jpg")?red:blue,
   {headers:{"content-type":"image/png",...(mode==="large"?{"content-length":"9000000"}:{})}});
 });
 const items=[photo(1,"Blue car"),photo(2,"Blue car"),photo(3,"Blue car")];
 const run=(photos,allowed=photos)=>verifyTopPhotos(photos,"blue car",Promise.resolve(allowed));
 const [a,b]=await Promise.all([run(items),run(items)]);
 assert.deepEqual(a,items.slice(1));assert.deepEqual(a,b);
 assert.equal(claims.length,2);assert.equal(assets.length,2);
 assert.deepEqual(await run(items,[items[0]]),[]);
 assert.equal(claims.length,2);
 const redCar=photo(1,"Red car");
 assert.deepEqual(await verifyTopPhotos([redCar],"red car",Promise.resolve([redCar])),[redCar]);
 assert.deepEqual(await run(items.slice(1)),[items[1]],"identical frames deduplicated");
 mode="blank";const empty=photo(4,"Blue car");
 assert.deepEqual(await run([empty]),[]);assert.equal(visionBlocked(empty),true);
 mode="limited";const before=assets.length;
 assert.deepEqual(await run([photo(5,"Blue car")]),[photo(5,"Blue car")]);assert.equal(assets.length,before);
 mode="timeout";assert.deepEqual(await run([photo(6,"Blue car")],[]),[]);
 mode="large";assert.deepEqual(await run([photo(7,"Blue car")]),[photo(7,"Blue car")]);
 assert.ok(assets.every(([url,redirect,credentials])=>approvedAsset(url)&&redirect==="error"&&credentials==="omit"));
 assert.ok(claims.every(c=>c.p_key==="vision:global"&&c.p_max===200&&c.p_window_seconds===86400));
 assert.ok(urls.every(url=>["db.invalid","live.staticflickr.com"].includes(new URL(url).hostname)));
 const core=readFileSync(new URL("../lib/server/one-muslim-image-search.ts",import.meta.url),"utf8");
 assert.doesNotMatch(core,/searchGoogleLegacyPhotos|googleapis/);
 assert.match(core,/HUDHUD_BRAVE_IMAGES!=="on"/);
});
test("machine conflict can remove a licensed candidate and no label can authorize a failed safety review",async()=>{
 const photos=parseOpenversePhotos({results:["pelican","squirrel"].map((name,i)=>({
  title:"Tree squirrel",license:"cc0",url:"https://image.example/"+i,foreign_landing_url:"https://example.org/"+i,
  tags:[{name,accuracy:.97}]}))});
 assert.deepEqual(await verifyTopPhotos(photos,"squirrel",Promise.resolve(photos)),[photos[1]]);
 assert.deepEqual(await verifyTopPhotos(photos,"squirrel",Promise.resolve([photos[0]])),[]);
});
test("Wikidata requires an exact entity, Commons file and eligible license. No arbitrary user text",async t=>{
 const calls=[];let license="CC BY 4.0",file="Giraffe.jpg",label="giraffe";
 stub(t,{},async(raw,init)=>{
  const url=new URL(raw);calls.push([url.hostname,init.redirect]);
  if(url.hostname==="www.wikidata.org")return Response.json({entities:{Q1:{id:"Q1",labels:{en:{value:label}},
   claims:{P18:[{rank:"normal",mainsnak:{datavalue:{value:file}}}]}}}});
  return Response.json({query:{pages:[{title:"File:Giraffe.jpg",imageinfo:[{mime:"image/jpeg",
   url:"https://upload.wikimedia.org/a.jpg",thumburl:"https://upload.wikimedia.org/t.jpg",
   descriptionurl:"https://commons.wikimedia.org/wiki/File:Giraffe.jpg",
   extmetadata:{LicenseShortName:{value:license},Artist:{value:"Photographer"},
    LicenseUrl:{value:"https://creativecommons.org/licenses/by/4.0/"}}}]}]}});
 });
 assert.deepEqual(await searchWikidataPhoto("my private photos"),[]);assert.equal(calls.length,0);
 const [result]=await searchWikidataPhoto("giraffe");
 assert.equal(result.attribution,"Photographer");assert.equal(result.imageUrl,"https://upload.wikimedia.org/t.jpg");
 assert.deepEqual(calls,[["www.wikidata.org","error"],["commons.wikimedia.org","error"]]);
 license="CC BY-NC 4.0";assert.deepEqual(await searchWikidataPhoto("giraffe"),[]);
 license="CC0";file="Other.jpg";assert.deepEqual(await searchWikidataPhoto("giraffe"),[]);
 label="other";assert.deepEqual(await searchWikidataPhoto("giraffe"),[]);assert.equal(calls.length,7);
});
test("one throttled free source backs off while other hosts remain available",async t=>{
 const hosts=[];
 stub(t,{UNSPLASH_ACCESS_KEY:"fixture"},async raw=>{
  hosts.push(new URL(raw).hostname);
  return new Response("",{status:429,headers:{"retry-after":"90"}});
 });
 await searchOpenversePhotos("giraffe");await searchOpenversePhotos("elephant");await searchUnsplashPhotos("cat");
 assert.deepEqual(hosts,["api.openverse.org","api.unsplash.com"]);
});
