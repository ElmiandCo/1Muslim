import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isPublicCommonsImageQuery,parseCommonsImageResults,searchCommonsImages} from "../lib/server/one-muslim-commons-images.ts";

const image=(name,license,artist="Contributor",opts={})=>({
 title:"File:"+name+".jpg",imageinfo:[{
  mime:opts.mime??"image/jpeg",
  url:opts.url??"https://upload.wikimedia.org/wikipedia/commons/1/12/"+name+".jpg",
  thumburl:"https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/"+name+".jpg/900px-"+name+".jpg",
  descriptionurl:opts.descriptionurl??"https://commons.wikimedia.org/wiki/File:"+name+".jpg",
  width:2000,height:1200,
  extmetadata:{LicenseShortName:{value:license},Artist:{value:artist},
   LicenseUrl:{value:opts.licenseUrl??"https://creativecommons.org/licenses/by/4.0/"}}
 }]
});

test("No personal profile data, address, or private search is transmitted to Commons",async()=>{
 for(const q of ["my private photos","What is my address?","john@example.com","123456789","my medical records","API key for x","what's my phone number"])
  assert.equal(isPublicCommonsImageQuery(q),false,q);
 assert.equal(isPublicCommonsImageQuery("Statue of Liberty"),true);
 const before=globalThis.fetch;let count=0;
 globalThis.fetch=async()=>{count++;throw Error("should not transmit")};
 try{assert.deepEqual(await searchCommonsImages("my private messages"),[]);assert.equal(count,0)}
 finally{globalThis.fetch=before}
});

test("Only HTTPS Commons images with whitelisted public licences and attribution",()=>{
 const images=[
  image("Statue_of_Liberty","CC BY 4.0","Alice <b>Example</b>"),
  image("Texas_map","CC0 1.0",""),
  image("Old_Hollywood","Public domain",""),
  image("Unlicensed","Unknown"),
  image("CC_missing_author","CC BY-SA 4.0",""),
  image("Some_SVG","CC0 1.0","",{mime:"image/svg+xml"}),
  image("Fake_remote","CC0 1.0","",{url:"https://attacker.example/image.jpg"}),
  image("Fake_page","CC0 1.0","",{descriptionurl:"https://private.example/info"}),
  image("CC_wrong_url","CC BY 4.0","Alice",{licenseUrl:"https://malicious.example/license"})
 ];
 const results=parseCommonsImageResults({query:{pages:images}});
 assert.deepEqual(results.map(x=>x.title),["Statue_of_Liberty","Texas_map","Old_Hollywood"]);
 assert.match(results[0].source,/Wikimedia Commons · Alice Example · CC BY 4.0/);
 assert.equal(results[0].licenseUrl,"https://creativecommons.org/licenses/by/4.0/");
 assert.ok(results.every(x=>x.pageUrl.startsWith("https://commons.wikimedia.org/")));
 assert.ok(results.every(x=>x.imageUrl.startsWith("https://upload.wikimedia.org/")));
});

test("Bounded topic-only Wikimedia request, correct User-Agent, safe on outages",async()=>{
 const prior=globalThis.fetch;const calls=[];
 globalThis.fetch=async (u,o)=>{
  calls.push({url:new URL(u),headers:o.headers});
  return {ok:true,json:async()=>({query:{pages:[image("Cheetah","CC0 1.0","")]}})};
 };
 try{
  const results=await searchCommonsImages("cheetah");
  assert.equal(results.length,1);
  assert.equal(calls[0].url.hostname,"commons.wikimedia.org");
  assert.equal(calls[0].url.searchParams.get("gsrsearch"),"cheetah");
  assert.equal(calls[0].url.searchParams.get("gsrnamespace"),"6");
  assert.match(calls[0].headers["User-Agent"],/1MuslimLive/);
  globalThis.fetch=async()=>{throw Error("timeout")};
  assert.deepEqual(await searchCommonsImages("New York"),[]);
 }finally{globalThis.fetch=prior}
});

test("Fallback stays behind same quota and never changes existing presentation UI",()=>{
 const src=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const backend=src("lib/server/one-muslim-image-search.ts");
 const route=src("app/api/web-search/images/route.ts");
 assert.match(backend,/searchCommonsImages\(normalized\)/);
 assert.match(backend,/cachedSearchImages/);
 assert.match(backend,/safesearch","strict"/);
 assert.match(route,/claimSearchQuota\(req,"images",capture\)/);
 assert.doesNotMatch(route,/if\(!process\.env\.BRAVE_SEARCH_API_KEY\)return/);
 assert.doesNotMatch(src("lib/server/one-muslim-commons-images.ts"),/process\.env\.BRAVE_SEARCH_API_KEY/);
});
