import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {HOME_GALLERY_PHOTOS} from "../app/search/search-home-gallery-data.ts";
test("only source-documented Muslim community subjects are selected for idle people",()=>{
 const people=HOME_GALLERY_PHOTOS.filter(x=>x.topic==="Community");
 assert.ok(people.some(x=>/women/i.test(x.title)));
 assert.ok(people.some(x=>/men/i.test(x.title)));
 for(const photo of people){
  assert.match(photo.title,/muslim|islamic/i);
  assert.match(photo.imageUrl,/^https:\/\/images\.pexels\.com\/photos\/\d+\//);
  assert.match(photo.pageUrl,/^https:\/\/www\.pexels\.com\/photo\//);
  assert.equal(photo.source,"Pexels");
 }
 const home=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 assert.match(home,/HOME_GALLERY_PHOTOS\.filter\(photo=>photo\.topic==="Community"/);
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
