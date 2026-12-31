import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 hudHudPhotoAssetKey,buildHudHudFilmstrip
} from "../app/lib/hudhud-smart-photo-filmstrip.ts";
import {hudHudVisualFacetQueries} from "../app/lib/hudhud-visual-facets.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("one source photograph is one visual even when a provider resizes or recaches it",()=>{
 assert.equal(
  hudHudPhotoAssetKey("https://images.unsplash.com/photo-1234?fm=webp&w=320"),
  hudHudPhotoAssetKey("https://images.unsplash.com/photo-1234?fm=jpg&w=1200"));
 assert.equal(
  hudHudPhotoAssetKey("https://cdn.pixabay.com/photo/green-hills_640.jpg"),
  hudHudPhotoAssetKey("https://cdn.pixabay.com/photo/green-hills_1280.jpg"));
 assert.equal(
  hudHudPhotoAssetKey("https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Mountain.jpg/640px-Mountain.jpg"),
  hudHudPhotoAssetKey("https://upload.wikimedia.org/wikipedia/commons/a/ab/Mountain.jpg"));
});

test("12 recycled mountain cards collapse to four ORIGINAL photographs, without artificial padding",()=>{
 const assets=["alpine","volcano","ridge","tibet"];
 const photos=assets.map(name=>({src:"https://photos.example.org/"+name+".jpg",title:"Mountain "+name}));
 const primary=[photos[0],photos[1],photos[2],photos[3]];
 const repeated=Array.from({length:4},(_,i)=>photos.map((photo,index)=>({
  ...photo,src:photo.src+"?cache="+i+"&w="+(320+index*80)
 })));
 const previews=buildHudHudFilmstrip(primary,repeated,0,10);
 assert.equal(previews.length,4);
 assert.equal(new Set(previews.map(item=>hudHudPhotoAssetKey(item.photo.src))).size,4);
 assert.ok(previews.every(item=>assets.some(name=>item.photo.src.includes(name))));
});

test("broad Marvel and landscapes produce different named SUBJECT queries, not repeated generic pictures",()=>{
 const marvel=hudHudVisualFacetQueries("Show me Marvel characters");
 const mountain=hudHudVisualFacetQueries("Show me photos of mountain landscapes");
 const landscape=hudHudVisualFacetQueries("Show me landscapes");
 assert.ok(marvel.length>=6);
 assert.ok(mountain.length>=7);
 assert.ok(landscape.length>=7);
 assert.ok(marvel.some(x=>x.caption.test("Iron Man character")));
 assert.ok(marvel.some(x=>x.caption.test("Black Panther")));
 assert.ok(mountain.some(x=>x.caption.test("Alpine mountain lake")));
 assert.ok(mountain.some(x=>x.caption.test("Snow covered mountain range")));
 assert.equal(new Set(marvel.map(x=>x.query)).size,marvel.length);
 assert.equal(new Set(mountain.map(x=>x.query)).size,mountain.length);
 assert.deepEqual(hudHudVisualFacetQueries("Show me Mount Everest"),[]);
 assert.deepEqual(hudHudVisualFacetQueries("Show me Iron Man from Marvel"),[]);
 // Precise user specifications must not be rewritten as unrelated colors.
 assert.deepEqual(hudHudVisualFacetQueries("Show me purple fruits"),[]);
});

test("all photo collections use canonical identities and the movie grid is globally unique",()=>{
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const hook=read("app/search/useHudHudTopicImages.ts");
 assert.match(layer,/used\.has\(hudHudPhotoAssetKey\(item\.src\)\)/);
 assert.match(layer,/seen\.has\(hudHudPhotoAssetKey\(src\)\)/);
 assert.match(layer,/seen\.has\(hudHudPhotoAssetKey\(url\)\)/);
 assert.match(hook,/hudHudPhotoAssetKey\(photo\.imageUrl\)/);
 assert.match(hook,/hudHudVisualFacetQueries\(question\)/);
 assert.match(hook,/facet\?facet\.caption\.test\(photo\.title\)/);
 assert.match(hook,/hudHudFamilyPhotoMetadataAllowed\(photo\)/);
 assert.doesNotMatch(layer,/used\.has\(index\+"\|"\+item\.src\)/);
 assert.doesNotMatch(layer,/If only ONE exact photo exists, reuse it/);
});

test("first tap opens a unique photo, second deliberate tap asks HudHud about it",()=>{
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(layer,/onPhotoSubjectQuery\?:\(subject:string\)=>void/);
 assert.match(layer,/onPhotoSubjectQuery\(pinnedPhoto\.title\?\.trim\(\)\|\|question\)/);
 const inlineStart=layer.indexOf("// A photo preview does not seek or pause the existing explanation.");
 const inlineEnd=layer.indexOf("}}>",inlineStart);
 const inline=layer.slice(inlineStart,inlineEnd);
 assert.ok(inlineStart>=0&&inlineEnd>inlineStart);
 assert.match(inline,/mediaPhotos\.find\(item=>item\.imageUrl===next\.src\|\|item\.thumbnailUrl===next\.src\)/);
 assert.match(inline,/setPinnedPhoto\(full\?\{\.\.\.full,src:next\.src\}:\{src:next\.src,title:next\.title,source:next\.source\}\)/);
 assert.match(inline,/trackUnsplashPhotoSelection\(full\)/);
 assert.doesNotMatch(inline,/onSelectSlide|onPlayFrom|onPause|setViewIndex|setVisualIndex/);
 const grid=layer.slice(layer.indexOf("const chooseGridEntry="),layer.indexOf(" const independentEntries="));
 assert.match(grid,/entry\.kind!=="image"\|\|!entry\.src\|\|blockedPhotos\.has\(entry\.src\)/);
 assert.doesNotMatch(grid,/onSelectSlide|onPlayFrom|onPause|setViewIndex|setVisualIndex/);
 assert.match(home,/onPhotoSubjectQuery=\{subject=>\{/);
 assert.match(home,/onIdlePhotoQuery\("Tell me about "\+subject\.trim\(\)\.slice\(0,115\)\)/);
});

test("editor movie controls no longer overlap the single membership price row",()=>{
 const css=read("app/search/search-hudhud-stable-presentation.css");
 assert.match(css,/\.hldSlideNavigator\{\s*top:calc\(100% - var\(--shc-static-bottom/);
 assert.match(css,/bottom:auto!important/);
 const stage=read("app/search/SearchHudHudCardStack.tsx");
 assert.equal((stage.match(/<nav className="shcTierChooser"/g)||[]).length,1);
 assert.doesNotMatch(stage,/<nav className="shcEditorialOffers"/);
});
