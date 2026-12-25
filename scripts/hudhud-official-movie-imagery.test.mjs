import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 hudHudMarvelScreenSubject,hudHudOfficialScreenQuery,
 hudHudScreenVisualPriority,hudHudScreenVisualAllowed
} from "../app/lib/hudhud-official-screen-visual.mjs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const photo=(title,pageUrl,index=1)=>({
 title,pageUrl,imageUrl:"https://images.example.com/official-frame-"+index+".jpg",
 thumbnailUrl:"https://images.example.com/thumb-"+index+".jpg",
 source:new URL(pageUrl).hostname,width:1500,height:1000
});
const actual=[
 photo("Marvel Studios The Avengers official theatrical movie poster",
  "https://www.marvel.com/movies/the-avengers",1),
 photo("Iron Man (2008) Marvel Studios film official movie still",
  "https://www.marvel.com/movies/iron-man",2),
 photo("Iron Man (2008) movie poster - IMDb",
  "https://www.imdb.com/title/tt0371746/mediaviewer/",3),
 photo("Avengers Endgame film still from Marvel Studios",
  "https://variety.com/2026/film/news/avengers-endgame-still",4)
];
const toy=[
 photo("Deep Space Iron Man Lego minifigure", "https://openverse.org/image/legoiron",5),
 photo("Marvel The Avengers LEGO toy collection",
  "https://openverse.org/image/toy-avengers",6),
 photo("Iron Man toy action figures for sale", "https://www.etsy.com/listing/ironman-toys",7),
 photo("Marvel Avengers fan art 3d render", "https://www.deviantart.com/avengers",8),
 photo("Avengers film still toy display", "https://www.pinterest.com/avengers-toys",9)
];
test("detect cinematic Avengers and Iron Man public requests, excluding private and explicit toy/comic subjects",()=>{
 assert.equal(hudHudMarvelScreenSubject("Show me photos of Avengers"),"Avengers");
 assert.equal(hudHudMarvelScreenSubject("photos of iron man"),"Iron Man");
 assert.equal(hudHudMarvelScreenSubject("Marvel Iron Man character"),"Iron Man");
 assert.equal(hudHudMarvelScreenSubject("Marvel Studios Iron Man movie"),"Iron Man");
 assert.equal(hudHudMarvelScreenSubject("What about the Avengers films?"),"Avengers");
 assert.equal(hudHudMarvelScreenSubject("Show me LEGO Iron Man sets"),null);
 assert.equal(hudHudMarvelScreenSubject("Avengers comic book covers"),null);
 assert.equal(hudHudMarvelScreenSubject("Norse mythology Thor"),null);
 assert.equal(hudHudMarvelScreenSubject("My private Avengers account"),null);
 assert.equal(hudHudOfficialScreenQuery("Show me pictures of Iron Man"),
  "Iron Man Marvel Studios official movie film still theatrical poster");
 assert.equal(hudHudOfficialScreenQuery("Tell me about cats"),null);
});
test("official movie stills and trusted film press rank above other media; reject toys and model photos",()=>{
 assert.equal(hudHudScreenVisualPriority(actual[0],"show me photos of Avengers"),160);
 assert.equal(hudHudScreenVisualPriority(actual[1],"show me images of Iron Man"),160);
 assert.equal(hudHudScreenVisualPriority(actual[2],"show me images of Iron Man"),95);
 assert.equal(hudHudScreenVisualPriority(actual[3],"photos of Avengers"),95);
 for(const pic of toy){
  assert.equal(hudHudScreenVisualAllowed(pic,"show me photos of Iron Man"),false,pic.title);
 }
 assert.equal(hudHudScreenVisualAllowed(
  photo("The Avengers official movie poster","https://marvel.com.evil.example/movies",10),
  "photos of Avengers"),false);
 assert.equal(hudHudScreenVisualAllowed(
  photo("Blue jay perched on branch","https://commons.wikimedia.org/wiki/Bird",11),
  "photos of birds"),true);
});
test("the same real ranking rejects Openverse plastic toys for both raw and speech-time images",()=>{
 const {rank,familySafety}=hudHudMediaTestModules();
 const accepted=rank.rankHudHudImageResults([toy[0],toy[1],actual[2],actual[1]],
  "show me photos of Iron Man");
 assert.deepEqual(accepted.map(x=>x.title),[actual[1].title,actual[2].title]);
 const heroes=rank.rankHudHudImageResults([toy[1],actual[3],actual[0]],
  "photos of Avengers");
 assert.deepEqual(heroes.map(x=>x.title),[actual[0].title,actual[3].title]);
 assert.equal(familySafety.hudHudPhotoIsSuitableDisplayFormat(toy[0],"photos of Iron Man"),false);
 assert.equal(familySafety.hudHudPhotoIsSuitableDisplayFormat(actual[1],"photos of Iron Man"),true);
 assert.equal(familySafety.hudHudPhotoIsSuitableDisplayFormat(toy[1],"photos of Avengers"),false);
 assert.equal(familySafety.hudHudPhotoIsSuitableDisplayFormat(actual[0],"photos of Avengers"),true);
 const classic=photo("Toy Story 1995 official movie poster","https://example.org/film/toy-story",12);
 assert.equal(familySafety.hudHudPhotoIsSuitableDisplayFormat(classic,"Toy Story 1995 movie poster"),true);
 assert.deepEqual(rank.rankHudHudImageResults([classic],"Toy Story 1995 movie poster").map(x=>x.title),[classic.title]);
});
test("studio search gets a dedicated bounded parallel lookup and retains all safety/rights checks",()=>{
 const backend=read("lib/server/one-muslim-image-search.ts");
 const rank=read("lib/server/hudhud-image-rank.ts");
 const hook=read("app/search/useHudHudTopicImages.ts");
 const live=read("app/search/useHudHudLiveVoicePhotos.ts");
 const safety=read("app/lib/hudhud-family-visual-safety.ts");
 assert.match(backend,/hudHudOfficialScreenQuery\(normalized\)/);
 assert.match(backend,/officialQuery\?searchBravePhotos\(officialQuery\)/);
 assert.match(backend,/safesearch","strict"/);
 assert.match(backend,/const ranked=rankHudHudImageResults\(candidates,normalized\)/);
 assert.match(backend,/moderateHudHudPublicImages\(ranked\)/);
 assert.match(rank,/hudHudScreenVisualPriority\(item,query\)/);
 assert.match(hook,/rankHudHudImageResults\(payload.results,subject\)/);
 assert.match(live,/hudHudPhotoIsSuitableDisplayFormat\(photo,subject\)/);
 assert.match(safety,/hudHudScreenVisualAllowed\(photo,question\)/);
 assert.match(read("app/lib/hudhud-official-screen-visual.mjs"),/NOT a copyright license/);
});


test("exact screen titles with merchandise-like words keep authentic posters but reject toys",()=>{
 const {rank}=hudHudMediaTestModules();
 const cases=[["Toy Story","1995"],["The LEGO Movie","2014"]];
 for(const [title,year] of cases){
  const query=title+" "+year+" movie poster";
  const genuine=photo(title+" "+year+" official movie poster","https://example.org/film/"+title.toLowerCase().replaceAll(" ","-"),20);
  const fake=photo(title+" "+year+" movie poster toy collection","https://example.org/toys/"+title.toLowerCase().replaceAll(" ","-"),21);
  assert.deepEqual(rank.rankHudHudImageResults([fake,genuine],query).map(x=>x.title),[genuine.title]);
 }
});

test("road-trip presentation uses distinct public queries and strict current-beat photos",()=>{
 const {subject,director,publicTopics,relevance,narrated,spokenPhotos,rank}=hudHudMediaTestModules();
 const question="what about Muslim family road trip car";
 const passages=["Choosing a family car: Pack luggage.","Planning Salah: Stop during the road trip.","Halal Food: Find restaurants along the road.","Entertainment & Learning: Read books on the road.","Family Bonding: Enjoy quality time."];
 const answer=passages.map((p,i)=>(i+1)+". "+p).join("\n");
 const pictures=[
  photo("Red sports car racing on highway","https://example.org/sports-car",100),
  photo("Family road trip in a minivan with luggage","https://example.org/minivan",101),
  photo("Muslim prayer mat","https://example.org/prayer",102),
  photo("Halal meals at a restaurant","https://example.org/meals",103),
  photo("Children reading educational books","https://example.org/learning",104),
  photo("Family playing together at a picnic","https://example.org/bonding",105)
 ];
 const queries=passages.map(p=>publicTopics.hudHudPublicBeatFocus(p).query);
 const plan=director.planHudHudMedia(question,answer);
 assert.equal(subject.hudHudImageSubject(question),queries[0]);
 assert.equal(new Set(queries).size,5);
 for(const query of queries)assert.ok(plan.topics.includes(query),query);
 assert.equal(plan.topics.includes("sports car"),false);
 const used=new Set();
 for(let i=0;i<passages.length;i++){
  const beat=passages[i],expected=pictures[i+1];
  assert.equal(relevance.hudHudPhotoIsRelevant(pictures[0].title,question,beat),false);
  assert.equal(relevance.hudHudPhotoIsRelevant(expected.title,question,beat),true);
  assert.equal(narrated.selectHudHudNarratedPhoto(pictures,beat,question,used)?.imageUrl,expected.imageUrl);
  assert.equal(narrated.selectHudHudNarratedPhoto([pictures[0]],beat,question),null);
  assert.equal(narrated.selectHudHudNarratedPhoto([{...expected,imageUrl:expected.imageUrl+"?w=1200"}],beat,question,new Set([expected.imageUrl])),null);
  const offset=beat.indexOf(":")-1;
  assert.equal(spokenPhotos.hudHudPhotoForSpokenChar(question,beat,offset,pictures)?.photo.imageUrl,expected.imageUrl);
  assert.equal(rank.rankHudHudImageResults([pictures[0],expected],queries[i]).some(p=>p.imageUrl===pictures[0].imageUrl),false);
  used.add(expected.imageUrl);
 }
});
