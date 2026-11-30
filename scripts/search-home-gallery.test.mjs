import assert from "node:assert/strict";
import test from "node:test";
import {HOME_GALLERY_PHOTOS,HOME_GALLERY_SEARCH_KEY,safeGalleryUrl,galleryPhotosFromSource,buildHomeGalleryPhotos}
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
