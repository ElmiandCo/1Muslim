import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {HOME_GALLERY_PHOTOS,HOME_AMBIENT_PHOTOS,HOME_GALLERY_SEARCH_KEY,safeGalleryUrl,galleryPhotosFromSource,buildHomeGalleryPhotos,photoQuickHudHudQuery}
 from "../app/search/search-home-gallery-data.ts";
import {hudHudProphetVisual} from "../app/lib/hudhud-prophet-visual.ts";

test("first visit has fifteen varied, source-linked real photos and no fabricated scripture",()=>{
 assert.ok(HOME_GALLERY_PHOTOS.length>=15);
 assert.ok(HOME_GALLERY_PHOTOS.some(p=>p.topic==="Cars"));
 assert.ok(HOME_GALLERY_PHOTOS.some(p=>p.topic==="Qibla"));
 assert.ok(HOME_GALLERY_PHOTOS.some(p=>p.topic==="Qur’an"));
 assert.ok(HOME_GALLERY_PHOTOS.some(p=>p.topic==="Technology"));
 assert.match(HOME_GALLERY_SEARCH_KEY,/home-explore:last-search/);
 assert.equal(new Set(HOME_GALLERY_PHOTOS.map(p=>p.imageUrl)).size,HOME_GALLERY_PHOTOS.length);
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
 assert.deepEqual(buildHomeGalleryPhotos([]),HOME_GALLERY_PHOTOS.slice(0,15));
});

test("tapping first-visit Cars and Wildlife tiles creates concise topic-specific image questions",()=>{
 const cars=HOME_GALLERY_PHOTOS.find(p=>p.topic==="Cars");
 const animals=HOME_GALLERY_PHOTOS.find(p=>p.topic==="Wildlife");
 const nature=HOME_GALLERY_PHOTOS.find(p=>p.topic==="Nature");
 assert.equal(photoQuickHudHudQuery(cars),"Show me photos of sports cars");
 assert.equal(photoQuickHudHudQuery(animals),"Show me photos of wildlife animals");
 assert.equal(photoQuickHudHudQuery(nature),"Show me photos of mountain landscapes");
 assert.ok(!photoQuickHudHudQuery(cars).includes("unsplash.com"));
});
test("sourced image tiles ask about their caption, never submit URLs or raw markup",()=>{
 const photo={...HOME_GALLERY_PHOTOS[0],topic:"Search result",
   title:"<Tesla Model S> at the auto show",pageUrl:"https://example.org/private-photo"};
 assert.equal(photoQuickHudHudQuery(photo),"Show me photos of Tesla Model S at the auto show");
 assert.ok(!photoQuickHudHudQuery(photo).includes("example.org"));
});
test("all three Explore surfaces submit photo taps into HudHud; source remains accessible",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const rail=read("app/search/SearchFeatureRails.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/page.tsx");
 const profile=read("app/profile/ProfileSearchHome.tsx");
 const hud=read("app/hudhud/page.tsx");
 const css=read("app/search/search-feature-rails.css");
 // The card now selects the trusted curated caption (or the existing safe
 // sourced-photo query), seeds only a loaded eligible image, and uses the
 // shared dispatcher once. Keep the actual guest/member/profile wiring below.
 const photoHandler=rail.slice(rail.indexOf("const picture="),rail.indexOf("const deepWatchCard="));
 const askHandler=rail.slice(rail.indexOf("const ask="),rail.indexOf("const picture="));
 assert.match(photoHandler,/const question=curated\?"Tell me about "\+curated\.title:photoQuickHudHudQuery\(photo\)/);
 assert.match(photoHandler,/selectedImage\?\.complete&&selectedImage\.naturalWidth>0&&!hudHudConversationNeedsNoWebPhotos\(question\)&&!hudHudProphetVisual\(question\)/);
 assert.match(photoHandler,/publishHomeSourcedPhotos\(question,\[photo\]\)/);
 assert.equal((photoHandler.match(/\bask\(question\)/g)||[]).length,1);
 assert.equal((askHandler.match(/\bonPhotoQuery\(question\)/g)||[]).length,1);
 assert.match(askHandler,/\.scrollIntoView\(\{behavior:window\.matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\?"auto":"smooth",block:"start"\}\)/);
 assert.match(askHandler,/querySelector<HTMLElement>\("\.smhResponseSpace"\)/);
 assert.match(member,/className="smhResponseSpace"/);
 assert.match(read("app/search/SearchGuestLanding.tsx"),/className="smhResponseSpace smhGuestResponseSpace"/);
 assert.match(rail,/className="dsGallerySource"/);
 assert.match(rail,/type="button"/);
 assert.match(member,/onPhotoQuery=\{question=>runQuestion\(question,"hudhud"\)\}/);
 assert.match(profile,/onPhotoQuery=\{question=>runStage\("hudhud",question\)\}/);
 assert.match(guest,/onPhotoQuery=\{question=>\{setQuery\(question\);setGuestQuestion\(old=>\(\{text:question,id:old\.id\+1\}\)\)\}\}/);
 assert.match(hud,/params\.get\("submit"\)!=="1"/);
 assert.match(hud,/tabHistoryReady/);
 assert.match(hud,/askRef\.current\(question\)/);
 assert.match(hud,/url\.searchParams\.delete\("submit"\)/);
 assert.match(css,/\.dsGalleryQuickCard \.dsGalleryAsk/);
});

