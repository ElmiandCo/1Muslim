import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {HOME_GALLERY_PHOTOS,HOME_GALLERY_SEARCH_KEY,HOME_GALLERY_APP_SPOTLIGHTS,safeGalleryUrl,galleryPhotosFromSource,buildHomeGalleryPhotos,gallerySearchTerm,gallerySearchHref}
 from "../app/search/search-home-gallery-data.ts";

test("first visit has fifteen varied, source-linked real photos and no fabricated scripture",()=>{
 assert.equal(HOME_GALLERY_PHOTOS.length,15);
 assert.ok(HOME_GALLERY_PHOTOS.some(p=>p.topic==="Cars"));
 assert.ok(HOME_GALLERY_PHOTOS.some(p=>p.topic==="Qibla"));
 assert.ok(HOME_GALLERY_PHOTOS.some(p=>p.topic==="Qur’an"));
 assert.ok(HOME_GALLERY_PHOTOS.some(p=>p.topic==="Technology"));
 assert.match(HOME_GALLERY_SEARCH_KEY,/home-explore:last-search/);
 assert.equal(new Set(HOME_GALLERY_PHOTOS.map(p=>p.imageUrl)).size,15);
 assert.ok(HOME_GALLERY_PHOTOS.every(p=>safeGalleryUrl(p.imageUrl)&&safeGalleryUrl(p.pageUrl)));
 assert.ok(HOME_GALLERY_PHOTOS.every(p=>!p.title.includes("﷽")&&!/Surah \d+/.test(p.title)));
});
test("source URLs must be safe HTTPS, not javascript, local URLs or embedded credentials",()=>{
 for(const v of ["javascript:alert(1)","http://example.org/p.jpg","data:image/png;base64,a","/private.jpg",
  "https://localhost/secret","https://127.0.0.1/private","https://192.168.1.1","https://user:pass@example.org/p.jpg"]){
  assert.equal(safeGalleryUrl(v),null,v);
 }
 assert.equal(safeGalleryUrl("https://example.org/photo.jpg"),"https://example.org/photo.jpg");
});
test("HudHud/search images appear first, HTML is stripped, duplicates dropped and capped at 15",()=>{
 const input=[
  {title:"<b>Car</b>",thumbnailUrl:"https://pictures.example/c.jpg",pageUrl:"https://source.example/car",source:"External"},
  {title:"Duplicate",thumbnailUrl:"https://pictures.example/c.jpg",pageUrl:"https://source.example/other",source:"External"},
  {title:"Bad",thumbnailUrl:"http://local/c.jpg",pageUrl:"https://source.example/bad"},
  {title:"Private",thumbnailUrl:"https://pictures.example/p.jpg",pageUrl:"javascript:alert(1)"}
 ];
 const sourced=galleryPhotosFromSource(input);
 assert.equal(sourced.length,1);
 assert.equal(sourced[0].title,"Car");
 assert.equal(buildHomeGalleryPhotos(sourced).length,15);
 assert.equal(buildHomeGalleryPhotos(sourced)[0].imageUrl,"https://pictures.example/c.jpg");
 assert.equal(galleryPhotosFromSource(Array.from({length:40},(_,n)=>({
  title:String(n),thumbnailUrl:"https://pictures.example/"+n+".jpg",pageUrl:"https://source.example/"+n}))).length,15);
});
test("missing image results never fabricate sources, and curated photos are the fallback",()=>{
 assert.deepEqual(galleryPhotosFromSource({error:"quota limit"}),[]);
 assert.equal(buildHomeGalleryPhotos([]).length,15);
 assert.deepEqual(buildHomeGalleryPhotos([]),HOME_GALLERY_PHOTOS);
});

test("image previews always open first-party search instead of Unsplash or promoted merchant pages",()=>{
 const sports=HOME_GALLERY_PHOTOS.find(photo=>photo.topic==="Sports");
 assert.ok(sports);
 assert.equal(gallerySearchHref(sports),"/search?q=Sports");
 assert.equal(gallerySearchHref(HOME_GALLERY_PHOTOS.find(photo=>photo.topic==="Qibla")),"/search?q=Qibla");
 const sourced=galleryPhotosFromSource([{title:"<em>Promoted Shop</em>",thumbnailUrl:"https://images.example/a.jpg",pageUrl:"https://merchant.example/shop",source:"Merchant"}])[0];
 assert.ok(sourced);
 assert.equal(gallerySearchHref(sourced,"laptop computers"),"/search?q=laptop%20computers");
 assert.equal(gallerySearchTerm(sourced,""),"Promoted Shop");
 assert.equal(gallerySearchTerm(sourced,"cats\n and dogs"),"cats  and dogs");
 assert.equal(gallerySearchHref(sourced).startsWith("/search?q="),true);
});
test("app spotlights route to actual 1Muslim pages and use image covers",()=>{
 assert.deepEqual(HOME_GALLERY_APP_SPOTLIGHTS.map(item=>item.href),[
  "/posts","/messages","/profile?section=muslimeen"
 ]);
 assert.ok(HOME_GALLERY_APP_SPOTLIGHTS.every(item=>item.href.startsWith("/")&&!item.href.startsWith("//")&&safeGalleryUrl(item.imageUrl)));
 const rail=readFileSync(new URL("../app/search/SearchFeatureRails.tsx",import.meta.url),"utf8");
 const guest=readFileSync(new URL("../app/search/page.tsx",import.meta.url),"utf8");
 const member=readFileSync(new URL("../app/search/SearchMemberHome.tsx",import.meta.url),"utf8");
 assert.match(rail,/const picture=.*=>\{[\s\S]*?<Link[\s\S]*?href=\{gallerySearchHref\(photo,lastQuery\)\}/);
 assert.doesNotMatch(rail,/href=\{photo\.pageUrl\}/);
 assert.doesNotMatch(rail,/target="_blank"/);
 assert.match(rail,/useAutoCarousel<HTMLElement>/);
 assert.match(rail,/!showShortcuts&&HOME_GALLERY_APP_SPOTLIGHTS\.map\(appCard\)/);
 assert.match(rail,/href="\/deepwatch"/);
 assert.match(rail,/href:"\/messages"/);
 assert.match(rail,/href:"\/profile\?section=muslimeen"/);
 assert.match(guest,/homeMode&&<SearchFeatureRails onSearchQuery=\{term=>commit\(term,"push"\)\}/);
 assert.match(member,/onSearchQuery=\{term=>\{stopRecognition\(\);stopAudio\(\);onOpenResults\(term\)\}\}/);
});
