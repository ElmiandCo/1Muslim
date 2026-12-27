import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {selectSavedTopicVisual,uniqueSavedTopics} from "../app/search/home-recent-visuals.mjs";
const owner="11111111-1111-4111-8111-111111111111",id="22222222-2222-4222-8222-222222222222";
const image=x=>({imageUrl:"https://images.unsplash.com/photo-"+x,thumbnailUrl:"https://images.unsplash.com/photo-"+x+"?w=300",
 pageUrl:"https://unsplash.com/photos/"+x,title:"Mountains at dusk",source:"Unsplash"});
const record=(photos=[image("a")])=>({signedIn:true,enabled:true,ownerId:owner,
 session:{id,lines:[{role:"user",content:"show mountains"},
  {role:"assistant",content:"A range of mountains",presentation:{kind:"image",query:"mountains"},images:photos}]}});
test("only enabled saved owner sessions produce a real photo",()=>{
 assert.equal(selectSavedTopicVisual(record(),owner,id,"Mountain scenery")?.photos.length,1);
 assert.equal(selectSavedTopicVisual({...record(),ownerId:"other"},owner,id,"Mountain scenery"),null);
 assert.equal(selectSavedTopicVisual({...record(),enabled:false},owner,id,"Mountain scenery"),null);
 assert.equal(selectSavedTopicVisual(record(),"another",id,"Mountain scenery"),null);
 assert.equal(selectSavedTopicVisual(record(),owner,"other","Mountain scenery"),null);
});
test("several real saved images are retained, with unsafe images refused",()=>{
 const found=selectSavedTopicVisual(record([image("a"),image("b"),image("a"),
  {...image("c"),imageUrl:"http://example.com/c"},
  {...image("d"),imageUrl:"https://127.0.0.1/d"},
  {...image("e"),imageUrl:"https://example.com/e?token=secret"}]),owner,id,"Mountain scenery");
 assert.deepEqual(found?.photos.map(p=>p.imageUrl),[image("a").imageUrl,image("b").imageUrl]);
 assert.equal(selectSavedTopicVisual({...record(),session:{id,lines:[{role:"assistant",content:"text",presentation:{kind:"text"},images:[image("a")]}]}},owner,id,"Mountain scenery"),null);
});
test("display one thumbnail per distinct original topic",()=>{
 const a=selectSavedTopicVisual(record(),owner,id,"Mountains");
 const b=selectSavedTopicVisual(record([image("b")]),owner,id,"Desert");
 const c=selectSavedTopicVisual(record([image("c")]),owner,id,"  MOUNTAINS ");
 assert.deepEqual(uniqueSavedTopics([a,b,c]).map(x=>x.title),["Mountains","Desert"]);
});
test("visuals use private saved-session reads and the existing Home restore only",()=>{
 const ui=readFileSync("app/search/HomeRecentVisuals.tsx","utf8");
 const parent=readFileSync("app/search/HomeSavedChats.tsx","utf8");
 assert.match(ui,/\/api\/hudhud\/memory\?session=/);
 assert.match(ui,/db\.auth\.getUser\(\)/);
 assert.match(ui,/controller\.abort\(\)/);
 assert.match(ui,/x-hudhud-owner/);
 assert.match(ui,/onSelect\(topic\.id\)/);
 assert.doesNotMatch(ui,/\/api\/web-search|\/api\/discover\/ask|localStorage|sessionStorage/);
 assert.match(parent,/onTopics=\{setVisuals\} inline\/>/);
});

import {sanitizeSavedPhotoManifest} from "../app/lib/hudhud-saved-photo-manifest.mjs";
test("consented future Home saves retain up to six real sourced photos",()=>{
 const source=Array.from({length:8},(_,i)=>image("scene-"+i));
 const sanitized=sanitizeSavedPhotoManifest([...source,source[0]]);
 assert.equal(sanitized.length,6);
 assert.equal(sanitized[0].imageUrl,source[0].imageUrl);
 assert.equal(sanitizeSavedPhotoManifest([{...image("bad"),imageUrl:"https://10.0.0.1/a"}]).length,0);
 assert.equal(sanitizeSavedPhotoManifest([{...image("bad"),thumbnailUrl:"https://example.com/photo?token=secret"}]).length,0);
 const api=readFileSync("app/api/hudhud/memory/route.ts","utf8");
 const history=readFileSync("app/search/useHomeAccountHistory.ts","utf8");
 assert.match(api,/if\(!pref\?\.enabled\)return reply/);
 assert.match(api,/sanitizeSavedPhotoManifest\(value\.images\)\.filter\(image=>hudHudFamilyPhotoMetadataAllowed\(image\)\)/);
 assert.match(api,/payload\.length>45000/);
 assert.match(api,/eq\("user_id",user\.id\)/);
 assert.match(history,/line\.images\.slice\(0,6\)/);
});

test("a topic photo tap retains the image-bearing saved turn after a later text reply",()=>{
 const ui=readFileSync("app/search/HomeRecentVisuals.tsx","utf8");
 const drawer=readFileSync("app/search/HomeAccountDrawer.tsx","utf8");
 const dialog=readFileSync("app/search/HomeRecentVisualOverlay.tsx","utf8");
 const parent=readFileSync("app/search/HomeSavedChats.tsx","utf8");
 assert.match(ui,/uniqueSavedTopics\(\[\.\.\.found,\{\.\.\.candidate,photos\}\],6\)/);
 assert.match(ui,/found\.splice\(0,found\.length,\.\.\.next\)/);
 assert.match(ui,/if\(opened\)onOpenVisuals\?\.\(topic\)/);
 assert.match(parent,/onOpenVisuals=\{onOpenVisuals\}/);
 assert.match(drawer,/onOpenVisuals=\{setRecentVisual\}/);
 assert.match(drawer,/<HomeRecentVisualOverlay key=\{recentVisual\.id\}/);
 assert.match(dialog,/createPortal/);
 assert.match(dialog,/node\.showModal\(\)/);
 assert.match(dialog,/topic\.photos\[index\]/);
 assert.doesNotMatch(dialog,/\/api\/web-search|\/api\/discover\/ask|localStorage/);
});

test("saved topic action cards use authorized deletion and inline slim photographs",()=>{
 const p=readFileSync("app/search/HomeSavedChats.tsx","utf8"),css=readFileSync("app/search/home-account-drawer.css","utf8");
 assert.match(p,/className="smhSavedChatMore"/);
 assert.match(p,/Add to Favorites/);
 assert.match(p,/window.confirm\(/);
 assert.match(p,/action:"delete",id/);
 assert.match(p,/x-hudhud-owner/);
 assert.match(p,/smhSavedChatPhotoStrip/);
 assert.match(css,/max-height:52px/);
 assert.match(css,/smhSavedFavoriteGlow 1100ms/);
});