test("idle media selects sharp editorial ambience, not the last blurry search-result thumbnail",()=>{
 assert.ok(HOME_AMBIENT_PHOTOS.length>=6);
 assert.ok(HOME_AMBIENT_PHOTOS.every(photo=>photo.topic!=="Search result"));
 assert.ok(HOME_AMBIENT_PHOTOS.every(photo=>photo.source==="Unsplash"));
 assert.ok(HOME_AMBIENT_PHOTOS.every(photo=>photo.imageUrl.includes("w=1600")&&photo.imageUrl.includes("q=86")));
 assert.ok(HOME_AMBIENT_PHOTOS.every(photo=>safeGalleryUrl(photo.imageUrl)&&safeGalleryUrl(photo.pageUrl)));
 const card=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 const layered=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.match(card,/HOME_AMBIENT_PHOTOS\.filter\(photo=>/);
 assert.doesNotMatch(card,/useHomeInterestReel\(/);
 assert.match(card,/const photoUrl=safeGalleryUrl\(currentPhoto\?\.imageUrl\)\|\|safeGalleryUrl\(currentPhoto\?\.thumbnailUrl\)/);
 assert.match(layered,/safeGalleryUrl\(item\.imageUrl\)\|\|safeGalleryUrl\(item\.thumbnailUrl\)/);
});

test("full submitted query reaches religious safety and source reuse even beyond 90 characters",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const rail=read("app/search/SearchFeatureRails.tsx");
 const expression=rail.match(/const activeTopic=([^;]+);/)?.[1];
 assert.ok(expression,"actual mounted query selection must exist");
 const activeTopic=new Function("query","layout","lastQuery","return "+expression);
 const cache=read("app/search/hudhud-home-sourced-photos.ts");
 const keyExpression=cache.match(/const keyFor=\(value:string\)=>([^;]+);/)?.[1];
 assert.ok(keyExpression);
 const keyFor=new Function("value","return "+keyExpression);
 const long="Tell me about the life, teachings, early community, and important historical events involving Prophet Muhammad.";
 assert.ok(long.indexOf("Prophet")>90);
 assert.equal(hudHudProphetVisual(long.slice(0,90)),null);
 for(const layout of ["editorial","default"]){
  const selected=activeTopic("  "+long+"  ",layout,"prior topic");
  assert.equal(selected,long);
  assert.equal(hudHudProphetVisual(selected)?.id,"Muhammad");
  assert.equal(keyFor(selected),keyFor(long));
 }
 assert.notEqual(keyFor(long.slice(0,90)),keyFor(long));
 assert.equal(activeTopic("","editorial","prior topic"),"");
 assert.equal(activeTopic("","default",long),long);
 assert.match(rail,/const clean=query\.trim\(\);/);
 assert.match(rail,/detail\.query\.trim\(\):""/);
 assert.match(rail,/hudHudProphetVisual\(activeTopic\)/);
 assert.match(rail,/publishHomeSourcedPhotos\(activeTopic,sourced\)/);
 assert.match(rail,/publishHomeSourcedPhotos\(activeTopic,photos\)/);
 assert.match(rail,/encodeURIComponent\(publicTopic\)/);
});
