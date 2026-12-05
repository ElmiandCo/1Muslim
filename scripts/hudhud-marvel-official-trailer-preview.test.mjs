import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {searchMarvelOfficialTrailerPreviews} from "../lib/server/one-muslim-marvel-trailer-previews.ts";
import {hudHudScreenVisualPriority} from "../app/lib/hudhud-official-screen-visual.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const CHANNEL="UCvC4D8onUfXzvjTOM-dBfEA";
const example=id=>({
 id:{videoId:id},
 snippet:{channelId:CHANNEL,title:"Iron Man | Official Trailer | Marvel Studios",
  thumbnails:{high:{url:"https://i.ytimg.com/vi/"+id+"/hqdefault.jpg"}}
 }
});
test("a verified Marvel Entertainment uploader yields a REAL linked video thumbnail, not merchandise",async()=>{
 const vid="aBcDefGh123";
 const fetcher=async(href,init)=>{
  const url=new URL(href);
  assert.equal(url.hostname,"www.googleapis.com");
  assert.equal(url.searchParams.get("channelId"),CHANNEL);
  assert.equal(url.searchParams.get("safeSearch"),"strict");
  assert.equal(init.cache,"no-store");
  return new Response(JSON.stringify({items:[
   {id:{videoId:"aBcDefGh222"},snippet:{channelId:"imposter-channel",
    title:"Iron Man | Official Trailer",
    thumbnails:{high:{url:"https://i.ytimg.com/vi/aBcDefGh222/hqdefault.jpg"}}}},
   {...example("aBcDefGh111"),snippet:{...example("aBcDefGh111").snippet,
    title:"Marvel's Iron Man | Official Reveal Trailer"}},
   {...example(vid)},
   {...example("aBcDefGh444"),snippet:{...example("aBcDefGh444").snippet,
    title:"Iron Man LEGO action figure official review"}},
  ]}),{status:200});
 };
 const result=await searchMarvelOfficialTrailerPreviews("show me images of Iron Man",fetcher,"test-api-key");
 assert.equal(result.length,1);
 assert.equal(result[0].pageUrl,"https://www.youtube.com/watch?v="+vid);
 assert.equal(result[0].title,"Iron Man | Official Trailer | Marvel Studios");
 assert.equal(result[0].source,"Marvel Entertainment (official) · YouTube");
 assert.equal(hudHudScreenVisualPriority(result[0],"Iron Man"),115);
 assert.equal(hudHudScreenVisualPriority({...result[0],source:"random source"},"Iron Man"),-1);
});
test("unrelated, personal or shopping queries never use official video previews",async()=>{
 const fake=async()=>{throw Error("Must not fetch");};
 assert.deepEqual(await searchMarvelOfficialTrailerPreviews("show me LEGO Iron Man toys",fake,"test-key"),[]);
 assert.deepEqual(await searchMarvelOfficialTrailerPreviews("show me pictures of cats",fake,"test-key"),[]);
 assert.deepEqual(await searchMarvelOfficialTrailerPreviews("show my private Iron Man photos",fake,"test-key"),[]);
});
test("official trailer fallback does not bypass strict image moderation or invent film still licenses",()=>{
 const backend=read("lib/server/one-muslim-image-search.ts");
 const source=read("lib/server/one-muslim-marvel-trailer-previews.ts");
 assert.match(backend,/searchMarvelOfficialTrailerPreviews\(normalized\)/);
 assert.match(backend,/moderateHudHudPublicImages\(ranked\)/);
 assert.match(source,/A video thumbnail is NOT a film/);
 assert.match(source,/snippet\?\.channelId!==CHANNEL/);
 assert.match(source,/https:\/\/www\.youtube\.com\/watch\?v=/);
});
