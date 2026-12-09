import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {approvedAsset,evidenceFor,visualScore,verifyTopPhotos,visionBlocked,visionErrorClass} from "../lib/server/hudhud-cloud-vision.ts";
import {matchesContext} from "../app/lib/hudhud-visual-training.ts";
const safety={adult:"VERY_UNLIKELY",racy:"UNLIKELY",medical:"UNLIKELY",violence:"VERY_UNLIKELY"};
const annotation=(name,color)=>({safeSearchAnnotation:safety,localizedObjectAnnotations:[{name,score:.95}],
 imagePropertiesAnnotation:{dominantColors:{colors:color?[{color,pixelFraction:.18}]:[]}}});
const photo=(n,title="Dog")=>({title,source:"Openverse",pageUrl:"https://www.flickr.com/photos/public/"+n,
 imageUrl:"https://live.staticflickr.com/123/"+n+".jpg",thumbnailUrl:"https://live.staticflickr.com/123/"+n+".jpg"});
test("species, device, historical context and color require consistent evidence",()=>{
 const score=(name,query,color)=>visualScore(evidenceFor(annotation(name,color)),query);
 assert.equal(score("Dog","dog"),1);
 assert.equal(score("Dog","elephant"),-1);
 assert.equal(score("Giraffe","giraffe wildlife"),1);
 assert.equal(score("Pelican","squirrel"),-1);
 assert.equal(score("Squirrel","pelican"),-1);
 assert.equal(score("Squirrel","squirrel"),1);
 assert.equal(score("Macintosh","new Apple products"),-1);
 assert.equal(score("Mobile phone","iPhone 18 Pro"),1);
 assert.equal(score("Bicycle","running shoes"),-1);
 assert.equal(score("Car","blue car",{red:220,blue:12}),-1);
 assert.equal(score("Car","blue car",{red:12,blue:222}),1);
 assert.equal(matchesContext("A sunset shot on iPhone 18 Pro","iPhone 18 Pro"),false);
 assert.equal(matchesContext("Vintage Apple Macintosh","latest Apple products"),false);
 assert.equal(visualScore(evidenceFor({safeSearchAnnotation:{...safety,adult:"POSSIBLE"}}),"forest"),-1);
 assert.equal(visualScore(evidenceFor({}),"forest"),-1);
});
test("only exact public HTTPS image hosts can be downloaded",()=>{
 for(const raw of ["http://images.unsplash.com/a","https://images.unsplash.com.attacker.org/a",
  "https://images.pexels.com:444/a","https://127.0.0.1/a","https://[::1]/a","https://169.254.169.254/a",
  "file:///tmp/image.jpg","https://a@live.staticflickr.com/1","https://upload.wikimedia.org/a?token=secret"])
  assert.equal(approvedAsset(raw),false,raw);
 assert.equal(approvedAsset(photo(1).imageUrl),true);
});
test("bounded concurrent checks never share user text, retain known exclusions and fail back to mandatory moderation",async t=>{
 const env={GOOGLE_CLOUD_VISION_API_KEY:"fixture-only",NEXT_PUBLIC_SUPABASE_URL:"https://database.invalid",
  HUDHUD_CLOUD_VISION:"on",SUPABASE_SERVICE_ROLE_KEY:"service-fixture"};
 const original=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));
 const oldFetch=globalThis.fetch;
 t.after(()=>{globalThis.fetch=oldFetch;for(const [k,v] of Object.entries(original)){
  if(v===undefined)delete process.env[k];else process.env[k]=v;
 }});
 Object.assign(process.env,env);
 let mode="success",calls=0,claims=0,downloads=0;
 globalThis.fetch=async(url,init)=>{
  if(url.startsWith("https://database.invalid/")){
   claims++;
   assert.deepEqual(JSON.parse(init.body),{p_key:"vision:global",p_max:200,p_window_seconds:86400});
   return Response.json(mode!=="limited");
  }
  if(url==="https://vision.googleapis.com/v1/images:annotate"){
   calls++;
   assert.equal(init.headers["X-Goog-Api-Key"],"fixture-only");
   assert.equal(init.redirect,"error");
   const {requests}=JSON.parse(init.body);
   assert.equal(requests.length,1);
   assert.deepEqual(Object.keys(requests[0].image),["content"]);
   assert.ok(requests[0].features.some(f=>f.type==="SAFE_SEARCH_DETECTION"));
   assert.doesNotMatch(init.body,/flickr|transcript|fixture-only|Dog/);
   if(mode==="timeout")throw new DOMException("timeout","TimeoutError");
   if(mode==="invalid")return Response.json({error:{details:[{reason:"API_KEY_INVALID"}]}},{status:400});
   const item=annotation(calls===1?"Pelican":"Dog");
   if(mode==="unsafe")item.safeSearchAnnotation={...safety,racy:"LIKELY"};
   return Response.json({responses:[item]});
  }
  downloads++;
  assert.ok(approvedAsset(url));
  assert.equal(init.redirect,"error");
  return new Response(Uint8Array.of(255,216,255,1,2,3),{headers:{"content-type":"image/jpeg",
   ...(mode==="large"?{"content-length":"9000000"}:{})}});
 };
 const items=[photo(1),photo(2),photo(3)];
 const run=(input,allowed=input)=>verifyTopPhotos(input,"dog",Promise.resolve(allowed));
 const [a,b]=await Promise.all([run(items),run(items)]);
 assert.deepEqual(a,items.slice(1));assert.deepEqual(a,b);
 assert.deepEqual([calls,claims,downloads],[2,2,2]);
 assert.deepEqual(await run(items,[items[0]]),[]);
 assert.equal(calls,2);
 mode="unsafe";assert.deepEqual(await run([photo(4)]),[]);
 assert.equal(visionBlocked(photo(4)),true);
 assert.equal(visionBlocked(photo(3)),false);
 assert.deepEqual(await run([...items,photo(4)]),items.slice(1));
 mode="large";await run([photo(5)]);assert.equal(claims,3);
 mode="limited";await run([photo(6)]);assert.equal(calls,3);
 mode="timeout";assert.deepEqual(await run([photo(7)]),[photo(7)]);assert.equal(calls,4);
 mode="invalid";assert.deepEqual(await run([photo(8)],[]),[]);assert.equal(calls,5);
 await run([photo(9)]);assert.equal(calls,5);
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

test("diagnostics classify provider failures without returning credentials or free-form messages",()=>{
 assert.equal(visionErrorClass({error:{details:[{}, {reason:"API_KEY_IP_ADDRESS_BLOCKED"}]}}),"API_KEY_IP_ADDRESS_BLOCKED");
 assert.equal(visionErrorClass({error:{message:"Enable billing for secret-project-id"}}),"BILLING_REQUIRED");
 assert.equal(visionErrorClass({error:{message:"secret",details:[{reason:"secret"}]}}),"request_error");
 assert.equal(visionErrorClass(null),"request_error");
});
