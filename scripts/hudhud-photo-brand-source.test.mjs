import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 hudHudPhotoBrandRemoteSource,hudHudPhotoBrandSampleSize
} from "../app/lib/hudhud-photo-brand-source.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("only actual public known media CDNs can be fetched by photo-space vision",()=>{
 for(const host of [
  "imgs.search.brave.com","images.unsplash.com","images.pexels.com",
  "upload.wikimedia.org","media.istockphoto.com","media.gettyimages.com",
  "image.tmdb.org","m.media-amazon.com","i.ytimg.com"
 ]){
  const url=hudHudPhotoBrandRemoteSource("https://"+host+"/somephoto.jpg");
  assert.equal(url?.hostname,host);
 }
 for(const value of [
  "http://images.unsplash.com/a.jpg",
  "http://127.0.0.1/internal",
  "https://127.0.0.1/a.jpg",
  "https://10.0.0.1/a.jpg",
  "https://localhost/a",
  "https://images.unsplash.com.evil.com/a.jpg",
  "https://images.unsplash.com:8080/a.jpg",
  "https://username:password@images.unsplash.com/a.jpg",
  "https://evil.com/a.jpg",
  "file:///etc/passwd",
  "https://images.unsplash.com/a.jpg?api_key=secret",
  "https://images.unsplash.com/a.jpg?signature=secret",
  "https://images.unsplash.com/a.jpg#secret"
 ])assert.equal(hudHudPhotoBrandRemoteSource(value),null,value);
});

test("server image dimensions are tiny and bounded, preserving crop ratio",()=>{
 assert.deepEqual(hudHudPhotoBrandSampleSize("390x600"),{width:192,height:270});
 assert.deepEqual(hudHudPhotoBrandSampleSize("800x400"),{width:192,height:96});
 for(const value of [null,"", "0x999","111x999","2000x1000","200x99",
  "120x9999","../../etc/passwd","400x400&src=http://evil","NaNxNaN"])
  assert.equal(hudHudPhotoBrandSampleSize(value),null,String(value));
});

test("server produces ONLY safe-region data, not remote image bytes or an open proxy",()=>{
 const route=read("app/api/hudhud/photo-brand-zone/route.ts");
 assert.match(route,/hudHudPhotoBrandRemoteSource\(req\.nextUrl\.searchParams\.get\("src"\)\)/);
 assert.match(route,/hudHudPhotoBrandSampleSize\(req\.nextUrl\.searchParams\.get\("frame"\)\)/);
 assert.match(route,/responseHeaders=\{"Cache-Control":"private, no-store"/);
 assert.match(route,/MAX_BYTES=2_000_000/);
 assert.match(route,/MAX_ACTIVE=4/);
 assert.match(route,/MAX_STARTS_PER_MINUTE=70/);
 assert.match(route,/redirect:"error"/);
 assert.match(route,/AbortSignal\.timeout\(4000\)/);
 assert.match(route,/limitInputPixels:16_000_000/);
 assert.match(route,/format\|\|""/);
 assert.match(route,/hudHudChoosePhotoBrandZone\(new Uint8ClampedArray\(data\),info\.width,info\.height\)/);
 assert.match(route,/return NextResponse\.json\(\{placement\}/);
 assert.doesNotMatch(route,/process\.env|SUPABASE|OPENAI_API|BRAVE_SEARCH_API|NextResponse\(image|new Response\(image/);
});

test("a Brave CORS-restricted thumbnail gets the real on-site scan",()=>{
 const component=read("app/components/HudHudPhotoBrandOverlay.tsx");
 assert.match(component,/img\.crossOrigin="anonymous"/);
 assert.match(component,/img\.onerror=\(\)=>\{if\(live\)void askSourceVision\(\)/); // call on image CORS error
 assert.match(component,/catch\{void askSourceVision\(\);return\}/); // tainted canvas
 assert.match(component,/new URLSearchParams\(\{src,fit:currentFit,frame\}\)/);
 assert.match(component,/fetch\("\/api\/hudhud\/photo-brand-zone\?"/);
 assert.match(component,/typeof candidate\.confidence==="number"/);
 assert.match(component,/abort\.abort\(\)/);
});
