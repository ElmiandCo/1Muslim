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
 name=>{if(name==="./one-muslim-commons-images.ts")return {isPublicCommonsImageQuery:()=>true};throw Error(name)},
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
test("Openverse tags stay private and low-confidence machine labels cannot veto photos",()=>{
 const [photo]=provider.parseOpenversePhotos({results:[{title:"Wildlife",license:"cc0",
  url:"https://image.example/wild.jpg",foreign_landing_url:"https://example.org/wildlife",
  tags:[{name:"Pelican",accuracy:.97},{name:"fox",accuracy:.5},{name:"Acorn"},{name:"cat",accuracy:2}]}]});
 assert.deepEqual(provider.photoLabels(photo),{machine:["pelican"],descriptive:["acorn"]});
 assert.doesNotMatch(JSON.stringify(photo),/pelican|acorn|accuracy/i);
 assert.doesNotMatch(source,/customsearch\.googleapis|GOOGLE_CUSTOM_SEARCH/);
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
 assert.match(route,/claimSearchQuota\(req,"images",capture\)/);
 assert.doesNotMatch(core,/NEXT_PUBLIC_PEXELS|NEXT_PUBLIC_UNSPLASH|NEXT_PUBLIC_GOOGLE/);
});


// Serper tests use mocked provider requests and quota reservation; no live credits.
const serperTs=read("lib/server/one-muslim-serper-images.ts");
const serperJs=ts.transpileModule(serperTs,{compilerOptions:{
 module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022
}}).outputText;
const filmstripSource=read("app/lib/hudhud-smart-photo-filmstrip.ts");
const filmstripModule={exports:{}};
new Function("module","exports",ts.transpileModule(filmstripSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(filmstripModule,filmstripModule.exports);
const serperModule={exports:{}};
new Function("require","module","exports",serperJs)(name=>{
 if(name==="./one-muslim-commons-images.ts")return {isPublicCommonsImageQuery:q=>typeof q==="string"&&q.trim().length>=2&&q.length<=120};
 if(name==="./search-api-quota.ts")return {claimSerperImageUnit:async()=>false};
 if(name==="../../app/lib/hudhud-smart-photo-filmstrip.ts")return filmstripModule.exports;
 throw Error(name);
},serperModule,serperModule.exports);
const serper=serperModule.exports;
const googleThumb="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcExample1234567890&s";
const validSerper={title:"Saturn and its rings",link:"https://science.nasa.gov/saturn/",imageUrl:"https://images.example.org/saturn.jpg",thumbnailUrl:googleThumb,thumbnailWidth:300,thumbnailHeight:200};
test("Serper only sends bounded public subjects; no private or conversational text",()=>{
 for(const q of ["Saturn","Toyota Supra","solar system formation","Quran manuscript"])assert.equal(serper.serperSubjectAllowed(q),true,q);
 for(const q of ["my account","what is my password","medical records","Jane@example.com","123456","https://example.org","Tell me about Saturn","no images","private photos","your address"])assert.equal(serper.serperSubjectAllowed(q),false,q);
});
test("Serper maps real publisher links; arbitrary origin images use Google thumbnail, never invented license",()=>{
 const parsed=serper.parseSerperPhotos({images:[validSerper,validSerper,
  {...validSerper,link:"https://127.0.0.1/private"},
  {...validSerper,link:"https://a.local/pic"},
  {...validSerper,thumbnailUrl:"https://encrypted-tbn0.gstatic.com.evil.org/images?q=tbn:ANd9GcExample1234567890"},
  {...validSerper,thumbnailUrl:"https://encrypted-tbn0.gstatic.com/other?q=tbn:ANd9GcExample1234567890"},
  {...validSerper,thumbnailUrl:"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcExample1234567890&token=private"}]});
 assert.equal(parsed.length,1);
 const [photo]=parsed;
 assert.equal(serper.parseSerperPhotos({images:[validSerper,validSerper]}).length,1);
 assert.equal(photo.imageUrl,new URL(googleThumb).href);
 assert.equal(photo.thumbnailUrl,photo.imageUrl);
 assert.equal(photo.pageUrl,validSerper.link);
 assert.equal(photo.source,"science.nasa.gov · Google Images via Serper");
 assert.equal(photo.width,300);
 assert.equal(photo.license,undefined);
 assert.equal(photo.licenseUrl,undefined);
 assert.deepEqual(serper.parseSerperPhotos({images:[null,{}, {...validSerper,thumbnailUrl:"http://example.org/image.jpg"}]}),[]);
 const [trusted]=serper.parseSerperPhotos({images:[{...validSerper,imageUrl:"https://upload.wikimedia.org/wikipedia/commons/a/ab/Saturn.jpg",imageWidth:1200,imageHeight:800}]});
 assert.equal(trusted.imageUrl,"https://upload.wikimedia.org/wikipedia/commons/a/ab/Saturn.jpg");
 assert.equal(trusted.width,1200);
});
test("Serper requires budget, fixed endpoint, header credential, safe mode and bounded results; outages are nonfatal",async()=>{
 const calls=[];let claims=0;
 const fetchImpl=async(u,o)=>{calls.push({u,o});return {ok:true,status:200,json:async()=>({images:[validSerper]})}};
 const options={key:"dummy-test-key",enabled:true,reserve:async()=>{claims++;return true},fetchImpl};
 assert.deepEqual(await serper.searchSerperPhotos("my address",options),[]);
 assert.equal(claims,0);
 assert.deepEqual(await serper.searchSerperPhotos("Saturn",{...options,reserve:async()=>false}),[]);
 assert.equal(calls.length,0);
 assert.deepEqual(await serper.searchSerperPhotos("Saturn",{...options,enabled:false}),[]);
 assert.equal((await serper.searchSerperPhotos("Saturn",options)).length,1);
 assert.equal(calls.length,1);
 assert.equal(calls[0].u,"https://google.serper.dev/images");
 assert.equal(calls[0].o.headers["X-API-KEY"],"dummy-test-key");
 assert.equal(calls[0].o.redirect,"error");
 assert.deepEqual(JSON.parse(calls[0].o.body),{q:"Saturn",gl:"us",hl:"en",num:10,safe:"active"});
 assert.deepEqual(await serper.searchSerperPhotos("Saturn",{...options,fetchImpl:async()=>{throw Error("network")}}),[]);
 assert.deepEqual(await serper.searchSerperPhotos("Saturn",{...options,fetchImpl:async()=>({ok:false,status:500})}),[]);
 assert.deepEqual(await serper.searchSerperPhotos("Saturn",{...options,fetchImpl:async()=>({ok:true,status:200,json:async()=>{throw Error("malformed")}})}),[]);
});
test("Google connector enters the same moderated source pipeline and shared pilot cap",()=>{
 const core=read("lib/server/one-muslim-image-search.ts"),quota=read("lib/server/search-api-quota.ts"),vision=read("lib/server/hudhud-photo-verification.ts");
 assert.match(core,/searchSerperPhotos\(normalized\)/);
 assert.match(core,/community,serper,brave/);
 assert.match(core,/moderateHudHudPublicImages\(ranked\)/);
 assert.match(core,/Google Images \(Serper\)/);
 assert.match(quota,/"images:serper:global",100,86400,650/);
 assert.match(vision,/isSerperGoogleThumbnail\(raw\)/);
 assert.doesNotMatch(serperTs,/NEXT_PUBLIC_SERPER/);
});

test("Google thumbnails with different case-sensitive tokens survive provider, rank and storyboard deduplication",()=>{
 const {hudHudPhotoAssetKey,hudHudGoogleThumbnailIdentity}=filmstripModule.exports;
 const a="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcExample1234567890&s";
 const b="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcExample1234567891&s";
 const same="https://encrypted-tbn3.gstatic.com/images?q=tbn:ANd9GcExample1234567890&usqp=CAU";
 assert.notEqual(hudHudPhotoAssetKey(a),hudHudPhotoAssetKey(b));
 assert.equal(hudHudPhotoAssetKey(a),hudHudPhotoAssetKey(same));
 assert.notEqual(hudHudPhotoAssetKey(a),hudHudPhotoAssetKey(a.replace("Example","example")));
 assert.equal(hudHudGoogleThumbnailIdentity(a.replace("gstatic.com","gstatic.com.evil.org")),null);
 assert.equal(hudHudGoogleThumbnailIdentity(a+"&token=secret"),null);
 assert.equal(hudHudPhotoAssetKey("https://images.unsplash.com/photo-1?w=100"),hudHudPhotoAssetKey("https://images.unsplash.com/photo-1?w=800"));
 const rows=[{...validSerper,title:"Blue hydrangea bridal bouquet",thumbnailUrl:a},{...validSerper,title:"Blue wedding flowers",thumbnailUrl:b},{...validSerper,thumbnailUrl:same}];
 const photos=serper.parseSerperPhotos({images:rows});
 assert.equal(photos.length,2);
 const ranked=hudHudMediaTestModules().rank.rankHudHudImageResults(photos,"blue wedding flowers");
 assert.equal(ranked.length,2);
 const views=photos.map(p=>({src:p.imageUrl,title:p.title}));
 const rail=filmstripModule.exports.buildHudHudFilmstrip(views,[views,views],0);
 assert.equal(rail.length,2);
 assert.equal(new Set(rail.map(entry=>hudHudPhotoAssetKey(entry.photo.src))).size,2);
});
test("Serper gets two bounded review slots for ordinary public subjects without displacing protected sources",()=>{
 const google=serper.parseSerperPhotos({images:[validSerper,{...validSerper,thumbnailUrl:googleThumb.replace("7890","7891"),link:"https://example.org/saturn"}]});
 const other={title:"Saturn rings",imageUrl:"https://images.example.org/other.jpg",pageUrl:"https://example.org/other",source:"Other",thumbnailUrl:"https://images.example.org/other.jpg"};
 const ranked=[other,...google];
 assert.deepEqual(serper.preferSerperPhotos(ranked,google,false),[...google,other]);
 assert.deepEqual(serper.preferSerperPhotos(ranked,google,true),ranked);
 assert.deepEqual(serper.preferSerperPhotos(ranked,[],false),ranked);
 const core=read("lib/server/one-muslim-image-search.ts");
 assert.match(core,/preferSerperPhotos\(rankHudHudImageResults\(candidates,normalized\),/);
 assert.match(core,/moderateHudHudPublicImages\(ranked\)/);
 assert.match(core,/serperReturned:results\.filter/);
});
