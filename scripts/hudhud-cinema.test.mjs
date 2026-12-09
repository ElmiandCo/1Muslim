import test from "node:test";
import assert from "node:assert/strict";
import {cinemaCommand,cinemaPlayback,cinemaQuery,cinemaSummary,rankCinema} from "../app/lib/hudhud-cinema.ts";
import {approvedPlayback} from "../app/lib/hudhud-approved-playback.ts";
const row=(id,title,tags=[],kind="")=>({
 videoId:id,title,tags,kind,poster:"https://i.ytimg.com/vi/"+id+"/hqdefault.jpg",
 source:"Approved DeepWatch",url:"https://www.youtube.com/watch?v="+id,
 startSeconds:0,endSeconds:null,curated:true
});
const movie=row("wuNAlw5kmW8","The Story Of Prophet Ibrahim (AS) | Animated Full Movie",["Animated Movies","Kids","Prophet Stories"]);
const other=row("W-C-qyaTJ9A","The Story Of Prophet Yunus (AS) | Animated Full Movie",["Animated Movies","Kids","Prophet Stories"]);
const lecture=row("LgzRb5SYAvo","The 25 Prophets in Islam Explained",["Islamic Lectures"]);
const list=[other,lecture,movie];
const rank=(q,rows=list,hidden=[])=>rankCinema(rows,cinemaQuery(q),new Set(hidden));

test("Posters must match both subject and format, even when the catalog has fewer than four",()=>{
 assert.deepEqual(rank("Show me movies about Prophet Abraham"),[movie]);
 assert.deepEqual(rank("Find educational videos on the prophets"),[lecture]);
 assert.deepEqual(rank("Show me documentaries about Prophet Ibrahim"),[]);
 assert.deepEqual(rank("Recommend movies about Venus"),[]);
 assert.deepEqual(rank("Show me videos about Prophet Muhammad"),[]);
 assert.deepEqual(rank("Show me movies about Prophet Yusuf",[row("7ENLDycXU_Y","Prophet Yusuf (AS) | Islamic Cinema")]),[]);
});
test("Filter by editorial history, without assuming all Islamic videos are historical",()=>{
 const film=row("QuxSwXGvCDE","The Story of a Crying Sahabi | Animated Film",["Islamic History","Kids"]);
 assert.deepEqual(rank("Recommend videos on Islamic history",[...list,film]),[film]);
 assert.deepEqual(rank("Show me videos about Islamic history",[row("XGVGKwohMa0","The Untold History Of Bangladesh",["Youth & spirituality"])]),[]);
});
test("Excluded, duplicate, malformed, short, mismatched and unapproved destinations never qualify",()=>{
 const inputs=[movie,movie,other,{...movie,videoId:"abc"},{...movie,videoId:"00000000000"},
  {...movie,source:"Brave Video Search"},{...movie,url:"https://example.org"},
  row("12345678901","Movie trailer"),row("01234567890","Movie #Shorts")];
 const results=rank("Find movies",inputs,[other.videoId]);
 assert.deepEqual(results,[movie]);assert.ok(results.every(approvedPlayback));
 assert.deepEqual(rank("Find movies",inputs.slice(3)),[]);
});
test("A follow-up keeps the current topic and can explicitly change format",()=>{
 const context=cinemaQuery("Tell me about Prophet Musa");
 assert.deepEqual(cinemaQuery("Show me more documentaries",context),{terms:["prophet","musa"],kind:"documentary"});
 assert.deepEqual(cinemaQuery("Show me videos about this",context),context);
 assert.deepEqual(cinemaQuery("Show me movies about Prophet Joseph",context),{terms:["prophet","yusuf"],kind:"movie"});
 assert.deepEqual(rankCinema(list,cinemaQuery("movies"),new Set(),movie),[other]);
 for(const input of ["Find movies about my private account","Find videos about user@example.org","Show me videos 43829176"])assert.equal(cinemaQuery(input),null);
});
test("Use the current page's spoken ordinal and leave existing app navigation and imagery intact",()=>{
 for(const s of ["Close DeepWatch.","Go back.","Hide recommendations.","Continue explaining.","Go back to our conversation."])
  assert.equal(cinemaCommand(s)?.type,"close");
 assert.deepEqual(cinemaCommand("HudHud, play the first movie."),{type:"play",index:0});
 assert.deepEqual(cinemaCommand("What is the second movie about?"),{type:"describe",index:1});
 assert.deepEqual(cinemaCommand("play 4th video"),{type:"play",index:3});
 for(const [s,type] of [["Recommend something similar.","similar"],["Pause the movie.","pause"],["Resume the movie","resume"],
  ["Show me more documentaries.","discover"],["Show me DeepWatch recommendations","discover"]])assert.equal(cinemaCommand(s)?.type,type);
 for(const s of ["open DeepWatch","Explain what a documentary is","Show me film posters","go back to normal","Don't play the movie","show me photos","play the next verse"])
  assert.equal(cinemaCommand(s),null);
});
test("Guests stay within the existing preview, while members keep editorial bounds and source identity",()=>{
 const item={...movie,startSeconds:12};
 assert.equal(cinemaPlayback(item,false).endSeconds,27);
 assert.equal(cinemaPlayback(item,true).endSeconds,null);
 for(const verified of [true,false]){
  const clip=cinemaPlayback({...item,endSeconds:22},verified);
  assert.equal(clip.endSeconds,22);assert.equal(clip.sourceUrl,item.url);
  assert.equal(clip.provenance,verified?"full":"preview");
 }
});
test("Details use the selected title, tags or catalog description, excluding links and calls to action",()=>{
 const summary=cinemaSummary(movie,"This animated film follows the story of Ibrahim.\nhttps://example.org");
 assert.match(summary,/follows the story of Ibrahim\./);
 assert.doesNotMatch(summary,/https/);
 assert.equal(cinemaSummary(movie,"Subscribe for more videos on this channel"),movie.title+" — "+movie.tags.join(" · "));
});

