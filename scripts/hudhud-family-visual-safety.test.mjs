import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudFamilyPhotoMetadataAllowed,hudHudConversationNeedsNoWebPhotos}
 from "../app/lib/hudhud-family-visual-safety.ts";
const file=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const sample={
 title:"Red fox in a forest",source:"Wikimedia Commons",
 pageUrl:"https://commons.wikimedia.org/wiki/File:Red_fox",
 imageUrl:"https://upload.wikimedia.org/wikipedia/commons/fox.jpg"
};

test("HudHud answers short voice checks without internet portrait searches",()=>{
 for(const q of ["Can you hear me?","HudHud, are you listening?",
  "Hello HudHud!","Do you hear us?","Is my microphone working?","Okay"]){
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),true,q);
 }
 for(const q of ["Tell me about the history of microphones",
  "Show me photos of foxes","Can you hear me? Show images of cats"]){
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),false,q);
 }
});

test("family photo metadata rejects this incident and disturbing or suggestive media",()=>{
 assert.equal(hudHudFamilyPhotoMetadataAllowed(sample),true);
 for(const value of [
  {...sample,title:"Gamer with blood on her face"},
  {...sample,pageUrl:"https://evilmilk.com/article/gamer"},
  {...sample,title:"Sexually suggestive model"},
  {...sample,title:"Bloody gunshot wound"},
  {...sample,imageUrl:"https://images.example.com/nude-photo.jpeg"},
  {...sample,imageUrl:"http://insecure.example.com/photo.jpg"},
  {...sample,title:""}
 ])assert.equal(hudHudFamilyPhotoMetadataAllowed(value),false,JSON.stringify(value));
});

test("all image routes must use server pixel moderation, not captions alone",()=>{
 const provider=file("lib/server/one-muslim-image-search.ts");
 const moderation=file("lib/server/hudhud-family-image-moderation.ts");
 const hook=file("app/search/useHudHudTopicImages.ts");
 const home=file("app/search/SearchHudHudCardStack.tsx");
 const gallery=file("app/search/search-home-gallery-data.ts");
 assert.match(provider,/moderateHudHudPublicImages/);
 assert.match(moderation,/\/v1\/moderations/);
 assert.match(moderation,/omni-moderation-latest/);
 assert.match(moderation,/if\(!key\)return false/);
 assert.match(moderation,/if\(!response\.ok\)return false/);
 assert.match(moderation,/category_scores/);
 assert.match(hook,/hudHudFamilyPhotoMetadataAllowed/);
 assert.match(home,/hudHudFamilyPhotoMetadataAllowed/);
 assert.match(gallery,/hudHudFamilyPhotoMetadataAllowed/);
});
