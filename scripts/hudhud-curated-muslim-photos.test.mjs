import test from "node:test";import assert from "node:assert/strict";
import {HOME_AMBIENT_PHOTOS,HOME_GALLERY_PHOTOS} from "../app/search/search-home-gallery-data.ts";
test("people displayed in ambient selection have source-documented Muslim or Islamic context",()=>{
 const people=HOME_AMBIENT_PHOTOS.filter(x=>/men|women|people|portrait|family|community/i.test(x.title));
 assert.ok(people.some(x=>/women/i.test(x.title)));
 assert.ok(people.some(x=>/men/i.test(x.title)));
 for(const photo of people){
  assert.match(photo.title,/muslim|islamic/i);
  assert.match(photo.imageUrl,/^https:\/\/images\.pexels\.com\/photos\/\d+\//);
  assert.match(photo.pageUrl,/^https:\/\/www\.pexels\.com\/photo\//);
  assert.equal(photo.source,"Pexels");
 }
});
test("curated community photos have individual source pages and photographer metadata",()=>{
 const titles=["Muslim women praying together outdoors","Muslim men praying together at a mosque","Muslim women working together"];
 for(const title of titles){
  const p=HOME_GALLERY_PHOTOS.find(x=>x.title===title);
  assert.ok(p,title);
  assert.ok(p.attribution?.length);
  assert.match(p.pageUrl,/^https:\/\/www\.pexels\.com\/photo\//);
 }
});
