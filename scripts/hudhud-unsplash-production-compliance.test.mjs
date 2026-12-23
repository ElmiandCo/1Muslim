import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import ts from "typescript";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const route=read("app/api/hudhud/unsplash-photo-use/route.ts");
const js=ts.transpileModule(route,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const module={exports:{}};
const safeUnsplashDownloadLocation=new Function("require","module","exports",js+"\nreturn safeUnsplashDownloadLocation;")(
 name=>{
  if(name==="next/server")return {NextResponse:{json:()=>({})}};
  if(name==="../../../../lib/server/search-api-quota")return {claimSearchQuota:async()=>"limited"};
  throw new Error(name);
 },module,module.exports);


test("download tracking only accepts Unsplash's per-photo HTTPS event path; preserves ixid",()=>{
 const good="https://api.unsplash.com/photos/abc_123/download?ixid=mock-index";
 assert.equal(safeUnsplashDownloadLocation(good),good);
 for(const bad of ["http://api.unsplash.com/photos/abc/download",
  "https://api.unsplash.com.evil.org/photos/abc/download",
  "https://api.unsplash.com/photos/abc", 
  "https://api.unsplash.com/photos/abc/download?evil=1",
  "https://api.unsplash.com/photos/abc/download#redirect",
  "https://api.unsplash.com:444/photos/abc/download",
  "https://127.0.0.1/photos/abc/download",
  "https://api.unsplash.com@evil.example/photos/abc/download",
  "file:///etc/passwd",null,undefined]){
  assert.equal(safeUnsplashDownloadLocation(bad),null,String(bad));
 }
});
test("Unsplash key stays server-side and a fake image cannot access an arbitrary URL",()=>{
 const component=read("app/components/UnsplashPhotoCredit.tsx");
 const providers=read("lib/server/one-muslim-image-providers.ts");
 const model=read("lib/server/one-muslim-image-search.ts");
 const quota=read("lib/server/search-api-quota.ts");
 assert.match(route,/process\.env\.UNSPLASH_ACCESS_KEY/);
 assert.match(route,/"Authorization":"Client-ID "\+key/);
 assert.match(route,/claimSearchQuota\(req,"unsplash"\)/);
 assert.match(route,/redirect:"error"/);
 assert.match(route,/private, no-store/);
 assert.match(quota,/unsplash:\{perVisitor:/);
 assert.match(component,/Photo by <a href=\{photo\.photographerUrl\}/);
 assert.match(component,/utm_source=1muslim_live&utm_medium=referral/);
 assert.match(component,/trackUnsplashPhotoSelection/);
 assert.match(component,/\/api\/hudhud\/unsplash-photo-use/);
 assert.match(providers,/download_location/);
 assert.match(providers,/utm_source/);
 assert.match(model,/photographerUrl\?:string;downloadLocation\?:string/);
 assert.doesNotMatch(component,/process\.env|UNSPLASH_ACCESS_KEY|Client-ID/);
});
test("Search Home, image SERP, HudHud movie and gallery all visibly attribute Unsplash",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const result=read("app/components/WebSearchPanel.tsx");
 const movie=read("app/components/HudHudLayeredPresentation.tsx");
 const gallery=read("app/hudhud/HudHudFocusStage.tsx");
 const reel=read("app/search/home-interest-engine.ts");
 for(const code of [home,result,movie,gallery])assert.match(code,/<UnsplashPhotoCredit/);
 for(const code of [home,movie,gallery])assert.match(code,/trackUnsplashPhotoSelection/);
 assert.match(reel,/photographerUrl\?:string;downloadLocation\?:string/);
 assert.match(movie,/creditedPhoto\?\.photographerUrl/);
 assert.match(home,/displayedPreview\|\|\(hasReply\?creditedHeroPhoto:galleryPhoto\)\)\?\.photographerUrl/);
 assert.match(home,/const creditedHeroPhoto=manualPhoto\|\|\(directedUrl\?directedSourceImage:null\)\|\|currentPhoto/);
 assert.match(home,/hudHudPhotoMatchesSpokenCue\(directedSourceImage\.title,activeCue\)/);
});