test("spoken greetings and split Deep Watch transcripts open the same movie shelf",()=>{
 for(const words of ["Movies","Hey, movies!","Show me movies","Hey show me movies from deep watch",
  "Hi Hud Hud, show me movies on DeepWatch","Hey, can you show me movies from Deep-Watch please?"]){
  const action=cinemaCommand(words);
  assert.equal(action?.type,"discover",words);
  assert.deepEqual(cinemaQuery(action.text),{terms:[],kind:"movie"},words);
  assert.deepEqual(rank(words),rank("movies"),words);
 }
 assert.equal(cinemaCommand("Hey, close Deep Watch.")?.type,"close");
 assert.equal(cinemaCommand("open deep watch"),null);
});
test("unqualified videos browse approved formats, keeping exclusions and explicit subjects",()=>{
 for(const words of ["Deep Watch","DeepWatch","Show me Deep Watch","Videos","Show me videos","Hey, show me videos on Deep Watch"]){
  assert.equal(cinemaCommand(words)?.type,"discover",words);
  assert.deepEqual(cinemaQuery(words),{terms:[]},words);
  assert.deepEqual(new Set(rank(words,list,[other.videoId])),new Set([movie,lecture]));
 }
 assert.deepEqual(rank("Hey, show me videos about Prophet Ibrahim"),[movie]);
 assert.deepEqual(rank("Show me videos about Venus"),[]);
 assert.deepEqual(cinemaQuery("Show me videos",cinemaQuery("Tell me about Prophet Musa")),{terms:["prophet","musa"],kind:undefined});
 for(const words of ["Hey, show me pictures","What is Deep Watch?","Don't show me videos","Hey, open DeepWatch","I recorded a video"])assert.equal(cinemaCommand(words),null,words);
 assert.equal(cinemaQuery("Show me videos about my private account"),null);
});
