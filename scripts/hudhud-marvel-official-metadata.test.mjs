import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {searchOfficialMarvelArtwork} from "../lib/server/one-muslim-marvel-official-artwork.ts";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const fake=(html,status=200)=>async(url,opts)=>{
 assert.ok(url.startsWith("https://www.marvel.com/movies/"));
 assert.equal(opts.redirect,"error");
 return new Response(html,{status,headers:{"content-type":"text/html"}});
};

test("an actual official Marvel page offers the specific cinematic first-party preview instead of toy photographs",async()=>{
 const html=`<!doctype html><head><meta property="og:title" content="Iron Man (2008) | Marvel"/>
 <meta property="og:image" content="https://terrigen-cdn-dev.marvel.com/content/1x/iron_man_2008_movie.jpg"/>
 </head>`;
 const r=await searchOfficialMarvelArtwork("Show me photos of Iron Man",fake(html));
 assert.equal(r.length,1);
 assert.equal(r[0].title,"Marvel Studios Iron Man official movie artwork");
 assert.equal(r[0].pageUrl,"https://www.marvel.com/movies/iron-man");
 assert.match(r[0].imageUrl,/^https:\/\/terrigen-cdn-dev\.marvel\.com/);
 assert.doesNotMatch(JSON.stringify(r),/"license":/);
});
test("untrusted thumbnails, unrelated films and toy illustrations never become official images",async()=>{
 const fail=await searchOfficialMarvelArtwork("photos of Avengers",
  fake(`<meta property="og:title" content="The Avengers (2012) | Marvel"/>
  <meta property="og:image" content="https://evil.example/avengers-poster.jpg"/>`));
 assert.deepEqual(fail,[]);
 assert.deepEqual(await searchOfficialMarvelArtwork("photos of LEGO Iron Man",
  fake("")),[]);
 assert.deepEqual(await searchOfficialMarvelArtwork("photos of cats",
  fake("")),[]);
});
test("studio discovery retains strict server moderation and source checks",()=>{
 const backend=read("lib/server/one-muslim-image-search.ts");
 const official=read("lib/server/one-muslim-marvel-official-artwork.ts");
 assert.match(backend,/searchOfficialMarvelArtwork\(normalized\)/);
 assert.match(backend,/const ranked=preferSerperPhotos\(rankHudHudImageResults\(candidates,normalized\)/);
 assert.match(backend,/Boolean\(officialQuery\|\|community\.length\|\|curated\.length\|\|wikidata\.length\)/);
 assert.match(backend,/moderateHudHudPublicImages\(ranked\)/);
 assert.match(backend,/safesearch","strict"/);
 assert.match(official,/The artwork remains © its studio/);
 assert.match(official,/imageUrl\.hostname/);
});
