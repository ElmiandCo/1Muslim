import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
// In-memory TS transform: deterministic parser fixtures, no network/key access.
const source=read("lib/server/one-muslim-image-providers.ts");
const js=ts.transpileModule(source,{compilerOptions:{
 module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022
}}).outputText;
const module={exports:{}};
new Function("require","module","exports",js)(
 name=>{if(name==="./one-muslim-commons-images")return {isPublicCommonsImageQuery:()=>true};throw Error(name)},
 module,module.exports
);
const provider=module.exports;

test("Pexels photographs use real alt captions, HTTPS media, attribution and exact source links",()=>{
 const photos=provider.parsePexelsPhotos({photos:[
  {id:1,width:2000,height:1300,alt:"Tire factory production line",url:"https://www.pexels.com/photo/tire-1234/",
   photographer:"Jane Photographer",src:{large2x:"https://images.pexels.com/photos/1234/pexels-photo-1234.jpeg",medium:"https://images.pexels.com/photos/1234/pexels-photo-1234.jpeg?w=400"}},
  {id:2,alt:"Car",url:"http://www.pexels.com/photo/car/",src:{original:"https://images.pexels.com/car.jpg"}},
  {id:3,alt:"Kitten",url:"https://evil.example/photos/kitten",src:{large2x:"https://images.pexels.com/cat.jpg"}},
  {id:4,alt:"Private network",url:"https://www.pexels.com/photo/x/",src:{original:"https://127.0.0.1/local.jpg"}}
 ]});
 assert.equal(photos.length,1);
 assert.equal(photos[0].title,"Tire factory production line");
 assert.match(photos[0].source,/Pexels · Jane Photographer/);
 assert.equal(photos[0].width,2000);
 assert.ok(photos[0].imageUrl.startsWith("https://"));
});
test("Unsplash maps true photos, caption metadata, CDNs, exact photographer credits",()=>{
 const photos=provider.parseUnsplashPhotos({results:[
  {id:"a",alt_description:"Domestic cat resting on sofa",
   urls:{regular:"https://images.unsplash.com/photo-cat?ixid=abc",small:"https://images.unsplash.com/photo-cat?w=350&ixid=abc"},
   links:{html:"https://unsplash.com/photos/cat",
    download_location:"https://api.unsplash.com/photos/cat/download?ixid=abc"},
   user:{name:"Ali Photographer",links:{html:"https://unsplash.com/@ali_photographer"}},
   width:1200,height:900},
  {id:"b",alt_description:"Lamborghini",plus:true,
   urls:{regular:"https://images.unsplash.com/photo-premium"},links:{html:"https://unsplash.com/photos/premium"}},
  {id:"c",alt_description:"Tire factory",urls:{regular:"http://insecure.example/tire"},
   links:{html:"https://unsplash.com/photos/factory"}}
 ]});
 assert.equal(photos.length,1);
 assert.equal(photos[0].source,"Unsplash · Ali Photographer");
 assert.equal(photos[0].title,"Domestic cat resting on sofa");
 assert.equal(photos[0].attribution,"Ali Photographer");
 assert.equal(photos[0].photographerUrl,"https://unsplash.com/@ali_photographer?utm_source=1muslim_live&utm_medium=referral");
 assert.equal(photos[0].pageUrl,"https://unsplash.com/photos/cat?utm_source=1muslim_live&utm_medium=referral");
 assert.equal(photos[0].downloadLocation,"https://api.unsplash.com/photos/cat/download?ixid=abc");
 assert.ok(photos[0].imageUrl.includes("ixid=abc"));
});
test("Openverse excludes noncommercial and sensitive media, preserves licensing",()=>{
 const photos=provider.parseOpenversePhotos({results:[
  {title:"Rubber tire production machine",url:"https://image.example/tire.jpg",
   thumbnail:"https://thumb.example/tire.jpg",foreign_landing_url:"https://source.example/tire",
   license:"by",license_version:"4.0",license_url:"https://creativecommons.org/licenses/by/4.0/",
   creator:"Sami",category:"photograph",mature:false},
  {title:"Private nude",url:"https://image.example/x.jpg",
   foreign_landing_url:"https://source.example/x",license:"cc0",mature:true},
  {title:"Stock noncommercial",url:"https://image.example/nc.jpg",
   foreign_landing_url:"https://source.example/nc",license:"by-nc"},
  {title:"No attribution BY",url:"https://image.example/by.jpg",
   foreign_landing_url:"https://source.example/by",license:"by"},
  {title:"Public domain tire photo",url:"https://image.example/pd.jpg",
   foreign_landing_url:"https://source.example/pd",license:"cc0",category:"photograph"}
 ]});
 assert.equal(photos.length,2);
 assert.equal(photos[0].attribution,"Sami");
 assert.match(photos[0].source,/CC BY 4.0/);
 assert.equal(photos[0].licenseUrl,"https://creativecommons.org/licenses/by/4.0/");
 assert.match(photos[1].source,/CC0/);
});
test("Google legacy parser does not enable new signups or bypass license/relevance gates",()=>{
 const photos=provider.parseGoogleLegacyPhotos({items:[
  {title:"Tire manufacturing",link:"https://photos.example/tire.jpg",
   image:{contextLink:"https://site.example/factory",thumbnailLink:"https://thumb.example/tire.jpg",width:2000,height:1000}},
  {title:"Unsafe photo",link:"https://localhost/photo.jpg",
   image:{contextLink:"https://site.example/x"}}
 ]});
 assert.equal(photos.length,1);
 assert.equal(photos[0].source,"site.example");
 assert.match(source,/Date\.now\(\)>=Date\.UTC\(2027,0,1\)/);
 assert.match(source,/GOOGLE_CUSTOM_SEARCH_API_KEY/);
 assert.match(source,/GOOGLE_CUSTOM_SEARCH_CX/);
});
test("natural questions like tire manufacturing and domesticated cats match photos by actual subject",()=>{
 const {rankHudHudImageResults}=hudHudMediaTestModules().rank;
 const examples=[
  {title:"Industrial rubber tire at manufacturing facility",pageUrl:"https://example.org/tire",
   imageUrl:"https://example.org/tire.jpg",thumbnailUrl:"https://example.org/tire-small.jpg",
   source:"example.org",width:1500,height:1000},
  {title:"Domestic cat sitting on a couch",pageUrl:"https://example.org/cat",
   imageUrl:"https://example.org/cat.jpg",thumbnailUrl:"https://example.org/cat-small.jpg",
   source:"example.org",width:1500,height:1000},
  {title:"African elephant walking",pageUrl:"https://example.org/elephant",
   imageUrl:"https://example.org/elephant.jpg",thumbnailUrl:"https://example.org/elephant-small.jpg",
   source:"example.org",width:1500,height:1000}
 ];
 assert.deepEqual(rankHudHudImageResults(examples,"How are tires made?").map(x=>x.title),
  ["Industrial rubber tire at manufacturing facility"]);
 assert.deepEqual(rankHudHudImageResults(examples,"How are cats domesticated?").map(x=>x.title),
  ["Domestic cat sitting on a couch"]);
});
test("source provider orchestration protects private queries, cache and provider keys",()=>{
 const core=read("lib/server/one-muslim-image-search.ts");
 const route=read("app/api/web-search/images/route.ts");
 assert.match(core,/endpoint\.searchParams\.set\("count","60"\)/);
 assert.match(core,/endpoint\.searchParams\.set\("safesearch","strict"\)/);
 assert.match(core,/searchOpenversePhotos\(normalized\)/);
 assert.match(core,/searchPexelsPhotos\(normalized\)/);
 assert.match(core,/searchUnsplashPhotos\(normalized\)/);
 assert.match(core,/searchCommonsImages\(normalized\)/);
 assert.match(core,/rankHudHudImageResults\(candidates,normalized\)/);
 assert.match(core,/const inflight=new Map/);
 assert.match(core,/expires:Date\.now\(\)\+180_000/);
 assert.match(core,/const allowed=isPublicCommonsImageQuery\(normalized\)/);
 assert.match(route,/claimSearchQuota\(req,"images"\)/);
 assert.doesNotMatch(core,/NEXT_PUBLIC_PEXELS|NEXT_PUBLIC_UNSPLASH|NEXT_PUBLIC_GOOGLE/);
});
