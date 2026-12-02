import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {isHudHudSocialOnlyQuery,publicPlaceImageQuery,publicPhotoMatchesResult}
 from "../app/lib/hudhud-public-result-intent.ts";

test("Salam, thanks and microphone acknowledgments never trigger unrelated web listings",()=>{
 for(const text of ["Assalamu Alaikum!","As-salamu alaykum","Wa alaykum assalam",
  "Hello HudHud","good morning","Thank you","Are you listening?","you","Okay","wait"]){
  assert.equal(isHudHudSocialOnlyQuery(text),true,text);
 }
 for(const text of ["What does assalamu alaikum mean?","Chinese restaurants in Moreno Valley",
  "Please find a verse about patience","Tell me about Morocco",
  "Assalamu alaikum. Find Mr You Express restaurant."]){
  assert.equal(isHudHudSocialOnlyQuery(text),false,text);
 }
});
test("Public place photo lookup never submits a full spoken query or generic video",()=>{
 assert.equal(publicPlaceImageQuery("Mr. You Express Restaurant | Chinese Restaurant in Moreno Valley, CA","web"),
  "Mr. You Express Restaurant | Chinese Restaurant in Moreno Valley, CA");
 assert.equal(publicPlaceImageQuery("Mr. You Chinese Food 9589 Central Ave, Montclair, CA","web")!==null,true);
 assert.equal(publicPlaceImageQuery("A motivational quote from HudHud","web"),null);
 assert.equal(publicPlaceImageQuery("Mr. You Restaurant tour","video"),null);
});
test("Brand and location must be evidenced before using an external photo",()=>{
 const title="Mr. You Express Restaurant | Chinese Restaurant in Moreno Valley, CA";
 const original="https://review.example/restaurants/mr-you-moreno-valley";
 assert.equal(publicPhotoMatchesResult("Mr You Express Restaurant Moreno Valley",
  "https://photos.example/mr-you-express-moreno-valley.jpg",title,original),true);
 assert.equal(publicPhotoMatchesResult("Generic Chinese restaurant",
  "https://photos.example/restaurants.jpg",title,original),false);
 assert.equal(publicPhotoMatchesResult("Mr You Express Restaurant San Diego",
  "https://photos.example/mr-you-express-san-diego.jpg",title,original),false);
 assert.equal(publicPhotoMatchesResult("Mr You Express Restaurant",
  original,title,original),true);
});
test("Search Home uses safe image-provider matches but keeps a truthful fallback and accessible controls",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const component=read("app/search/SearchHomeTopResults.tsx");
 const handoff=read("app/lib/member-search-handoff.ts");
 const style=read("app/search/search-home-result-refinement.css");
 assert.match(handoff,/isHudHudSocialOnlyQuery\(normalized\)/);
 assert.match(component,/publicPhotoMatchesResult\(/);
 assert.match(component,/rankHudHudImageResults\(/);
 assert.match(component,/api\/web-search\/images\?q=/);
 assert.match(component,/cache:"no-store",signal:controller\.signal/);
 assert.match(component,/referrerPolicy="no-referrer"/);
 assert.match(component,/smhEditorialMonogram/);
 assert.doesNotMatch(component,/smhEditorialPlay/);
 assert.match(style,/\.smhSourceDisclosure>summary/);
 assert.match(style,/background:transparent!important/);
 assert.match(style,/\.smhEditorialSeeAll/);
 assert.match(style,/text-decoration:underline/);
 assert.match(style,/prefers-reduced-motion/);
});
