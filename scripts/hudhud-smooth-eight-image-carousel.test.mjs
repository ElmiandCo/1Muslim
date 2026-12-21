import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX,HUDHUD_SINGLE_DIRECTOR_FADE_MS,
 hudHudChooseThreeQueuedPhotos
} from "../app/lib/hudhud-single-photo-director.ts";
import {hudHudFamilyPhotoMetadataAllowed}
 from "../app/lib/hudhud-family-visual-safety.ts";
import {hudHudDiversePhotoSequence} from "../app/lib/hudhud-photo-variety.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("there is exactly ONE membership row on landing and after any search",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const stable=read("app/search/search-hudhud-stable-presentation.css");
 assert.equal((home.match(/<nav className="shcTierChooser"/g)||[]).length,1);
 assert.doesNotMatch(home,/<nav className="shcEditorialOffers"/);
 assert.match(home,/const dockedCommand=editorial&&!allowCardDrag/);
 assert.match(stable,/\.shcStableRoot\[data-card-drag-enabled="false"\]\[data-docked-command="true"\]>/);
 assert.match(stable,/\.shcTierChooser/);
 assert.match(stable,/opacity:1!important;visibility:visible!important/);
 assert.doesNotMatch(stable,/\.shcEditorialOffers/);
});

test("text updates remain inside one stable scrolling dock without bouncing stage",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-stable-presentation.css");
 assert.match(home,/const voiceCard=\(/);
 assert.match(home,/const dockedCommand=editorial&&!allowCardDrag/);
 assert.match(home,/\{dockedCommand&&<section className="shcRestoredCommandDock"/);
 assert.doesNotMatch(home,/setCommandHeight\(old=>Math\.abs\(old-required\)/);
 assert.match(css,/height:calc\(clamp\(465px,70svh,665px\) - 158px\)!important/);
 assert.match(css,/grid-template-rows:minmax\(190px,1fr\) 64px!important/);
 assert.match(css,/overflow-y:auto!important/);
 assert.match(css,/scrollbar-gutter:stable/);
 assert.match(css,/contain:layout/);
});

test("one director rotates up to eight distinct photos, not merely three",()=>{
 assert.equal(HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX,8);
 assert.equal(HUDHUD_SINGLE_DIRECTOR_FADE_MS,1000);
 const photos=Array.from({length:10},(_,i)=>({
  photo:{src:"https://photos.example.net/fruit-"+i+".jpg",
   title:"Purple fruit "+i,source:"Verified provider"},
  lane:"rotation",order:i
 }));
 const chosen=hudHudChooseThreeQueuedPhotos(photos,photos[0].photo.src,
  "Purple fruits",photos.slice(1,7).map(v=>v.photo.src));
 assert.equal(chosen?.photo.src,photos[7].photo.src);
 const hook=read("app/lib/use-hudhud-single-photo-director.ts");
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const hero=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(hook,/st\.recent\.push\(pick\.photo\.src\)/);
 assert.match(hook,/const unseen=st\.queue\.filter\(x=>!st\.recent\.includes\(x\.photo\.src\)\)/);
 assert.match(hook,/\.slice\(0,HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX\)/);
 assert.match(stage,/matchingProvidedImages>=8/);
 assert.match(stage,/hudHudDiversePhotoSequence\(approved,visualQuestion,8\)/);
 assert.match(hero,/const hasMatchingPrimaryImage=usablePrimaryImageCount>=8/);
});

test("all photographed story swaps dissolve for one second without changing coordinates",()=>{
 const css=read("app/search/search-hudhud-stable-presentation.css");
 assert.match(css,/animation-name:shcPhotoDirectorFade!important/);
 assert.match(css,/animation-duration:1000ms!important/);
 assert.match(css,/transition:opacity 1000ms cubic-bezier/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(css,/@keyframes.*translate[XY]/);
});

test("premium watermarked images never enter the shared public photo pool",()=>{
 const good={title:"Purple mangosteen in orchard",
  imageUrl:"https://images.unsplash.com/photo-example.jpg",
  pageUrl:"https://unsplash.com/photos/example",source:"Unsplash"};
 const rejected=[
  {...good,title:"Unsplash+ purple mangosteen stock image"},
  {...good,title:"Watermarked purple fruit stock preview"},
  {...good,pageUrl:"https://plus.unsplash.com/photos/example"},
  {...good,pageUrl:"https://unsplash.com/plus/photos/example"}
 ];
 assert.equal(hudHudFamilyPhotoMetadataAllowed(good),true);
 for(const photo of rejected)
  assert.equal(hudHudFamilyPhotoMetadataAllowed(photo),false,JSON.stringify(photo));
});


test("fruit photo lineup prefers different verified fruits instead of repeated mangosteens",()=>{
 const input=[
  {title:"Purple mangosteen fruit macro"},
  {title:"Fresh purple mangosteen fruit close up"},
  {title:"Purple mangosteen fruit on kitchen table"},
  {title:"Purple grapes hanging on vine"},
  {title:"Purple blackberries growing on bush"},
  {title:"Purple passion fruit cut open"},
  {title:"Purple plums on tree"},
  {title:"Purple blueberries in bowl"},
  {title:"Purple elderberries in clusters"},
  {title:"Another purple mangosteen photo"}
 ];
 const ordered=hudHudDiversePhotoSequence(input,"Show me purple fruits",8);
 assert.equal(ordered.length,8);
 assert.equal(ordered[0],input[0]);
 assert.ok(!ordered[1].title.toLowerCase().includes("mangosteen"),ordered[1].title);
 assert.ok(ordered.slice(0,5).some(x=>/grapes|blackberries|passion|plums|blueberries|elderberries/i.test(x.title)));
 assert.equal(new Set(ordered).size,ordered.length);
});
